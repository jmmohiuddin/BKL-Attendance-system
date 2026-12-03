import { businessDate as toBusinessDate } from '@bkl/domain';
import type {
  CorrectionRequest,
  PaperEntriesBody,
  PaperEntriesResult,
  PaperIncident,
  PaperRow,
  PaperRowResult,
} from '@bkl/contracts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Db } from '../../core/db/pool.ts';
import { withTransaction, type Tx, type TxScope } from '../../core/db/tx.ts';
import {
  assertVersion,
  badRequest,
  conflict,
  isAppError,
  notFound,
  unprocessable,
} from '../../core/errors/problem.ts';
import { decodeCursor, page } from '../../core/http/pagination.ts';
import { loadCenterConfig, lockStudent, type SessionRow } from '../attendance/repo.ts';
import { existingRecords, planCorrection } from './operations.ts';
import { createCorrectionInTx, type Caller, type CorrectionDeps } from './service.ts';

/**
 * Paper fallback back-entry (WP-C11; FR-105, OPS-016, TC-FR-013, TC-OPS-013). During an outage staff
 * keep a paper sheet with an incident number; afterwards each row is entered as a correction with
 * source 'paper' and the incident number. Before anything is created the tool looks for an existing
 * record of that student and day: a match is never duplicated - the staff member decides to keep the
 * existing record or correct it with the sheet's times. Rows are processed one transaction each, so
 * one refused row never loses the others.
 */

interface IncidentRow {
  incident_id: string;
  center_id: string;
  incident_ref: string;
  business_date: string;
  status: 'open' | 'closed';
  note: string | null;
  opened_by: string;
  opened_at: Date;
  closed_by: string | null;
  closed_at: Date | null;
  version: number;
  entered_rows: number;
  kept_rows: number;
}

const INCIDENT_SELECT = `SELECT i.incident_id, i.center_id, i.incident_ref, i.business_date::text AS business_date,
         i.status, i.note, i.opened_by, i.opened_at, i.closed_by, i.closed_at, i.version,
         (SELECT count(DISTINCT c.after_value -> 'meta' ->> 'row_ref')::int
            FROM correction c LEFT JOIN correction_approval a ON a.correction_id = c.correction_id
           WHERE c.center_id = i.center_id AND c.source = 'paper' AND c.source_ref = i.incident_ref
             AND c.after_value -> 'meta' ->> 'paper_incident_id' = i.incident_id::text
             AND a.decision IS DISTINCT FROM 'rejected') AS entered_rows,
         (SELECT count(*)::int FROM paper_entry_decision d WHERE d.incident_id = i.incident_id) AS kept_rows
    FROM paper_incident i`;

function toDto(r: IncidentRow): PaperIncident {
  return {
    incident_id: r.incident_id,
    center_id: r.center_id,
    incident_ref: r.incident_ref,
    business_date: r.business_date,
    status: r.status,
    note: r.note,
    opened_by: r.opened_by,
    opened_at: r.opened_at.toISOString(),
    closed_by: r.closed_by,
    closed_at: r.closed_at?.toISOString() ?? null,
    entered_rows: r.entered_rows,
    kept_rows: r.kept_rows,
    version: r.version,
  };
}

async function findIncident(tx: Tx, incidentId: string, lock = false): Promise<IncidentRow | null> {
  if (lock) {
    const l = await tx.query('SELECT 1 FROM paper_incident WHERE incident_id = $1 FOR UPDATE', [
      incidentId,
    ]);
    if (l.rows.length === 0) return null;
  }
  const { rows } = await tx.query<IncidentRow>(`${INCIDENT_SELECT} WHERE i.incident_id = $1`, [
    incidentId,
  ]);
  return rows[0] ?? null;
}

export async function createIncident(
  tx: Tx,
  caller: Caller,
  centerId: string,
  body: { incident_ref: string; business_date: string; note?: string | undefined },
): Promise<PaperIncident> {
  const center = await tx.query<{ time_zone: string }>(
    'SELECT time_zone FROM center WHERE center_id = $1',
    [centerId],
  );
  if (!center.rows[0]) throw notFound();
  caller.authorize(centerId);
  const today = toBusinessDate(new Date(), center.rows[0].time_zone);
  if (body.business_date > today) {
    throw unprocessable(
      'The sheet date cannot be in the future',
      [{ path: 'body.business_date', message: 'time_in_future' }],
      'time_in_future',
    );
  }
  const { rows } = await tx.query<{ incident_id: string }>(
    `INSERT INTO paper_incident (center_id, incident_ref, business_date, note, opened_by)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (center_id, incident_ref) DO NOTHING
     RETURNING incident_id`,
    [centerId, body.incident_ref, body.business_date, body.note ?? null, caller.user.userId],
  );
  if (!rows[0]) throw conflict('This incident number is already registered', 'incident_exists');
  await writeAudit(tx, {
    ...caller.audit,
    action: 'paper_incident.opened',
    objectType: 'paper_incident',
    objectId: rows[0].incident_id,
    objectRef: body.incident_ref,
    centerId,
    after: { business_date: body.business_date, status: 'open' },
    reason: body.note ?? null,
  });
  return toDto((await findIncident(tx, rows[0].incident_id))!);
}

