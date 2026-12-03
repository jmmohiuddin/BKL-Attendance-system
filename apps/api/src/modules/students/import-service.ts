import type { FastifyRequest } from 'fastify';
import { v7 as uuidv7 } from 'uuid';
import {
  IMPORT_PREVIEW_ROWS,
  type CommitImportBody,
  type CreateImportBody,
  type ImportBatch,
  type ImportBatchSummary,
  type ImportDryRunResponse,
  type ImportRowIssue,
  type ImportRowPreview,
  type ImportRowReport,
  type ReverseImportBody,
} from '@bkl/contracts';
import type { ScanValuePattern } from '@bkl/domain';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { requestActor } from '../../core/audit/context.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import { maskValue } from '../../core/crypto/index.ts';
import type { Tx } from '../../core/db/tx.ts';
import { assertVersion, conflict, notFound, unprocessable } from '../../core/errors/problem.ts';
import { page } from '../../core/http/pagination.ts';
import { DEFAULT_TIME_ZONE, localDate } from '../../core/time/index.ts';
import { bumpRosterVersion } from '../credentials/roster.ts';
import {
  hashCandidates,
  normaliseValue,
  patternFromSettings,
  protectValue,
} from '../credentials/values.ts';
import { DUPLICATE_NAME_SIMILARITY } from './duplicates.ts';
import {
  decodeUpload,
  latinDigits,
  parseImportDate,
  readImportFile,
  type ImportFormat,
  type RawImportRow,
} from './import-parse.ts';
import { cursorWithUuid } from './common.ts';
import type { StudentDeps } from './service.ts';

/**
 * Student import (WP-C7): FR-092 template upload (CSV UTF-8 / .xlsx), FR-093 dry run with row-level
 * errors and a preview, FR-094 commit as a recorded batch, FR-095 reversal (DATA-015). HQ only
 * (students.import, MFA). The stored batch report holds row numbers, outcomes, issue codes and IDs -
 * never names or code values (SEC-030, API-017); names appear only in the dry-run response to the
 * uploader.
 */

const PROGRAM_COLUMNS = [
  { column: 'program_math_start', code: 'MATH' },
  { column: 'program_english_start', code: 'ENGLISH' },
] as const;

const STATUS_WORDS: Record<string, 'active' | 'inactive' | 'withdrawn'> = {
  active: 'active',
  inactive: 'inactive',
  withdrawn: 'withdrawn',
};

/**
 * FR-059: an Inactive student always carries a reason. The template has no reason column, so an
 * Inactive row is recorded with this system reason (staff can change it on the record).
 */
const IMPORTED_INACTIVE_REASON = 'Imported as inactive';

/** Enrollment start dates may lie up to this many days ahead (DOC-046 "not in the future beyond policy"). */
const MAX_FUTURE_START_DAYS = 365;

interface ValidRow {
  row: number;
  centerId: string;
  displayName: string;
  displayNameAlt: string | null;
  shortName: string;
  studentNumber: string | null;
  status: 'active' | 'inactive' | 'withdrawn';
  consentReference: string | null;
  programs: Array<{ programId: string; code: string; start: string }>;
  code: string | null;
}

interface Validation {
  reports: ImportRowReport[];
  valid: Map<number, ValidRow>;
  preview: ImportRowPreview[];
  centers: Set<string>;
}

interface BatchRow {
  batch_id: string;
  center_id: string | null;
  file_name: string;
  file_sha256: Buffer;
  format: ImportFormat | null;
  rows_total: number;
  rows_ok: number;
  rows_error: number;
  rows_duplicate: number;
  status: 'dry_run' | 'committed' | 'reversed';
  report: { rows?: ImportRowReport[] } | null;
  created_by: string;
  created_at: Date;
  committed_by: string | null;
  committed_at: Date | null;
  reversed_by: string | null;
  reversed_at: Date | null;
  version: number;
}

const BATCH_COLUMNS = `batch_id, center_id, file_name, file_sha256, format, rows_total, rows_ok, rows_error,
  rows_duplicate, status, report, created_by, created_at, committed_by, committed_at, reversed_by,
  reversed_at, version`;

function toSummary(b: BatchRow): ImportBatchSummary {
  return {
    batch_id: b.batch_id,
    center_id: b.center_id,
    file_name: b.file_name,
    file_sha256: b.file_sha256.toString('hex'),
    format: b.format,
    rows_total: b.rows_total,
    rows_ok: b.rows_ok,
    rows_error: b.rows_error,
    rows_duplicate: b.rows_duplicate,
    status: b.status,
    reversible: b.status === 'committed',
    created_by: b.created_by,
    created_at: b.created_at.toISOString(),
    committed_by: b.committed_by,
    committed_at: b.committed_at ? b.committed_at.toISOString() : null,
    reversed_by: b.reversed_by,
    reversed_at: b.reversed_at ? b.reversed_at.toISOString() : null,
    version: b.version,
  };
}

