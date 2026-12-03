import { useState } from 'react';
import { Link } from 'react-router';
import {
  isMessageKey,
  type PaperEntriesResult,
  type PaperRow,
  type PaperRowResult,
} from '@bkl/contracts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  Card,
  ConfirmDialog,
  RadioGroup,
  Spinner,
  TextField,
  useToast,
  type BadgeTone,
} from '../../../shared/ui/index.ts';
import { ConflictDialog, isVersionConflict, useResource } from '../admin/common.tsx';
import { paperApi } from '../corrections/api.ts';
import {
  correctionProblemText,
  Facts,
  middayOf,
  OfflineCorrectionsNotice,
  toInstant,
  useOnline,
} from '../corrections/common.tsx';
import { StudentPicker, type PickedStudent } from '../corrections/StudentPicker.tsx';

/**
 * Back-entry of one paper sheet (FR-105): a grid of sheet rows (row number, student, arrival and
 * optional departure time on the sheet's date). "Check rows" runs a dry run and reports per row
 * what would happen without saving; "Save rows" enters them (each row on its own). A row that
 * matches an existing record never creates a second one: the sheet asks to keep the existing
 * record or correct it with the sheet's times. Entered rows show their result and are not sent
 * again; the incident is closed when the sheet is done.
 */
interface DraftRow {
  key: number;
  row_ref: string;
  student: PickedStudent | null;
  arrival: string;
  departure: string;
  decision: 'keep' | 'correct' | null;
  /**
   * The existing record the row matched (keep-or-correct prompt). Kept across a dry run so the
   * staff member's choice is sent with the real save; cleared when the row is edited.
   */
  existing: PaperRowResult['existing_session'];
  result: PaperRowResult | null;
  /** The result comes from a real save (a dry run's 'kept' or 'corrected' saved nothing). */
  saved: boolean;
  error: string | null;
}

/** The row was entered (or deliberately kept) by a real save and must not be sent again. */
const isDone = (r: DraftRow) => r.saved && r.result !== null && DONE.has(r.result.outcome);
/** Editing a row invalidates its earlier result and keep-or-correct prompt. */
const EDITED = { result: null, existing: null, decision: null, saved: false } as const;

const MAX_ROWS = 100;
const DONE: ReadonlySet<string> = new Set([
  'created',
  'kept',
  'corrected',
  'pending_approval',
  'already_entered',
]);

const OUTCOME_TONE: Record<string, BadgeTone> = {
  would_create: 'info',
  created: 'arrival',
  needs_decision: 'attention',
  kept: 'neutral',
  corrected: 'arrival',
  pending_approval: 'attention',
  already_entered: 'neutral',
  rejected: 'danger',
};

let nextKey = 1;
function emptyRow(n: number): DraftRow {
  return {
    key: nextKey++,
    row_ref: String(n),
    student: null,
    arrival: '',
    departure: '',
    decision: null,
    existing: null,
    result: null,
    saved: false,
    error: null,
  };
}