export async function listIncidents(
  tx: Tx,
  centerId: string,
  q: { status?: 'open' | 'closed' | undefined; limit: number; cursor?: string | undefined },
): Promise<{ items: PaperIncident[]; next_cursor: string | null }> {
  const params: unknown[] = [centerId];
  const where = ['i.center_id = $1'];
  if (q.status) {
    params.push(q.status);
    where.push(`i.status = $${params.length}`);
  }
  const c = decodeCursor(q.cursor);
  if (c) {
    if (typeof c.k !== 'string' || Number.isNaN(Date.parse(c.k))) {
      throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
    }
    params.push(c.k, c.id);
    where.push(
      `(i.opened_at, i.incident_id::text) > ($${params.length - 1}::timestamptz, $${params.length})`,
    );
  }
  params.push(q.limit + 1);
  const { rows } = await tx.query<IncidentRow>(
    `${INCIDENT_SELECT} WHERE ${where.join(' AND ')}
      ORDER BY i.opened_at, i.incident_id::text LIMIT $${params.length}`,
    params,
  );
  const p = page(rows, q.limit, (r) => ({ k: r.opened_at.toISOString(), id: r.incident_id }));
  return { items: p.items.map(toDto), next_cursor: p.next_cursor };
}

export async function getIncident(
  tx: Tx,
  incidentId: string,
  authorize: (centerId: string) => void,
): Promise<PaperIncident> {
  const r = await findIncident(tx, incidentId);
  if (!r) throw notFound();
  authorize(r.center_id);
  return toDto(r);
}

/** DOC-027 §5: close the incident when every row of the sheet is entered. */
export async function closeIncident(
  tx: Tx,
  caller: Caller,
  incidentId: string,
  body: { version: number },
): Promise<PaperIncident> {
  const r = await findIncident(tx, incidentId, true);
  if (!r) throw notFound();
  caller.authorize(r.center_id);
  assertVersion(body.version, r.version);
  if (r.status === 'closed') throw conflict('The incident is already closed', 'incident_closed');
  await tx.query(
    `UPDATE paper_incident SET status = 'closed', closed_by = $2, closed_at = now() WHERE incident_id = $1`,
    [incidentId, caller.user.userId],
  );
  await writeAudit(tx, {
    ...caller.audit,
    action: 'paper_incident.closed',
    objectType: 'paper_incident',
    objectId: incidentId,
    objectRef: r.incident_ref,
    centerId: r.center_id,
    before: { status: 'open', entered_rows: r.entered_rows, kept_rows: r.kept_rows },
    after: { status: 'closed' },
  });
  return toDto((await findIncident(tx, incidentId))!);
}

// ---------------------------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------------------------

function existingDto(s: SessionRow): NonNullable<PaperRowResult['existing_session']> {
  return {
    session_id: s.session_id,
    state: s.state,
    arrival_time: s.arrival_time.toISOString(),
    departure_time: s.departure_time?.toISOString() ?? null,
    version: s.version,
  };
}

function result(
  row: PaperRow,
  outcome: PaperRowResult['outcome'],
  extra: Partial<PaperRowResult> = {},
): PaperRowResult {
  return {
    row_ref: row.row_ref,
    outcome,
    correction_ids: [],
    session_id: null,
    existing_session: null,
    errors: [],
    ...extra,
  };
}