function toBatch(b: BatchRow): ImportBatch {
  return { ...toSummary(b), rows: b.report?.rows ?? [] };
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function issue(field: string, code: string, message: string): ImportRowIssue {
  return { field, code, message };
}

/** Normalise a code from a file: configured prefix/suffix stripped as scanned, else as typed. */
function normaliseFileCode(pattern: ScanValuePattern, raw: string): string | null {
  const value = latinDigits(raw);
  const scanned = normaliseValue(pattern, value, 'scanned');
  if (scanned.ok) return scanned.value;
  const typed = normaliseValue(pattern, value, 'typed');
  return typed.ok ? typed.value : null;
}

/**
 * Validate every row against the template rules (DOC-046 §7), the register and the other rows.
 * Rows with issues are 'error'; rows that may duplicate a student or another row are 'duplicate'.
 */
async function validateRows(
  tx: Tx,
  deps: StudentDeps,
  user: UserPrincipal,
  rows: RawImportRow[],
): Promise<Validation> {
  const importScope = user.access.permissions.get('students.import');
  const readScope = user.access.permissions.get('students.read');

  // Reference data in bulk.
  const codes = [...new Set(rows.map((r) => r.center_code.toUpperCase()).filter((c) => c !== ''))];
  const centerRows = await tx.query<{
    center_id: string;
    center_code: string;
    status: string;
    time_zone: string;
  }>(
    `SELECT center_id, center_code, status, time_zone FROM center WHERE upper(center_code) = ANY($1::text[])`,
    [codes],
  );
  const centers = new Map(centerRows.rows.map((c) => [c.center_code.toUpperCase(), c]));
  const programRows = await tx.query<{ program_id: string; program_code: string }>(
    `SELECT program_id, program_code FROM program WHERE program_code = ANY($1::text[])`,
    [PROGRAM_COLUMNS.map((p) => p.code)],
  );
  const programs = new Map(programRows.rows.map((p) => [p.program_code, p.program_id]));
  const gate = (await deps.settings.resolve(tx, null)).values.consent_gate;
  const patterns = new Map<string, ScanValuePattern>();
  const patternFor = async (centerId: string) => {
    let p = patterns.get(centerId);
    if (!p) {
      p = patternFromSettings((await deps.settings.resolve(tx, centerId)).values.scan_pattern);
      patterns.set(centerId, p);
    }
    return p;
  };

  const reports: ImportRowReport[] = [];
  const valid = new Map<number, ValidRow>();
  const preview: ImportRowPreview[] = [];
  const usedCenters = new Set<string>();
  const codeHashes = new Map<number, Buffer>();
  // Lookup hashes per row: current pepper first, previous pepper during a rotation window.
  const codeLookup = new Map<number, Buffer[]>();

  for (const r of rows) {
    const issues: ImportRowIssue[] = [];
    const n = r.row;
    // Center.
    const center = r.center_code ? centers.get(r.center_code.toUpperCase()) : undefined;
    const permitted =
      center &&
      center.status === 'active' &&
      importScope !== undefined &&
      (importScope === 'all' || importScope.has(center.center_id));
    if (!r.center_code) {
      issues.push(issue('center_code', 'required', `Row ${n}: 'center_code' is required`));
    } else if (!permitted) {
      issues.push(
        issue(
          'center_code',
          'center_not_permitted',
          `Row ${n}: center '${r.center_code}' not found or not permitted`,
        ),
      );
    }
    // Names.
    if (!r.name_bangla && !r.name_english) {
      issues.push(
        issue('name_bangla', 'required', `Row ${n}: 'name_bangla' or 'name_english' is required`),
      );
    }
    for (const c of ['name_bangla', 'name_english'] as const) {
      if ([...r[c]].length > 120)
        issues.push(issue(c, 'too_long', `Row ${n}: '${c}' is longer than 120 characters`));
    }
    if (!r.display_name) {
      issues.push(issue('display_name', 'required', `Row ${n}: 'display_name' is required`));
    } else if ([...r.display_name].length > 20) {
      issues.push(
        issue('display_name', 'too_long', `Row ${n}: 'display_name' is longer than 20 characters`),
      );
    }
    // Status.
    const status = r.status ? STATUS_WORDS[r.status.toLowerCase()] : undefined;
    if (!r.status) {
      issues.push(issue('status', 'required', `Row ${n}: 'status' is required`));
    } else if (!status) {
      issues.push(
        issue('status', 'invalid_status', `Row ${n}: status must be Active, Inactive or Withdrawn`),
      );
    }
    // Student number.
    const studentNumber = r.bkl_student_number ? latinDigits(r.bkl_student_number) : null;
    if (studentNumber && studentNumber.length > 32) {
      issues.push(
        issue(
          'bkl_student_number',
          'too_long',
          `Row ${n}: 'bkl_student_number' is longer than 32 characters`,
        ),
      );
    }
    // Consent.
    if (r.consent_reference && [...r.consent_reference].length > 80) {
      issues.push(
        issue(
          'consent_reference',
          'too_long',
          `Row ${n}: 'consent_reference' is longer than 80 characters`,
        ),
      );
    }
    if (gate && status === 'active' && !r.consent_reference) {
      issues.push(
        issue(
          'consent_reference',
          'consent_missing',
          `Row ${n}: 'consent_reference' is required for an active student`,
        ),
      );
    }
    // Programs.
    const today = localDate(new Date(), center?.time_zone ?? DEFAULT_TIME_ZONE);
    const rowPrograms: ValidRow['programs'] = [];
    for (const p of PROGRAM_COLUMNS) {
      const raw = r[p.column];
      if (!raw) continue;
      const date = parseImportDate(raw);
      if (!date) {
        issues.push(issue(p.column, 'invalid_date', `Row ${n}: ${p.column} is not a valid date`));
      } else if (date > addDays(today, MAX_FUTURE_START_DAYS)) {
        issues.push(
          issue(p.column, 'future_date', `Row ${n}: ${p.column} is too far in the future`),
        );
      } else {
        const programId = programs.get(p.code);
        if (!programId)
          issues.push(
            issue(p.column, 'unknown_program', `Row ${n}: program ${p.code} is not set up`),
          );
        else rowPrograms.push({ programId, code: p.code, start: date });
      }
    }
    if (
      status === 'active' &&
      rowPrograms.length === 0 &&
      !issues.some((i) => i.field.startsWith('program_'))
    ) {
      issues.push(
        issue(
          'program_math_start',
          'program_required',
          `Row ${n}: an active student needs at least one program start date`,
        ),
      );
    }
    // Code.
    let code: string | null = null;
    if (r.code_value && center && permitted) {
      code = normaliseFileCode(await patternFor(center.center_id), r.code_value);
      if (code === null) {
        issues.push(
          issue(
            'code_value',
            'invalid_code_format',
            `Row ${n}: code value does not match the configured code format`,
          ),
        );
      } else {
        const candidates = hashCandidates(deps.config, code);
        codeHashes.set(n, candidates[0]!);
        codeLookup.set(n, candidates);
      }
    }

    if (center && permitted) usedCenters.add(center.center_id);
    const displayName = r.name_bangla || r.name_english;
    if (issues.length === 0 && center && status) {
      valid.set(n, {
        row: n,
        centerId: center.center_id,
        displayName,
        displayNameAlt: r.name_bangla && r.name_english ? r.name_english : null,
        shortName: r.display_name,
        studentNumber,
        status,
        consentReference: r.consent_reference || null,
        programs: rowPrograms,
        code,
      });
    }
    reports.push({
      row: n,
      outcome: 'ok',
      issues,
      duplicate_of: [],
      duplicate_rows: [],
      student_id: null,
    });
    if (preview.length < IMPORT_PREVIEW_ROWS) {
      preview.push({
        row: n,
        center_code: r.center_code || null,
        display_name: displayName || null,
        display_name_alt: r.name_bangla && r.name_english ? r.name_english : null,
        short_display_name: r.display_name || null,
        status: status ?? (r.status || null),
        programs: rowPrograms.map((p) => p.code),
        has_student_number: Boolean(studentNumber),
        has_consent_reference: Boolean(r.consent_reference),
        code_masked: code ? maskValue(code) : null,
      });
    }
  }
  const byRow = new Map(reports.map((rep) => [rep.row, rep]));

  // Uniqueness within the file: student numbers and codes.
  const firstNumber = new Map<string, number>();
  const firstCode = new Map<string, number>();
  for (const r of rows) {
    const rep = byRow.get(r.row)!;
    const num = r.bkl_student_number ? latinDigits(r.bkl_student_number) : '';
    if (num) {
      const first = firstNumber.get(num);
      if (first !== undefined) {
        rep.issues.push(
          issue(
            'bkl_student_number',
            'duplicate_in_file',
            `Row ${r.row}: student number also used in row ${first}`,
          ),
        );
      } else firstNumber.set(num, r.row);
    }
    const h = codeHashes.get(r.row);
    if (h) {
      const key = h.toString('hex');
      const first = firstCode.get(key);
      if (first !== undefined) {
        rep.issues.push(
          issue(
            'code_value',
            'duplicate_in_file',
            `Row ${r.row}: code value also used in row ${first}`,
          ),
        );
      } else firstCode.set(key, r.row);
    }
  }

  // Uniqueness against the register: student numbers (active/inactive) and codes (for all time).
  const numbers = [...firstNumber.keys()];
  if (numbers.length > 0) {
    const used = await tx.query<{ student_number: string }>(
      `SELECT student_number FROM student
        WHERE student_number = ANY($1::text[]) AND status IN ('active', 'inactive')`,
      [numbers],
    );
    const usedSet = new Set(used.rows.map((u) => u.student_number));
    for (const r of rows) {
      const num = r.bkl_student_number ? latinDigits(r.bkl_student_number) : '';
      if (num && usedSet.has(num)) {
        byRow
          .get(r.row)!
          .issues.push(
            issue(
              'bkl_student_number',
              'student_number_in_use',
              `Row ${r.row}: student number already used by another active student`,
            ),
          );
      }
    }
  }
  if (codeHashes.size > 0) {
    const hashes = [...codeLookup.values()].flat();
    const used = await tx.query<{ h: Buffer; kind: 'credential' | 'test_card' }>(
      `SELECT value_hash AS h, 'credential' AS kind FROM scan_credential WHERE value_hash = ANY($1::bytea[])`,
      [hashes],
    );
    // Center test cards (attendance module) are reserved values; the insert trigger re-checks them.
    const testCards = await tx.query<{ present: boolean }>(
      `SELECT to_regclass('public.center_test_card') IS NOT NULL AS present`,
    );
    if (testCards.rows[0]?.present) {
      const reserved = await tx.query<{ h: Buffer }>(
        `SELECT value_hash AS h FROM center_test_card WHERE value_hash = ANY($1::bytea[])`,
        [hashes],
      );
      used.rows.push(...reserved.rows.map((r) => ({ h: r.h, kind: 'test_card' as const })));
    }
    const usedMap = new Map(used.rows.map((u) => [u.h.toString('hex'), u.kind]));
    for (const [row, candidates] of codeLookup) {
      const kind = candidates
        .map((h) => usedMap.get(h.toString('hex')))
        .find((k) => k !== undefined);
      if (kind === 'credential') {
        byRow
          .get(row)!
          .issues.push(
            issue(
              'code_value',
              'credential_value_in_use',
              `Row ${row}: code value already assigned (codes are never reused)`,
            ),
          );
      } else if (kind === 'test_card') {
        byRow
          .get(row)!
          .issues.push(
            issue(
              'code_value',
              'credential_value_reserved',
              `Row ${row}: code value is reserved as a center test card`,
            ),
          );
      }
    }
  }

  // Possible duplicates within the file: same name (either script) at the same center.
  const nameKey = new Map<string, number[]>();
  for (const v of valid.values()) {
    for (const name of [v.displayName, v.displayNameAlt]) {
      if (!name) continue;
      const key = `${v.centerId}|${name.toLowerCase()}`;
      const list = nameKey.get(key) ?? [];
      if (!list.includes(v.row)) list.push(v.row);
      nameKey.set(key, list);
    }
  }
  for (const list of nameKey.values()) {
    if (list.length < 2) continue;
    for (const row of list) {
      const rep = byRow.get(row)!;
      for (const other of list) {
        if (other !== row && !rep.duplicate_rows.includes(other)) rep.duplicate_rows.push(other);
      }
    }
  }

  // Possible duplicates against the register (FR-058): trigram name match in either script or the
  // same BKL number, among students the importer may read.
  const inputRows: number[] = [];
  const inputNames: string[] = [];
  const inputNumbers: Array<string | null> = [];
  for (const v of valid.values()) {
    for (const name of [v.displayName, v.displayNameAlt]) {
      if (!name || name.length < 2) continue;
      inputRows.push(v.row);
      inputNames.push(name);
      inputNumbers.push(v.studentNumber);
    }
  }
  if (inputRows.length > 0 && readScope) {
    const centersFilter = readScope === 'all' ? null : [...readScope];
    const { rows: matches } = await tx.query<{ row: number; student_id: string }>(
      `WITH input AS (
         SELECT * FROM unnest($1::int[], $2::text[], $3::text[]) AS i(row, name, num)
       )
       SELECT DISTINCT i.row, s.student_id
         FROM input i
         JOIN student s
           ON s.status <> 'merged'
          AND ((s.display_name % i.name OR s.display_name_alt % i.name)
               AND greatest(similarity(s.display_name, i.name),
                            similarity(coalesce(s.display_name_alt, ''), i.name)) >= $4
               OR (i.num IS NOT NULL AND s.student_number = i.num))
        WHERE $5::uuid[] IS NULL OR EXISTS (
                SELECT 1 FROM student_center_assignment a
                 WHERE a.student_id = s.student_id AND a.center_id = ANY($5::uuid[]))
        ORDER BY i.row, s.student_id`,
      [inputRows, inputNames, inputNumbers, DUPLICATE_NAME_SIMILARITY, centersFilter],
    );
    for (const m of matches) {
      const rep = byRow.get(m.row)!;
      if (!rep.duplicate_of.includes(m.student_id) && rep.duplicate_of.length < 10) {
        rep.duplicate_of.push(m.student_id);
      }
    }
  }

  for (const rep of reports) {
    if (rep.issues.length > 0) {
      rep.outcome = 'error';
      valid.delete(rep.row);
    } else if (rep.duplicate_of.length > 0 || rep.duplicate_rows.length > 0) {
      rep.outcome = 'duplicate';
      for (const id of rep.duplicate_of) {
        rep.issues.push(
          issue(
            'name_bangla',
            'possible_duplicate',
            `Row ${rep.row}: may be the same student as ${id}; confirm or link`,
          ),
        );
      }
      for (const other of rep.duplicate_rows) {
        rep.issues.push(
          issue(
            'name_bangla',
            'possible_duplicate_in_file',
            `Row ${rep.row}: may be the same student as row ${other}`,
          ),
        );
      }
    }
  }
  return { reports, valid, preview, centers: usedCenters };
}

function counts(reports: ImportRowReport[]) {
  return {
    total: reports.length,
    ok: reports.filter((r) => r.outcome === 'ok').length,
    error: reports.filter((r) => r.outcome === 'error').length,
    duplicate: reports.filter((r) => r.outcome === 'duplicate').length,
  };
}

async function loadBatch(tx: Tx, batchId: string, forUpdate = false): Promise<BatchRow | null> {
  const { rows } = await tx.query<BatchRow>(
    `SELECT ${BATCH_COLUMNS} FROM import_batch WHERE batch_id = $1 ${forUpdate ? 'FOR UPDATE' : ''}`,
    [batchId],
  );
  return rows[0] ?? null;
}

/** Batch visible to the caller: RLS hides other centers; a multi-center batch needs all centers. */
function assertBatchScope(user: UserPrincipal, b: BatchRow | null): BatchRow {
  if (!b) throw notFound();
  const scope = user.access.permissions.get('students.import');
  if (!scope) throw notFound();
  if (scope !== 'all' && (b.center_id === null || !scope.has(b.center_id))) throw notFound();
  return b;
}

// ---------------------------------------------------------------------------------------------
// Dry run (FR-092, FR-093)
// ---------------------------------------------------------------------------------------------

export async function dryRunImport(
  tx: Tx,
  deps: StudentDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  body: CreateImportBody,
): Promise<ImportDryRunResponse> {
  const file = decodeUpload(body.file_name, body.content_base64);
  const rows = await readImportFile(file);
  const v = await validateRows(tx, deps, user, rows);
  const c = counts(v.reports);
  const batchCenter = v.centers.size === 1 ? [...v.centers][0]! : null;
  if (batchCenter === null && user.access.permissions.get('students.import') !== 'all') {
    throw unprocessable(
      'A file for several centers needs an all-centers import permission',
      [{ path: 'content_base64', message: 'Several centers', code: 'multi_center_file' }],
      'multi_center_file',
    );
  }
  const { rows: inserted } = await tx.query<BatchRow>(
    `INSERT INTO import_batch (center_id, file_name, file_sha256, format, rows_total, rows_ok, rows_error,
                               rows_duplicate, status, report, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'dry_run', $9, $10)
     RETURNING ${BATCH_COLUMNS}`,
    [
      batchCenter,
      body.file_name,
      file.sha256,
      file.format,
      c.total,
      c.ok,
      c.error,
      c.duplicate,
      JSON.stringify({ rows: v.reports }),
      user.userId,
    ],
  );
  const batch = inserted[0]!;
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'import.dry_run',
    objectType: 'import_batch',
    objectId: batch.batch_id,
    centerId: batchCenter,
    after: {
      file_sha256: file.sha256.toString('hex'),
      format: file.format,
      rows_total: c.total,
      rows_ok: c.ok,
      rows_error: c.error,
      rows_duplicate: c.duplicate,
      center_ids: [...v.centers].sort(),
    },
  });
  return { ...toBatch(batch), preview: v.preview };
}

