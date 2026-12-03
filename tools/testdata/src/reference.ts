import { createHash, randomBytes } from 'node:crypto';
import {
  credentialValueHash,
  encryptString,
  maskValue,
  randomToken,
  sha256,
} from '../../../apps/api/src/core/crypto/index.ts';
import { hashPassword } from '../../../apps/api/src/modules/access/password-hash.ts';
import { generateTotpSecret } from '../../../apps/api/src/modules/access/totp.ts';
import type { Role } from '../../../packages/contracts/src/index.ts';
import { SYNTHETIC_MARKERS, centerName, staffDisplayName, syntheticName } from './names.ts';
import type { Rng } from './rng.ts';
import type { Scenario } from './scenarios.ts';
import { bulkInsert, type Queryable } from './sql.ts';

/**
 * Reference data of a synthetic run (DOC-035 D-1/D-6): centers, staff accounts for every role,
 * students with center assignments and enrollments, scan credentials (with their history of
 * replaced codes) and enrolled stations. Rows are written with the owner connection exactly as the
 * API's own modules store them (peppered HMAC value hash, AES-256-GCM value, masked value, Argon2id
 * password, encrypted TOTP secret, SHA-256 device credential), so the real API accepts them.
 */

export const TIME_ZONE = 'Asia/Dhaka';
export const CREDENTIAL_AAD = 'scan_credential.value';
export const TEST_CARD_AAD = 'center_test_card.value';
const DAY_MS = 86_400_000;

export interface GenSecrets {
  credentialPepper: Buffer;
  dataEncryptionKey: Buffer;
}

export interface CredentialPeriod {
  credentialId: string;
  value: string;
  valueHash: Buffer;
  masked: string;
  validFrom: Date;
  validTo: Date | null;
  status: 'active' | 'retired' | 'revoked';
}

export interface GenStudent {
  studentId: string;
  centerId: string;
  studentNumber: string;
  status: 'active' | 'inactive' | 'withdrawn';
  /** Last attendance day the student could scan (status change date), null while active. */
  scannableUntil: Date | null;
  enrollmentIds: string[];
  credentials: CredentialPeriod[];
}

export interface GenDevice {
  deviceId: string;
  label: string;
  /** Bearer credential shown once at enrolment (IMP-007); kept only in the run's secrets file. */
  token: string;
}

export interface GenStaff {
  userId: string;
  login: string;
  role: Role;
  centerId: string | null;
  status: 'active' | 'deactivated';
  totpSecret: string;
}

export interface GenCenter {
  index: number;
  centerId: string;
  code: string;
  name: string;
  batchId: string;
  devices: GenDevice[];
  students: GenStudent[];
  testCardValue: string;
}

export interface ReferenceData {
  tag: string;
  password: string;
  actorUserId: string;
  staff: GenStaff[];
  centers: GenCenter[];
  /** First attendance day of the generated history (local date). */
  historyStart: string;
  counts: Record<string, number>;
}

export interface ReferenceOptions {
  db: Queryable;
  secrets: GenSecrets;
  scenario: Scenario;
  rng: Rng;
  tag: string;
  /** Last day of history is the day before this date (YYYY-MM-DD, local). */
  asOf: string;
  /** Password for every synthetic staff account; random when omitted. */
  password?: string;
  log?: (msg: string) => void;
}

/** Local date arithmetic on YYYY-MM-DD strings. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function addMonths(date: string, months: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

/** Local wall-clock time on a date in Asia/Dhaka (fixed UTC+6, no DST) as an instant. */
export function dhakaInstant(date: string, secondsOfDay: number): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) - 6 * 3_600_000 + secondsOfDay * 1000);
}

/** A random password that satisfies the policy (15+ characters, mixed, not a dictionary word). */
export function randomPassword(): string {
  return `Syn-${randomBytes(15).toString('base64url')}-9`;
}

/** Run tag from the seed (4 characters, A-Z0-9) so that codes of different seeds never collide. */
export function tagFromSeed(seed: string): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
  const h = createHash('sha256').update(`bkl-testdata:${seed}`).digest();
  let tag = '';
  for (let i = 0; i < 4; i++) tag += alphabet[h[i]! % alphabet.length];
  return tag;
}

export function credentialValue(tag: string, n: number): string {
  return `${SYNTHETIC_MARKERS.credentialPrefix}${tag}-${String(n).padStart(6, '0')}`;
}

const GLOBAL_ROLES: readonly Role[] = ['hq_admin', 'hq_viewer', 'auditor', 'technical_admin'];
const CENTER_ROLES: readonly Role[] = ['center_lead', 'center_staff'];