/** Corrections that turn an existing visit into what the sheet says (keep-or-correct: correct). */
function correctionRequests(
  s: SessionRow,
  row: PaperRow,
  common: {
    reason_code: CorrectionRequest['reason_code'];
    note?: string;
    source: 'paper';
    source_ref: string;
  },
): CorrectionRequest[] {
  const sheetArrival = Date.parse(row.arrival_time);
  const sheetDeparture = row.departure_time ? Date.parse(row.departure_time) : null;
  const arrivalDiffers = sheetArrival !== s.arrival_time.getTime();
  const out: CorrectionRequest[] = [];
  if (s.state === 'closed') {
    const departureDiffers =
      sheetDeparture !== null && sheetDeparture !== s.departure_time?.getTime();
    if (arrivalDiffers || departureDiffers) {
      out.push({
        type: 'replace_time',
        session_id: s.session_id,
        ...(arrivalDiffers ? { arrival_time: row.arrival_time } : {}),
        ...(departureDiffers ? { departure_time: row.departure_time } : {}),
        version: row.version ?? s.version,
        confirmed: true,
        ...common,
      });
    }
    return out;
  }
  // Open / Incomplete: fix the arrival first, then add the sheet's departure.
  if (arrivalDiffers) {
    out.push({
      type: 'replace_time',
      session_id: s.session_id,
      arrival_time: row.arrival_time,
      version: row.version ?? s.version,
      confirmed: true,
      ...common,
    });
  }
  if (sheetDeparture !== null) {
    out.push({
      type: 'add_departure',
      session_id: s.session_id,
      departure_time: row.departure_time!,
      version: (row.version ?? s.version) + out.length,
      ...common,
    });
  }
  return out;
}

async function processRow(
  tx: Tx,
  deps: CorrectionDeps,
  caller: Caller,
  incident: IncidentRow,
  row: PaperRow,
  body: PaperEntriesBody,
): Promise<PaperRowResult> {
  const dryRun = body.dry_run === true;
  const meta = { paper_incident_id: incident.incident_id, row_ref: row.row_ref };
  const { rows: entered } = await tx.query<{ correction_id: string }>(
    `SELECT c.correction_id FROM correction c
       LEFT JOIN correction_approval a ON a.correction_id = c.correction_id
      WHERE c.center_id = $1 AND c.source = 'paper' AND c.source_ref = $2
        AND c.after_value -> 'meta' ->> 'paper_incident_id' = $3
        AND c.after_value -> 'meta' ->> 'row_ref' = $4
        AND a.decision IS DISTINCT FROM 'rejected'
      ORDER BY c.created_at`,
    [incident.center_id, incident.incident_ref, incident.incident_id, row.row_ref],
  );
  const kept = await tx.query(
    'SELECT 1 FROM paper_entry_decision WHERE incident_id = $1 AND row_ref = $2',
    [incident.incident_id, row.row_ref],
  );
  if (entered.length > 0 || kept.rows.length > 0) {
    return result(row, 'already_entered', { correction_ids: entered.map((e) => e.correction_id) });
  }
  if (!(await lockStudent(tx, row.student_id))) throw notFound();
  const cfg = await loadCenterConfig(tx, deps.settings, incident.center_id);
  const arrivalAt = new Date(row.arrival_time);
  if (toBusinessDate(arrivalAt, cfg.timeZone) !== incident.business_date) {
    throw unprocessable(
      'The row is not on the date of the paper sheet',
      [{ path: 'body.rows.arrival_time', message: 'outside_attendance_day' }],
      'outside_attendance_day',
    );
  }
  const departureAt = row.departure_time ? new Date(row.departure_time) : null;
  const existing = await existingRecords(
    tx,
    cfg,
    row.student_id,
    incident.business_date,
    arrivalAt,
    departureAt,
  );
  const common = {
    reason_code: body.reason_code,
    ...(body.note ? { note: body.note } : {}),
    source: 'paper' as const,
    source_ref: incident.incident_ref,
  };

  if (existing.length === 0) {
    const request: CorrectionRequest = {
      type: 'add_arrival',
      center_id: incident.center_id,
      student_id: row.student_id,
      arrival_time: row.arrival_time,
      ...(row.departure_time ? { departure_time: row.departure_time } : {}),
      business_date: incident.business_date,
      ...common,
    };
    if (dryRun) {
      await planCorrection(
        { tx, settings: deps.settings, now: new Date(), authorize: caller.authorize },
        request,
      );
      return result(row, 'would_create');
    }
    const c = await createCorrectionInTx(tx, deps, caller, request, { meta });
    return result(row, c.approval_status === 'pending' ? 'pending_approval' : 'created', {
      correction_ids: [c.correction_id],
      session_id: c.application?.session_id ?? null,
    });
  }

  // FR-105: an existing record is never duplicated - keep it or correct it.
  const match = row.existing_session_id
    ? existing.find((s) => s.session_id === row.existing_session_id)
    : existing.length === 1
      ? existing[0]
      : undefined;
  if (!row.decision || !match) {
    return result(row, 'needs_decision', { existing_session: existingDto(match ?? existing[0]!) });
  }
  if (row.decision === 'correct') {
    if (row.version === undefined) {
      throw unprocessable(
        'Give the version of the existing visit to correct it',
        [{ path: 'body.rows.version', message: 'version_required' }],
        'version_required',
      );
    }
    const requests = correctionRequests(match, row, common);
    if (requests.length > 0) {
      if (dryRun) {
        await planCorrection(
          { tx, settings: deps.settings, now: new Date(), authorize: caller.authorize },
          requests[0]!,
        );
        return result(row, 'corrected', { existing_session: existingDto(match) });
      }
      const ids: string[] = [];
      for (const request of requests) {
        const c = await createCorrectionInTx(tx, deps, caller, request, { meta });
        ids.push(c.correction_id);
        if (c.approval_status === 'pending') {
          return result(row, 'pending_approval', {
            correction_ids: ids,
            session_id: match.session_id,
            existing_session: existingDto(match),
          });
        }
      }
      return result(row, 'corrected', {
        correction_ids: ids,
        session_id: match.session_id,
        existing_session: existingDto(match),
      });
    }
  }
  // 'keep' (or 'correct' with nothing to change): the existing record stands.
  if (!dryRun) {
    caller.authorize(incident.center_id);
    await tx.query(
      `INSERT INTO paper_entry_decision (incident_id, center_id, row_ref, student_id, session_id,
              decision, sheet_values, decided_by)
       VALUES ($1, $2, $3, $4, $5, 'kept_existing', $6, $7)`,
      [
        incident.incident_id,
        incident.center_id,
        row.row_ref,
        row.student_id,
        match.session_id,
        JSON.stringify({
          arrival_time: row.arrival_time,
          departure_time: row.departure_time ?? null,
        }),
        caller.user.userId,
      ],
    );
    await writeAudit(tx, {
      ...caller.audit,
      action: 'paper_incident.row_kept',
      objectType: 'paper_incident',
      objectId: incident.incident_id,
      objectRef: `${incident.incident_ref}#${row.row_ref}`.slice(0, 120),
      centerId: incident.center_id,
      after: { row_ref: row.row_ref, session_id: match.session_id, decision: 'kept_existing' },
      reason: body.note ?? null,
    });
  }
  return result(row, 'kept', {
    session_id: match.session_id,
    existing_session: existingDto(match),
  });
}

