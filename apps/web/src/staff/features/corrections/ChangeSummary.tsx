import type { ReactNode } from 'react';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import { flagLabel } from './common.tsx';

/**
 * Before / after of a correction (FR-043, FR-086, DOC-009 W16): only the facts that changed, the
 * old value struck through next to the new one, in plain words. Values come from the correction
 * record (`before` / `after` summaries written by the server); unknown keys are not shown.
 */
type Snapshot = Record<string, unknown>;

const FIELDS = [
  'arrival_time',
  'departure_time',
  'state',
  'departure_unknown',
  'student_id',
] as const;
type Field = (typeof FIELDS)[number];

const FIELD_KEY = {
  arrival_time: 'hist.col.arrival',
  departure_time: 'hist.col.departure',
  state: 'hist.col.state',
  departure_unknown: 'cor.change.departure_unknown',
  student_id: 'hist.col.student',
} as const;

/** Values may sit at the top level or inside a nested `session` summary. */
function read(s: Snapshot, field: Field): unknown {
  if (field in s) return s[field];
  const nested = s['session'];
  if (nested && typeof nested === 'object' && field in nested) {
    return (nested as Snapshot)[field];
  }
  return undefined;
}

export function ChangeSummary({
  before,
  after,
  timeZone,
  studentName,
}: {
  before: Snapshot;
  after: Snapshot;
  timeZone: string;
  /** Name of the corrected student, shown when the visit moved to another student. */
  studentName?: string | null;
}) {
  const t = useT();
  const f = useFormat(timeZone);

  const show = (field: Field, v: unknown): ReactNode => {
    if (v === undefined || v === null || v === '') return t('common.no_data');
    if (field === 'arrival_time' || field === 'departure_time') {
      return typeof v === 'string' ? f.dateTime(v) : JSON.stringify(v);
    }
    if (field === 'state' && typeof v === 'string') {
      return v === 'open' || v === 'closed' || v === 'incomplete' || v === 'voided'
        ? t(`stf.session.${v}`)
        : v;
    }
    if (field === 'departure_unknown') return v === true ? t('common.yes') : t('common.no');
    if (field === 'student_id') return t('cor.change.other_student');
    return typeof v === 'string' || typeof v === 'number' ? String(v) : JSON.stringify(v);
  };

  const rows = FIELDS.flatMap((field) => {
    const b = read(before, field);
    const a = read(after, field);
    if (a === undefined) return [];
    if (JSON.stringify(a) === JSON.stringify(b)) return [];
    return [{ field, b, a }];
  });
  const addedFlags = (() => {
    const flagsOf = (snap: Snapshot): string[] => {
      const v = snap['flags'] ?? (snap['session'] as Snapshot | null | undefined)?.['flags'];
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    };
    const old = new Set(flagsOf(before));
    return flagsOf(after).filter((x) => !old.has(x));
  })();

  if (rows.length === 0 && addedFlags.length === 0) {
    return <p className="cor-muted">{t('cor.change.none')}</p>;
  }
  return (
    <dl className="cor-change">
      <dt className="cor-change__head">{t('cor.change.what')}</dt>
      <dd className="cor-change__head">{t('cor.change.before')}</dd>
      <dd className="cor-change__head">{t('cor.change.after')}</dd>
      {rows.map(({ field, b, a }) => (
        <div key={field} style={{ display: 'contents' }}>
          <dt>{t(FIELD_KEY[field])}</dt>
          <dd className="cor-change__old">
            <span className="bkl-visually-hidden">{t('cor.change.before')}: </span>
            {field === 'student_id' && studentName ? studentName : show(field, b)}
          </dd>
          <dd>
            <span className="bkl-visually-hidden">{t('cor.change.after')}: </span>
            {show(field, a)}
          </dd>
        </div>
      ))}
      {addedFlags.length > 0 ? (
        <div style={{ display: 'contents' }}>
          <dt>{t('hist.col.flags')}</dt>
          <dd className="cor-change__old">{t('common.no_data')}</dd>
          <dd>{addedFlags.map((fl) => flagLabel(t, fl)).join(', ')}</dd>
        </div>
      ) : null}
    </dl>
  );
}