// ---------------------------------------------------------------------------------------------
// Commit (FR-094)
// ---------------------------------------------------------------------------------------------

export async function commitImport(
  tx: Tx,
  deps: StudentDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  batchId: string,
  body: CommitImportBody,
  version: number | undefined,
): Promise<ImportBatch> {
  const batch = assertBatchScope(user, await loadBatch(tx, batchId, true));
  assertVersion(version, batch.version);
  if (batch.status !== 'dry_run') {
    throw conflict('This batch was already committed or reversed', 'batch_not_dry_run');
  }
  const file = decodeUpload(batch.file_name, body.content_base64);
  if (!file.sha256.equals(batch.file_sha256)) {
    throw unprocessable(
      'The file differs from the dry run; run the dry run again',
      [
        {
          path: 'content_base64',
          message: 'File hash does not match the dry run',
          code: 'file_mismatch',
        },
      ],
      'file_mismatch',
    );
  }
  // Re-validate: the register may have changed since the dry run.
  const rows = await readImportFile(file);
  const v = await validateRows(tx, deps, user, rows);
  const c = counts(v.reports);
  const duplicateRows = new Set(
    v.reports.filter((r) => r.outcome === 'duplicate').map((r) => r.row),
  );
  const confirmed = new Set(body.confirm_rows);

  const toImport: ValidRow[] = [];
  for (const rep of v.reports) {
    const row = v.valid.get(rep.row);
    if (row && (rep.outcome === 'ok' || (rep.outcome === 'duplicate' && confirmed.has(rep.row)))) {
      toImport.push(row);
    } else {
      rep.outcome = 'rejected';
    }
  }

  // Bulk insert with application-generated IDs (UUIDv7, IMP-004).
  const students = toImport.map((r) => ({ ...r, studentId: uuidv7() }));
  const todayByCenter = new Map<string, string>();
  for (const centerId of v.centers) {
    const tz = await tx.query<{ time_zone: string }>(
      'SELECT time_zone FROM center WHERE center_id = $1',
      [centerId],
    );
    todayByCenter.set(centerId, localDate(new Date(), tz.rows[0]?.time_zone ?? DEFAULT_TIME_ZONE));
  }
  if (students.length > 0) {
    await tx.query(
      `INSERT INTO student (student_id, display_name, display_name_alt, short_display_name, student_number,
                            status, consent_reference, inactive_reason, source, import_batch_id, created_by)
       SELECT sid, dn, dna, sdn, num, st, cr, CASE WHEN st = 'inactive' THEN $10::text END,
              'import', $8::uuid, $9::uuid
         FROM unnest($1::uuid[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[])
           AS t(sid, dn, dna, sdn, num, st, cr)`,
      [
        students.map((s) => s.studentId),
        students.map((s) => s.displayName),
        students.map((s) => s.displayNameAlt),
        students.map((s) => s.shortName),
        students.map((s) => s.studentNumber),
        students.map((s) => s.status),
        students.map((s) => s.consentReference),
        batchId,
        user.userId,
        IMPORTED_INACTIVE_REASON,
      ],
    );
    // Home-center assignment from the earliest past program start (or today).
    const assignFrom = students.map((s) => {
      const today = todayByCenter.get(s.centerId)!;
      return s.programs.reduce((min, p) => (p.start < min ? p.start : min), today);
    });
    await tx.query(
      `INSERT INTO student_center_assignment (student_id, center_id, valid_from, reason, created_by)
       SELECT sid, cid, vf, 'imported', $4::uuid FROM unnest($1::uuid[], $2::uuid[], $3::date[]) AS t(sid, cid, vf)`,
      [students.map((s) => s.studentId), students.map((s) => s.centerId), assignFrom, user.userId],
    );
    const enr = students.flatMap((s) =>
      s.programs.map((p) => ({
        studentId: s.studentId,
        programId: p.programId,
        centerId: s.centerId,
        start: p.start,
        // A withdrawn student's programs are recorded as ended on the import date (FR-059).
        ended: s.status === 'withdrawn',
        end: s.status === 'withdrawn' ? maxDate(p.start, todayByCenter.get(s.centerId)!) : null,
      })),
    );
    if (enr.length > 0) {
      await tx.query(
        `INSERT INTO program_enrollment (student_id, program_id, center_id, start_date, end_date, status, created_by)
         SELECT sid, pid, cid, sd, ed, CASE WHEN ed IS NULL THEN 'active' ELSE 'ended' END, $6::uuid
           FROM unnest($1::uuid[], $2::uuid[], $3::uuid[], $4::date[], $5::date[]) AS t(sid, pid, cid, sd, ed)`,
        [
          enr.map((e) => e.studentId),
          enr.map((e) => e.programId),
          enr.map((e) => e.centerId),
          enr.map((e) => e.start),
          enr.map((e) => e.end),
          user.userId,
        ],
      );
    }
    const withCode = students.filter((s) => s.code !== null);
    if (withCode.length > 0) {
      const creds = withCode.map((s) => ({
        s,
        id: uuidv7(),
        stored: protectValue(deps.config, s.code!),
      }));
      await insertOrConflict(
        tx,
        `INSERT INTO scan_credential (credential_id, value_hash, value_enc, value_masked, kind, status,
                                      status_reason, created_by)
         SELECT cid, vh, ve, vm, 'worksheet_code', st, sr, $7::uuid
           FROM unnest($1::uuid[], $2::bytea[], $3::bytea[], $4::text[], $5::text[], $6::text[])
             AS t(cid, vh, ve, vm, st, sr)`,
        [
          creds.map((c) => c.id),
          creds.map((c) => c.stored.hash),
          creds.map((c) => c.stored.enc),
          creds.map((c) => c.stored.masked),
          creds.map((c) => (c.s.status === 'withdrawn' ? 'suspended' : 'active')),
          creds.map((c) => (c.s.status === 'withdrawn' ? 'student_withdrawn' : null)),
          user.userId,
        ],
      );
      await tx.query(
        `INSERT INTO credential_assignment (credential_id, student_id, center_id, reason, assigned_by)
         SELECT cid, sid, ctr, 'issued', $4::uuid FROM unnest($1::uuid[], $2::uuid[], $3::uuid[]) AS t(cid, sid, ctr)`,
        [
          creds.map((c) => c.id),
          creds.map((c) => c.s.studentId),
          creds.map((c) => c.s.centerId),
          user.userId,
        ],
      );
    }
  }
  const idByRow = new Map(students.map((s) => [s.row, s.studentId]));
  for (const rep of v.reports) {
    const id = idByRow.get(rep.row);
    if (id) {
      rep.outcome = 'imported';
      rep.student_id = id;
    }
  }
  const imported = students.length;
  const rejected = v.reports.length - imported;
  const { rows: updated } = await tx.query<BatchRow>(
    `UPDATE import_batch SET status = 'committed', committed_by = $2, committed_at = now(), rows_total = $3,
            rows_ok = $4, rows_error = $5, rows_duplicate = $6, report = $7
      WHERE batch_id = $1 RETURNING ${BATCH_COLUMNS}`,
    [
      batchId,
      user.userId,
      c.total,
      c.ok,
      c.error,
      c.duplicate,
      JSON.stringify({ rows: v.reports }),
    ],
  );
  await bumpRosterVersion(
    tx,
    new Set(students.filter((s) => s.code !== null).map((s) => s.centerId)),
  );
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'import.committed',
    objectType: 'import_batch',
    objectId: batchId,
    centerId: batch.center_id,
    before: { status: 'dry_run' },
    after: {
      status: 'committed',
      file_sha256: batch.file_sha256.toString('hex'),
      rows_total: v.reports.length,
      imported,
      rejected,
      confirmed_duplicates: students.filter((s) => duplicateRows.has(s.row)).length,
      credentials_created: students.filter((s) => s.code !== null).length,
    },
  });
  return toBatch(updated[0]!);
}