export async function enterRows(
  db: Db,
  scope: TxScope,
  deps: CorrectionDeps,
  caller: Caller,
  incidentId: string,
  body: PaperEntriesBody,
): Promise<PaperEntriesResult> {
  const refs = new Set<string>();
  for (const r of body.rows) {
    if (refs.has(r.row_ref)) {
      throw badRequest('Row references must be unique', [
        { path: 'body.rows.row_ref', message: `duplicate row_ref ${r.row_ref}` },
      ]);
    }
    refs.add(r.row_ref);
  }
  const incident = await withTransaction(db, scope, async (tx) => {
    const i = await findIncident(tx, incidentId);
    if (!i) throw notFound();
    caller.authorize(i.center_id);
    return i;
  });
  if (incident.status !== 'open') throw conflict('The incident is closed', 'incident_closed');
  const results: PaperRowResult[] = [];
  for (const row of body.rows) {
    try {
      results.push(
        await withTransaction(db, scope, async (tx) => {
          // Serialise with a concurrent close of the incident, and refuse rows once it is closed.
          const current = await tx.query<{ status: string }>(
            'SELECT status FROM paper_incident WHERE incident_id = $1 FOR SHARE',
            [incidentId],
          );
          if (current.rows[0]?.status !== 'open') {
            throw conflict('The incident is closed', 'incident_closed');
          }
          // One sheet row at a time: a concurrent submission of the same row waits and then sees
          // it as already entered, so the row never becomes two records (FR-105).
          await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 44))', [
            `paper:${incidentId}:${row.row_ref}`,
          ]);
          const r = await processRow(tx, deps, caller, incident, row, body);
          if (body.dry_run) {
            // Nothing of a dry run is kept.
            throw new DryRunResult(r);
          }
          return r;
        }),
      );
    } catch (err) {
      if (err instanceof DryRunResult) {
        results.push(err.result);
        continue;
      }
      if (!isAppError(err)) throw err;
      results.push(
        result(row, 'rejected', {
          errors: [{ code: err.code ?? err.slug, message: err.detail ?? err.message }],
        }),
      );
    }
  }
  return { incident_id: incidentId, dry_run: body.dry_run === true, results };
}

class DryRunResult extends Error {
  readonly result: PaperRowResult;
  constructor(r: PaperRowResult) {
    super('dry run');
    this.result = r;
  }
}