export async function generateReference(opts: ReferenceOptions): Promise<ReferenceData> {
  const { db, secrets, scenario: sc, rng, tag } = opts;
  const log = opts.log ?? (() => undefined);
  const historyStart =
    sc.historyMonths > 0 ? addMonths(opts.asOf, -sc.historyMonths) : addDays(opts.asOf, -1);
  // Records exist 30 days before the first attendance day (enrolment happened before scanning).
  const recordsFrom = addDays(historyStart, -30);
  const recordsFromTs = dhakaInstant(recordsFrom, 9 * 3600);
  const idRng = rng.fork('ids');
  const id = (t: Date) => idRng.uuidV7(t.getTime());

  const existing = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM center WHERE center_code LIKE $1`,
    [`${SYNTHETIC_MARKERS.centerCodePrefix}${tag}%`],
  );
  if ((existing.rows[0]?.n ?? 0) > 0) {
    throw new Error(
      `run tag ${tag} already exists in the target database; use another --seed or --tag`,
    );
  }

  const programs = await db.query<{ program_id: string; program_code: string }>(
    `SELECT program_id, program_code FROM program WHERE program_code IN ('MATH', 'ENGLISH')`,
  );
  const programId = (code: string) => {
    const p = programs.rows.find((r) => r.program_code === code);
    if (!p) throw new Error(`program ${code} missing (seed migration 0006 not applied?)`);
    return p.program_id;
  };

  // --- staff --------------------------------------------------------------------------------------
  const password = opts.password ?? randomPassword();
  const passwordHash = await hashPassword(password);
  const staff: GenStaff[] = [];
  const staffRng = rng.fork('staff');
  const lower = tag.toLowerCase();
  for (const role of GLOBAL_ROLES) {
    staff.push({
      userId: id(recordsFromTs),
      login: `${SYNTHETIC_MARKERS.loginPrefix}${lower}-${role.replace(/_/g, '-')}`,
      role,
      centerId: null,
      status: 'active',
      totpSecret: generateTotpSecret(),
    });
  }
  const actor = staff[0]!; // hq_admin: creator of every synthetic record

  // --- centers ------------------------------------------------------------------------------------
  const centers: GenCenter[] = [];
  for (let i = 0; i < sc.centers; i++) {
    const nn = String(i + 1).padStart(2, '0');
    centers.push({
      index: i,
      centerId: id(recordsFromTs),
      code: `${SYNTHETIC_MARKERS.centerCodePrefix}${tag}${nn}`,
      name: centerName(i),
      batchId: id(recordsFromTs),
      devices: [],
      students: [],
      testCardValue: `TEST-CARD-${tag}-${nn}`,
    });
  }
  for (const c of centers) {
    const nn = String(c.index + 1).padStart(2, '0');
    for (const role of CENTER_ROLES) {
      staff.push({
        userId: id(recordsFromTs),
        login: `${SYNTHETIC_MARKERS.loginPrefix}${lower}-c${nn}-${role.replace('center_', '')}`,
        role,
        centerId: c.centerId,
        status: 'active',
        totpSecret: generateTotpSecret(),
      });
    }
  }
  // DOC-035 staff-c01-x: a deactivated center staff account at the first center.
  staff.push({
    userId: id(recordsFromTs),
    login: `${SYNTHETIC_MARKERS.loginPrefix}${lower}-c01-staff-x`,
    role: 'center_staff',
    centerId: centers[0]!.centerId,
    status: 'deactivated',
    totpSecret: generateTotpSecret(),
  });

  await bulkInsert(
    db,
    'staff_user',
    [
      { name: 'user_id', type: 'uuid' },
      { name: 'login', type: 'text' },
      { name: 'display_name', type: 'text' },
      { name: 'locale', type: 'text' },
      { name: 'password_hash', type: 'text' },
      { name: 'must_change_password', type: 'boolean' },
      { name: 'status', type: 'text' },
      { name: 'deactivated_at', type: 'timestamptz' },
      { name: 'mfa_secret_enc', type: 'bytea' },
      { name: 'mfa_enrolled_at', type: 'timestamptz' },
    ],
    staff.map((s, i) => [
      s.userId,
      s.login,
      staffDisplayName(staffRng, s.role),
      i % 2 === 0 ? 'bn' : 'en',
      passwordHash,
      false,
      s.status,
      s.status === 'deactivated' ? recordsFromTs : null,
      encryptString(secrets.dataEncryptionKey, s.totpSecret, `staff_user.mfa_secret:${s.userId}`),
      recordsFromTs,
    ]),
  );

  await bulkInsert(
    db,
    'center',
    [
      { name: 'center_id', type: 'uuid' },
      { name: 'center_code', type: 'text' },
      { name: 'name', type: 'text' },
      { name: 'time_zone', type: 'text' },
      { name: 'status', type: 'text' },
    ],
    centers.map((c) => [c.centerId, c.code, c.name, TIME_ZONE, 'active']),
  );

  await bulkInsert(
    db,
    'role_assignment',
    [
      { name: 'user_id', type: 'uuid' },
      { name: 'role', type: 'text' },
      { name: 'center_id', type: 'uuid' },
    ],
    staff.map((s) => [s.userId, s.role, s.centerId]),
  );

  // One committed import batch per center: provenance of every synthetic student (FR-094 reversal).
  await bulkInsert(
    db,
    'import_batch',
    [
      { name: 'batch_id', type: 'uuid' },
      { name: 'center_id', type: 'uuid' },
      { name: 'file_name', type: 'text' },
      { name: 'file_sha256', type: 'bytea' },
      { name: 'rows_total', type: 'integer' },
      { name: 'rows_ok', type: 'integer' },
      { name: 'status', type: 'text' },
      { name: 'created_by', type: 'uuid' },
      { name: 'created_at', type: 'timestamptz' },
      { name: 'committed_by', type: 'uuid' },
      { name: 'committed_at', type: 'timestamptz' },
    ],
    centers.map((c) => [
      c.batchId,
      c.centerId,
      `${SYNTHETIC_MARKERS.batchFilePrefix}${sc.name}-${tag}-c${String(c.index + 1).padStart(2, '0')}.generated`,
      sha256(`${tag}:${c.code}:${sc.name}`),
      sc.studentsPerCenter,
      sc.studentsPerCenter,
      'committed',
      actor.userId,
      recordsFromTs,
      actor.userId,
      recordsFromTs,
    ]),
  );
  log(`centers ${centers.length}, staff ${staff.length}`);

  // --- students, assignments, enrollments ----------------------------------------------------------
  const studentRows: unknown[][] = [];
  const assignmentRows: unknown[][] = [];
  const enrollmentRows: unknown[][] = [];
  const nameRng = rng.fork('names');
  const statusRng = rng.fork('status');
  const historyEnd = addDays(opts.asOf, -1);
  const historyDays = Math.max(
    1,
    Math.round((Date.parse(historyEnd) - Date.parse(historyStart)) / DAY_MS) + 1,
  );
  for (const c of centers) {
    for (let n = 0; n < sc.studentsPerCenter; n++) {
      const studentId = id(recordsFromTs);
      const name = syntheticName(nameRng);
      const roll = statusRng.next();
      // D-4: every center of ten or more students has at least one inactive record (BR-ATT-003).
      const forcedInactive = n === 1 && sc.studentsPerCenter >= 10 && sc.inactiveRate > 0;
      const status: GenStudent['status'] = forcedInactive
        ? 'inactive'
        : roll < sc.withdrawnRate
          ? 'withdrawn'
          : roll < sc.withdrawnRate + sc.inactiveRate
            ? 'inactive'
            : 'active';
      const scannableUntil =
        status === 'active'
          ? null
          : new Date(
              Date.parse(`${historyStart}T00:00:00Z`) +
                statusRng.int(0, Math.max(0, historyDays - 1)) * DAY_MS,
            );
      const studentNumber = `${SYNTHETIC_MARKERS.studentNumberPrefix}${tag}-${String(c.index + 1).padStart(2, '0')}-${String(n + 1).padStart(4, '0')}`;
      const consent = statusRng.chance(0.95) ? `SYN-CONSENT-${tag}-${c.index + 1}-${n + 1}` : null;
      studentRows.push([
        studentId,
        name.displayName,
        name.displayNameAlt,
        name.shortDisplayName,
        studentNumber,
        status,
        status === 'inactive'
          ? 'synthetic: paused'
          : status === 'withdrawn'
            ? 'synthetic: left'
            : null,
        consent,
        'import',
        c.batchId,
        actor.userId,
        recordsFromTs,
      ]);
      assignmentRows.push([id(recordsFromTs), studentId, c.centerId, recordsFrom, actor.userId]);
      const enrollmentIds: string[] = [];
      const ended = status === 'withdrawn' && scannableUntil !== null;
      const endDate = ended ? scannableUntil.toISOString().slice(0, 10) : null;
      const mathId = id(recordsFromTs);
      enrollmentIds.push(mathId);
      enrollmentRows.push([
        mathId,
        studentId,
        programId('MATH'),
        c.centerId,
        recordsFrom,
        endDate,
        ended ? 'ended' : 'active',
        actor.userId,
      ]);
      if (statusRng.chance(0.4)) {
        const engId = id(recordsFromTs);
        enrollmentIds.push(engId);
        enrollmentRows.push([
          engId,
          studentId,
          programId('ENGLISH'),
          c.centerId,
          recordsFrom,
          endDate,
          ended ? 'ended' : 'active',
          actor.userId,
        ]);
      }
      c.students.push({
        studentId,
        centerId: c.centerId,
        studentNumber,
        status,
        scannableUntil,
        enrollmentIds: enrollmentIds.sort(),
        credentials: [],
      });
    }
  }
  await bulkInsert(
    db,
    'student',
    [
      { name: 'student_id', type: 'uuid' },
      { name: 'display_name', type: 'text' },
      { name: 'display_name_alt', type: 'text' },
      { name: 'short_display_name', type: 'text' },
      { name: 'student_number', type: 'text' },
      { name: 'status', type: 'text' },
      { name: 'inactive_reason', type: 'text' },
      { name: 'consent_reference', type: 'text' },
      { name: 'source', type: 'text' },
      { name: 'import_batch_id', type: 'uuid' },
      { name: 'created_by', type: 'uuid' },
      { name: 'created_at', type: 'timestamptz' },
    ],
    studentRows,
  );
  await bulkInsert(
    db,
    'student_center_assignment',
    [
      { name: 'assignment_id', type: 'uuid' },
      { name: 'student_id', type: 'uuid' },
      { name: 'center_id', type: 'uuid' },
      { name: 'valid_from', type: 'date' },
      { name: 'created_by', type: 'uuid' },
    ],
    assignmentRows,
  );
  await bulkInsert(
    db,
    'program_enrollment',
    [
      { name: 'enrollment_id', type: 'uuid' },
      { name: 'student_id', type: 'uuid' },
      { name: 'program_id', type: 'uuid' },
      { name: 'center_id', type: 'uuid' },
      { name: 'start_date', type: 'date' },
      { name: 'end_date', type: 'date' },
      { name: 'status', type: 'text' },
      { name: 'created_by', type: 'uuid' },
    ],
    enrollmentRows,
  );
  log(`students ${studentRows.length}, enrollments ${enrollmentRows.length}`);

  // --- credentials ---------------------------------------------------------------------------------
  const allStudents = centers.flatMap((c) => c.students);
  // D-4: the first student of each center also holds one revoked earlier code (BR-ATT-002 tests).
  const firstOfCenter = new Set(centers.map((c) => c.students[0]?.studentId));
  const forcedExtra = sc.studentsPerCenter >= 10 ? centers.length : 0;
  const totalCredentials = Math.max(
    sc.credentialsTotal ?? allStudents.length + forcedExtra,
    allStudents.length + forcedExtra,
  );
  const extraPerStudent = allStudents.map((s) =>
    forcedExtra > 0 && firstOfCenter.has(s.studentId) ? 1 : 0,
  );
  const credRng = rng.fork('credentials');
  for (let k = allStudents.length + forcedExtra; k < totalCredentials; k++) {
    extraPerStudent[credRng.int(0, allStudents.length - 1)]! += 1;
  }
  const credentialRows: unknown[][] = [];
  const credAssignRows: unknown[][] = [];
  const nowTs = dhakaInstant(opts.asOf, 8 * 3600);
  const spanMs = nowTs.getTime() - recordsFromTs.getTime();
  let serial = 0;
  for (let si = 0; si < allStudents.length; si++) {
    const s = allStudents[si]!;
    const extra = extraPerStudent[si]!;
    // Earlier codes split the time since enrolment into equal periods; the current code is the last.
    const step = spanMs / (extra + 1);
    for (let k = 0; k <= extra; k++) {
      const validFrom = new Date(recordsFromTs.getTime() + Math.floor(k * step));
      const current = k === extra;
      const validTo = current
        ? null
        : new Date(recordsFromTs.getTime() + Math.floor((k + 1) * step));
      const value = credentialValue(tag, ++serial);
      const status: CredentialPeriod['status'] = current
        ? 'active'
        : (k === 0 && forcedExtra > 0 && firstOfCenter.has(s.studentId)) || credRng.chance(0.3)
          ? 'revoked'
          : 'retired';
      const credentialId = id(validFrom);
      const valueHash = credentialValueHash(secrets.credentialPepper, value);
      const masked = maskValue(value);
      s.credentials.push({ credentialId, value, valueHash, masked, validFrom, validTo, status });
      credentialRows.push([
        credentialId,
        valueHash,
        encryptString(secrets.dataEncryptionKey, value, CREDENTIAL_AAD),
        masked,
        credRng.chance(0.9) ? 'worksheet_code' : 'student_card',
        status,
        validTo ?? validFrom,
        status === 'revoked' ? 'synthetic: reported lost' : null,
        actor.userId,
        validFrom,
      ]);
      credAssignRows.push([
        id(validFrom),
        credentialId,
        s.studentId,
        s.centerId,
        validFrom,
        validTo,
        k === 0 ? 'issued' : status === 'revoked' ? 'lost' : 'replaced',
        actor.userId,
        validTo ? actor.userId : null,
      ]);
    }
    // A suspended code is never scannable: suspend the codes of withdrawn students (FR-060 rule).
    if (s.status === 'withdrawn') {
      const cur = s.credentials[s.credentials.length - 1]!;
      cur.status = 'revoked';
      const row = credentialRows[credentialRows.length - 1]!;
      row[5] = 'revoked';
      row[7] = 'synthetic: student withdrawn';
    }
  }
  await bulkInsert(
    db,
    'scan_credential',
    [
      { name: 'credential_id', type: 'uuid' },
      { name: 'value_hash', type: 'bytea' },
      { name: 'value_enc', type: 'bytea' },
      { name: 'value_masked', type: 'text' },
      { name: 'kind', type: 'text' },
      { name: 'status', type: 'text' },
      { name: 'status_changed_at', type: 'timestamptz' },
      { name: 'status_reason', type: 'text' },
      { name: 'created_by', type: 'uuid' },
      { name: 'created_at', type: 'timestamptz' },
    ],
    credentialRows,
    2000,
  );
  await bulkInsert(
    db,
    'credential_assignment',
    [
      { name: 'assignment_id', type: 'uuid' },
      { name: 'credential_id', type: 'uuid' },
      { name: 'student_id', type: 'uuid' },
      { name: 'center_id', type: 'uuid' },
      { name: 'valid_from', type: 'timestamptz' },
      { name: 'valid_to', type: 'timestamptz' },
      { name: 'reason', type: 'text' },
      { name: 'assigned_by', type: 'uuid' },
      { name: 'ended_by', type: 'uuid' },
    ],
    credAssignRows,
    2000,
  );
  log(`credentials ${credentialRows.length}`);

  // --- stations (H-3) and test cards (FR-010) ------------------------------------------------------
  const deviceRows: unknown[][] = [];
  const devRng = rng.fork('devices');
  for (const c of centers) {
    const n = devRng.int(sc.devicesPerCenter[0], sc.devicesPerCenter[1]);
    for (let k = 0; k < n; k++) {
      const token = randomToken(32);
      const d: GenDevice = { deviceId: id(recordsFromTs), label: `Front desk ${k + 1}`, token };
      c.devices.push(d);
      deviceRows.push([
        d.deviceId,
        c.centerId,
        d.label,
        sha256(token),
        'active',
        recordsFromTs,
        actor.userId,
      ]);
    }
  }
  await bulkInsert(
    db,
    'device',
    [
      { name: 'device_id', type: 'uuid' },
      { name: 'center_id', type: 'uuid' },
      { name: 'label', type: 'text' },
      { name: 'credential_hash', type: 'bytea' },
      { name: 'status', type: 'text' },
      { name: 'registered_at', type: 'timestamptz' },
      { name: 'enrolled_by', type: 'uuid' },
    ],
    deviceRows,
  );
  await bulkInsert(
    db,
    'center_test_card',
    [
      { name: 'center_id', type: 'uuid' },
      { name: 'value_hash', type: 'bytea' },
      { name: 'value_enc', type: 'bytea' },
      { name: 'value_masked', type: 'text' },
      { name: 'created_by', type: 'uuid' },
    ],
    centers.map((c) => [
      c.centerId,
      credentialValueHash(secrets.credentialPepper, c.testCardValue),
      encryptString(secrets.dataEncryptionKey, c.testCardValue, TEST_CARD_AAD),
      maskValue(c.testCardValue),
      actor.userId,
    ]),
  );
  // Stations re-fetch their roster when its version moves (INTEGRATION_CONTRACTS §10).
  await db.query(
    `UPDATE roster_version SET version = version + 1, updated_at = now() WHERE center_id = ANY($1::uuid[])`,
    [centers.map((c) => c.centerId)],
  );
  log(`devices ${deviceRows.length}`);

  return {
    tag,
    password,
    actorUserId: actor.userId,
    staff,
    centers,
    historyStart,
    counts: {
      centers: centers.length,
      staff: staff.length,
      students: allStudents.length,
      enrollments: enrollmentRows.length,
      credentials: credentialRows.length,
      devices: deviceRows.length,
    },
  };
}