/** A concurrent link of the same code (or a test card in another center) aborts the commit with 409. */
async function insertOrConflict(tx: Tx, sql: string, params: unknown[]): Promise<void> {
  try {
    await tx.query(sql, params);
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      throw conflict(
        'A code in the file was linked meanwhile; run the dry run again',
        'credential_value_in_use',
      );
    }
    throw err;
  }
}

function maxDate(a: string, b: string): string {
  return a > b ? a : b;
}

// ---------------------------------------------------------------------------------------------
// Reversal (FR-095, DATA-015)
// ---------------------------------------------------------------------------------------------

/** Students of the batch that may be deleted: no attendance evidence, not merged, not referenced. */
async function removableStudents(
  tx: Tx,
  batchId: string,
): Promise<{ removable: string[]; kept: string[] }> {
  const { rows } = await tx.query<{ student_id: string; removable: boolean }>(
    `SELECT s.student_id,
            (s.status <> 'merged'
             AND NOT EXISTS (SELECT 1 FROM student m WHERE m.merged_into = s.student_id)
             AND NOT EXISTS (SELECT 1 FROM raw_scan_event e WHERE e.student_id = s.student_id)
             AND NOT EXISTS (SELECT 1 FROM raw_scan_event e
                               JOIN credential_assignment ca ON ca.credential_id = e.credential_id
                              WHERE ca.student_id = s.student_id)
             AND NOT EXISTS (SELECT 1 FROM attendance_event e WHERE e.student_id = s.student_id)
             AND NOT EXISTS (SELECT 1 FROM attendance_session e WHERE e.student_id = s.student_id)
             AND NOT EXISTS (SELECT 1 FROM correction e WHERE e.student_id = s.student_id)
             AND NOT EXISTS (SELECT 1 FROM monthly_summary e WHERE e.student_id = s.student_id)
             AND NOT EXISTS (SELECT 1 FROM external_identifier e WHERE e.student_id = s.student_id)
             AND NOT EXISTS (SELECT 1 FROM credential_assignment ca
                              WHERE ca.student_id <> s.student_id
                                AND ca.credential_id IN (SELECT credential_id FROM credential_assignment
                                                          WHERE student_id = s.student_id))
            ) AS removable
       FROM student s WHERE s.import_batch_id = $1 ORDER BY s.student_id FOR UPDATE OF s`,
    [batchId],
  );
  return {
    removable: rows.filter((r) => r.removable).map((r) => r.student_id),
    kept: rows.filter((r) => !r.removable).map((r) => r.student_id),
  };
}

