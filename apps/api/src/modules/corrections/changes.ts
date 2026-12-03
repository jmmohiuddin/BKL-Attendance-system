import type { ChangedAfterReportingItem, ChangedAfterReportingResponse } from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';
import { listCorrections, type CorrectionDeps } from './service.ts';

/**
 * Changed-after-reporting report (FR-090, BR-ATT-027, TC-COR-006): every correction applied to a
 * month while it was locked, oldest first, with who it is about. The report itself needs
 * `reports.read` (checked by the route); the student's name and number are added only when the
 * caller may also read attendance at the center (`showStudent`), otherwise they stay null and the
 * row keeps the student_id only. Rows keep the name the student has now (an anonymised student shows
 * the anonymised name).
 */

export interface ChangedAfterReportingQuery {
  centerId: string;
  month: string;
  /** null = every row (exports). */
  limit: number | null;
  cursor?: string | undefined;
  showStudent: boolean;
}

/** Rows read per page when an export asks for every row (keyset pages, no OFFSET). */
const EXPORT_PAGE = 200;

export async function changedAfterReporting(
  tx: Tx,
  deps: CorrectionDeps,
  q: ChangedAfterReportingQuery,
): Promise<ChangedAfterReportingResponse> {
  const scope = { all: false, centerIds: [q.centerId] };
  const filter = { center_id: q.centerId, month: q.month, changed_after_reporting: true };
  let items: Awaited<ReturnType<typeof listCorrections>>['items'];
  let nextCursor: string | null;
  if (q.limit !== null) {
    const page = await listCorrections(tx, deps, scope, {
      ...filter,
      limit: q.limit,
      cursor: q.cursor,
    });
    items = page.items;
    nextCursor = page.next_cursor;
  } else {
    items = [];
    let cursor: string | undefined = q.cursor;
    for (;;) {
      const page = await listCorrections(tx, deps, scope, { ...filter, limit: EXPORT_PAGE, cursor });
      items.push(...page.items);
      if (!page.next_cursor) break;
      cursor = page.next_cursor;
    }
    nextCursor = null;
  }

  const students = new Map<string, { display_name: string; student_number: string | null }>();
  const ids = [...new Set(items.map((c) => c.student_id).filter((x): x is string => x !== null))];
  if (q.showStudent && ids.length > 0) {
    const { rows } = await tx.query<{
      student_id: string;
      display_name: string;
      student_number: string | null;
    }>(
      `SELECT student_id, display_name, student_number FROM student WHERE student_id = ANY ($1::uuid[])`,
      [ids],
    );
    for (const r of rows) students.set(r.student_id, r);
  }
  const out: ChangedAfterReportingItem[] = items.map((c) => {
    const s = c.student_id ? students.get(c.student_id) : undefined;
    return {
      ...c,
      student_display_name: s?.display_name ?? null,
      student_number: s?.student_number ?? null,
    };
  });
  return { items: out, next_cursor: nextCursor };
}