export function IncidentPage({
  incidentId,
  centerId,
  timeZone,
}: {
  incidentId: string;
  centerId: string;
  timeZone: string;
}) {
  const t = useT();
  const f = useFormat(timeZone);
  const { show } = useToast();
  const online = useOnline();
  const incident = useResource(incidentId, (signal) => paperApi.get(incidentId, signal));
  const [rows, setRows] = useState<DraftRow[]>(() => [emptyRow(1)]);
  const [busy, setBusy] = useState<'check' | 'save' | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [lastRun, setLastRun] = useState<'dry' | 'saved' | null>(null);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  if (incident.status === 'loading' && !incident.data) return <Spinner />;
  if (!incident.data) {
    return (
      <Banner tone="danger" icon="alert-circle" live="alert" title={t('ppr.load_failed')}>
        {correctionProblemText(t, incident.error)}
      </Banner>
    );
  }
  const inc = incident.data;
  const open = inc.status === 'open';

  const patch = (key: number, p: Partial<DraftRow>) =>
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...p } : r)));

  /** Rows still to send, converted to the API shape; invalid rows get an inline error. */
  const collect = (): { payload: PaperRow[]; keys: number[] } | null => {
    let ok = true;
    const payload: PaperRow[] = [];
    const keys: number[] = [];
    const refs = new Set<string>();
    const checked = rows.map((r) => {
      if (isDone(r)) return r;
      let error: string | null = null;
      const arrival = toInstant(inc.business_date, r.arrival, timeZone);
      const departure = r.departure ? toInstant(inc.business_date, r.departure, timeZone) : null;
      if (!r.row_ref.trim()) error = t('ppr.err.row_ref');
      else if (refs.has(r.row_ref.trim())) error = t('ppr.err.row_ref_duplicate');
      else if (!r.student) error = t('cor.err.student_required');
      else if (!arrival) error = t('cor.err.time_required');
      else if (r.departure && !departure) error = t('cor.err.time_required');
      else if (departure && Date.parse(departure) <= Date.parse(arrival)) {
        error = t('cor.code.departure_not_after_arrival');
      } else if (r.existing && !r.decision) {
        error = t('ppr.err.decision');
      }
      refs.add(r.row_ref.trim());
      if (error) {
        ok = false;
        return { ...r, error };
      }
      const existing = r.existing;
      payload.push({
        row_ref: r.row_ref.trim(),
        student_id: r.student!.student_id,
        arrival_time: arrival!,
        ...(departure ? { departure_time: departure } : {}),
        ...(r.decision && existing
          ? {
              decision: r.decision,
              existing_session_id: existing.session_id,
              ...(r.decision === 'correct' ? { version: existing.version } : {}),
            }
          : {}),
      });
      keys.push(r.key);
      return { ...r, error: null };
    });
    setRows(checked);
    return ok && payload.length > 0 ? { payload, keys } : null;
  };

  const run = async (dryRun: boolean) => {
    const c = collect();
    if (!c) return;
    setBusy(dryRun ? 'check' : 'save');
    setFailure(null);
    try {
      const res: PaperEntriesResult = await paperApi.enter(incidentId, {
        rows: c.payload,
        dry_run: dryRun,
        reason_code: 'paper_fallback',
      });
      const byRef = new Map(res.results.map((x) => [x.row_ref, x]));
      setRows((list) =>
        list.map((r) => {
          const result = byRef.get(r.row_ref.trim());
          if (!result || !c.keys.includes(r.key)) return r;
          if (result.outcome === 'needs_decision') {
            // A new or different match asks again; the same match keeps the choice made.
            const same = r.existing?.session_id === result.existing_session?.session_id;
            return {
              ...r,
              result,
              saved: !dryRun,
              existing: result.existing_session,
              decision: same ? r.decision : null,
            };
          }
          return { ...r, result, saved: !dryRun };
        }),
      );
      setLastRun(dryRun ? 'dry' : 'saved');
      if (!dryRun) {
        incident.reload();
        const saved = res.results.filter((x) => DONE.has(x.outcome)).length;
        show({ message: t('ppr.saved_toast', { n: saved, total: res.results.length }) });
      }
    } catch (err) {
      setFailure(err);
    } finally {
      setBusy(null);
    }
  };

  const pendingRows = rows.filter((r) => !isDone(r));

  return (
    <div className="cor-stack">
      <Card title={t('ppr.incident_title', { ref: inc.incident_ref })}>
        <Facts
          items={[
            [t('ppr.field.date'), f.date(middayOf(inc.business_date))],
            [t('ppr.col.status'), open ? t('ppr.status.open') : t('ppr.status.closed')],
            [t('ppr.col.entered'), f.number(inc.entered_rows)],
            [t('ppr.col.kept'), f.number(inc.kept_rows)],
            [t('ppr.col.opened'), f.dateTime(inc.opened_at)],
            ...(inc.note ? ([[t('cor.field.note'), inc.note]] as const) : []),
          ]}
        />
      </Card>
      <p>
        <Link to="..">{t('ppr.back')}</Link>
      </p>
      {!online ? <OfflineCorrectionsNotice /> : null}
      {!open ? (
        <Banner tone="info" live="off">
          {t('ppr.closed_hint')}
        </Banner>
      ) : (
        <>
          <p>{t('ppr.rows_intro')}</p>
          <ol className="cor-list" aria-label={t('ppr.rows_label')}>
            {rows.map((r) => {
              const done = isDone(r);
              return (
                <li key={r.key} className={done ? 'cor-item cor-item--voided' : 'cor-item'}>
                  <fieldset className="cor-stack cor-stack--tight" disabled={done}>
                    <legend className="cor-item__title">
                      {t('ppr.row_legend', { ref: r.row_ref || '?' })}
                    </legend>
                    <div className="cor-time-pair">
                      <TextField
                        label={t('ppr.field.row_ref')}
                        required
                        maxLength={20}
                        value={r.row_ref}
                        onChange={(e) =>
                          patch(r.key, { row_ref: e.currentTarget.value, ...EDITED })
                        }
                      />
                      <div />
                    </div>
                    {done ? (
                      <p>
                        <span className="cor-muted">{t('hist.col.student')}: </span>
                        {r.student?.display_name}
                      </p>
                    ) : (
                      <StudentPicker
                        centerId={centerId}
                        label={t('hist.col.student')}
                        value={r.student}
                        onChange={(s) => patch(r.key, { student: s, ...EDITED })}
                      />
                    )}
                    <div className="cor-time-pair">
                      <TextField
                        type="time"
                        label={t('cor.field.arrival_time')}
                        required
                        value={r.arrival}
                        onChange={(e) =>
                          patch(r.key, { arrival: e.currentTarget.value, ...EDITED })
                        }
                      />
                      <TextField
                        type="time"
                        label={t('cor.field.departure_time')}
                        optional
                        value={r.departure}
                        onChange={(e) =>
                          patch(r.key, { departure: e.currentTarget.value, ...EDITED })
                        }
                      />
                    </div>
                  </fieldset>
                  {r.error ? (
                    <p className="bkl-field__error" role="alert">
                      {r.error}
                    </p>
                  ) : null}
                  {r.result ? (
                    <RowResult
                      result={r.result}
                      timeZone={timeZone}
                      askDecision={r.existing !== null && !done}
                      decision={r.decision}
                      onDecision={(d) => patch(r.key, { decision: d })}
                    />
                  ) : null}
                  {!done && rows.length > 1 ? (
                    <div className="cor-item__actions">
                      <Button
                        variant="row"
                        onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))}
                      >
                        {t('ppr.remove_row', { ref: r.row_ref || '?' })}
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <div className="cor-row">
            <Button
              variant="secondary"
              disabled={rows.length >= MAX_ROWS}
              onClick={() => setRows((list) => [...list, emptyRow(list.length + 1)])}
            >
              {t('ppr.add_row')}
            </Button>
          </div>
          {failure ? (
            <Banner tone="danger" icon="alert-circle" live="alert" title={t('cor.err.not_saved')}>
              {correctionProblemText(t, failure)}
            </Banner>
          ) : null}
          {lastRun === 'dry' ? (
            <Banner tone="info" live="status">
              {t('ppr.dry_run_done')}
            </Banner>
          ) : null}
          <div className="cor-row">
            <Button
              variant="secondary"
              busy={busy === 'check'}
              disabled={!online || busy !== null || pendingRows.length === 0}
              onClick={() => void run(true)}
            >
              {t('ppr.check')}
            </Button>
            <Button
              variant="primary"
              busy={busy === 'save'}
              disabled={!online || busy !== null || pendingRows.length === 0}
              onClick={() => void run(false)}
            >
              {t('ppr.save', { n: pendingRows.length })}
            </Button>
            <Button
              variant="secondary"
              icon="check"
              disabled={!online || busy !== null}
              onClick={() => setClosing(true)}
            >
              {t('ppr.close')}
            </Button>
          </div>
        </>
      )}
      <ConfirmDialog
        open={closing}
        title={t('ppr.close_title', { ref: inc.incident_ref })}
        confirmLabel={t('ppr.close')}
        onCancel={() => {
          setClosing(false);
          setCloseError(null);
        }}
        errorText={closeError ?? undefined}
        onConfirm={async () => {
          try {
            await paperApi.close(inc.incident_id, inc.version);
            setClosing(false);
            setCloseError(null);
            show({ message: t('ppr.closed_toast', { ref: inc.incident_ref }) });
            incident.reload();
          } catch (e) {
            if (isVersionConflict(e)) {
              setClosing(false);
              setConflict(true);
              return;
            }
            setCloseError(correctionProblemText(t, e));
          }
        }}
      >
        <p>
          {pendingRows.length > 0 && pendingRows.some((r) => r.student || r.arrival)
            ? t('ppr.close_body_unsaved', { n: pendingRows.length })
            : t('ppr.close_body')}
        </p>
      </ConfirmDialog>
      <ConflictDialog
        open={conflict}
        onClose={() => setConflict(false)}
        onReload={() => {
          setConflict(false);
          incident.reload();
        }}
      />
    </div>
  );
}

function RowResult({
  result,
  timeZone,
  askDecision,
  decision,
  onDecision,
}: {
  result: PaperRowResult;
  timeZone: string;
  /** The row matched an existing record and the save still needs keep or correct. */
  askDecision: boolean;
  decision: 'keep' | 'correct' | null;
  onDecision: (d: 'keep' | 'correct') => void;
}) {
  const t = useT();
  const f = useFormat(timeZone);
  const ex = result.existing_session;
  return (
    <div className="cor-stack cor-stack--tight" role="status">
      <p>
        <Badge tone={OUTCOME_TONE[result.outcome] ?? 'neutral'}>
          {t(`ppr.outcome.${result.outcome}`)}
        </Badge>
      </p>
      {result.errors.map((e) => (
        <p key={`${e.code}-${e.message}`} className="bkl-field__error">
          {codeText(t, e.code, e.message)}
        </p>
      ))}
      {ex ? (
        <p className="cor-muted">
          {t('ppr.existing', {
            arrival: f.time(ex.arrival_time),
            departure: ex.departure_time ? f.time(ex.departure_time) : t('common.no_data'),
          })}
        </p>
      ) : null}
      {askDecision ? (
        <RadioGroup
          legend={t('ppr.decision')}
          name={`decision-${result.row_ref}`}
          required
          value={decision}
          onChange={(v) => onDecision(v === 'correct' ? 'correct' : 'keep')}
          options={[
            { value: 'keep', label: t('ppr.decision.keep') },
            { value: 'correct', label: t('ppr.decision.correct') },
          ]}
        />
      ) : null}
    </div>
  );
}

/** A per-row error in the reader's language when the code is known; the server text otherwise. */
function codeText(t: ReturnType<typeof useT>, code: string, fallback: string): string {
  const key = `cor.code.${code}`;
  return isMessageKey(key) ? t(key) : fallback;
}