async function deleteStudents(tx: Tx, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await tx.query(
    `WITH creds AS (
       DELETE FROM credential_assignment WHERE student_id = ANY($1::uuid[]) RETURNING credential_id
     )
     DELETE FROM scan_credential WHERE credential_id IN (SELECT credential_id FROM creds)`,
    [ids],
  );
  await tx.query('DELETE FROM program_enrollment WHERE student_id = ANY($1::uuid[])', [ids]);
  await tx.query('DELETE FROM student_center_assignment WHERE student_id = ANY($1::uuid[])', [ids]);
  await tx.query('DELETE FROM student WHERE student_id = ANY($1::uuid[])', [ids]);
}

export async function reverseImport(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  batchId: string,
  body: ReverseImportBody,
  version: number | undefined,
): Promise<ImportBatch> {
  const batch = assertBatchScope(user, await loadBatch(tx, batchId, true));
  assertVersion(version, batch.version);
  if (batch.status !== 'committed') {
    throw conflict('Only a committed batch can be reversed', 'batch_not_committed');
  }
  const { removable, kept } = await removableStudents(tx, batchId);
  // Roster centers before anything is deleted.
  const rosterCenters = await tx.query<{ center_id: string }>(
    `SELECT DISTINCT ca.center_id FROM credential_assignment ca
       JOIN student s ON s.student_id = ca.student_id
      WHERE s.import_batch_id = $1 AND ca.valid_to IS NULL`,
    [batchId],
  );

  // Delete in one step; if another (unknown) table references a student, fall back to one at a time.
  const removed: string[] = [];
  const stillKept = [...kept];
  await tx.query('SAVEPOINT import_reverse_bulk');
  try {
    await deleteStudents(tx, removable);
    await tx.query('RELEASE SAVEPOINT import_reverse_bulk');
    removed.push(...removable);
  } catch (err) {
    if ((err as { code?: string }).code !== '23503') throw err;
    await tx.query('ROLLBACK TO SAVEPOINT import_reverse_bulk');
    for (const id of removable) {
      await tx.query('SAVEPOINT import_reverse_one');
      try {
        await deleteStudents(tx, [id]);
        await tx.query('RELEASE SAVEPOINT import_reverse_one');
        removed.push(id);
      } catch (e) {
        if ((e as { code?: string }).code !== '23503') throw e;
        await tx.query('ROLLBACK TO SAVEPOINT import_reverse_one');
        stillKept.push(id);
      }
    }
  }
  // Students with history are deactivated, never deleted (DOC-046 §10).
  let deactivated = 0;
  if (stillKept.length > 0) {
    const r = await tx.query(
      `UPDATE student SET status = 'inactive', inactive_reason = 'Import reversed'
        WHERE student_id = ANY($1::uuid[]) AND status = 'active'`,
      [stillKept],
    );
    deactivated = r.rowCount ?? 0;
  }

  const removedSet = new Set(removed);
  const keptSet = new Set(stillKept);
  const rows = (batch.report?.rows ?? []).map((rep) => {
    if (rep.student_id && removedSet.has(rep.student_id))
      return { ...rep, outcome: 'removed' as const };
    if (rep.student_id && keptSet.has(rep.student_id)) return { ...rep, outcome: 'kept' as const };
    return rep;
  });
  const { rows: updated } = await tx.query<BatchRow>(
    `UPDATE import_batch SET status = 'reversed', reversed_by = $2, reversed_at = now(), report = $3
      WHERE batch_id = $1 RETURNING ${BATCH_COLUMNS}`,
    [batchId, user.userId, JSON.stringify({ rows })],
  );
  await bumpRosterVersion(
    tx,
    rosterCenters.rows.map((r) => r.center_id),
  );
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'import.reversed',
    objectType: 'import_batch',
    objectId: batchId,
    centerId: batch.center_id,
    before: { status: 'committed' },
    after: {
      status: 'reversed',
      removed_students: removed.length,
      kept_students: stillKept.length,
      deactivated_students: deactivated,
      kept_student_ids: stillKept.slice(0, 200),
    },
    reason: body.reason,
  });
  return toBatch(updated[0]!);
}

// ---------------------------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------------------------

export async function listImports(
  tx: Tx,
  user: UserPrincipal,
  q: {
    limit: number;
    cursor?: string | undefined;
    status?: ImportBatchSummary['status'] | undefined;
  },
): Promise<{ items: ImportBatchSummary[]; next_cursor: string | null }> {
  const scope = user.access.permissions.get('students.import');
  const cursor = cursorWithUuid(q.cursor);
  const params: unknown[] = [scope === 'all' ? null : [...(scope ?? [])], q.status ?? null];
  let where = `($1::uuid[] IS NULL OR center_id = ANY($1::uuid[])) AND ($2::text IS NULL OR status = $2)`;
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    where += ` AND (created_at, batch_id) < ($3::timestamptz, $4::uuid)`;
  }
  params.push(q.limit + 1);
  // The cursor keeps the full microsecond timestamp (a JS Date would cut it to milliseconds and
  // skip batches created within the same millisecond as the last row of a page).
  const { rows } = await tx.query<BatchRow & { created_key: string }>(
    `SELECT ${BATCH_COLUMNS},
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_key
       FROM import_batch WHERE ${where}
      ORDER BY created_at DESC, batch_id DESC LIMIT $${params.length}`,
    params,
  );
  const result = page(rows, q.limit, (r) => ({ k: r.created_key, id: r.batch_id }));
  return { items: result.items.map(toSummary), next_cursor: result.next_cursor };
}

export async function getImport(
  tx: Tx,
  user: UserPrincipal,
  batchId: string,
): Promise<ImportBatch> {
  return toBatch(assertBatchScope(user, await loadBatch(tx, batchId)));
}
