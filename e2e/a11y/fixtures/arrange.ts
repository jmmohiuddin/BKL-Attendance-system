import type { APIRequestContext } from '@playwright/test';
import { postScans, uuidV7, type ScanEnvelope } from '../../../tools/testdata/src/api-load.ts';
import { a11yCenter, signInApi, type ApiSession } from './session.ts';
import { a11yApiUrl } from './stack.ts';

/**
 * Records the inner panels of the record-keeping screens need (A11Y-06, NFR-080): the seeded D-1
 * scenario holds reference data only, so this arranges - through the REAL API, synthetic data only -
 * a closed visit, an open visit, an unresolved visit of yesterday, a rejected scan, a correction
 * waiting for approval, a paper incident and a privacy request. Idempotent: a second call (the
 * other language, a retried test) finds the records and creates nothing new.
 */

export interface Arranged {
  centerId: string;
  /** Today's open visit (Add check-out panel). */
  openSessionId: string;
  /** Today's closed visit with a pending time change (approvals). */
  closedSessionId: string;
  incidentId: string;
  privacyRequestId: string;
}

const PAPER_REF = 'A11Y-PAPER-1';
const PRIVACY_REF = 'A11Y-PRV-1';

const dhakaDate = (at: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(at);

function expectStatus(what: string, r: { status: number; body: unknown }, ...ok: number[]) {
  if (!ok.includes(r.status)) {
    throw new Error(`${what}: HTTP ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
  }
}

interface SessionRow {
  session_id: string;
  student_id: string;
  state: string;
  version: number;
  departure: { time: string } | null;
}

async function sessionsOf(api: ApiSession, centerId: string, date: string): Promise<SessionRow[]> {
  const r = await api.get(`/api/v1/centers/${centerId}/sessions?date=${date}&limit=200`);
  expectStatus('sessions', r, 200);
  return (r.body as { items: SessionRow[] }).items;
}

/** Each role signs in on its own request context (the session cookie is per context). */
export async function arrangePanels(contexts: {
  newContext(): Promise<APIRequestContext>;
}): Promise<Arranged> {
  const opened: APIRequestContext[] = [];
  const session = async (role: 'center_lead' | 'center_staff' | 'hq_admin') => {
    const ctx = await contexts.newContext();
    opened.push(ctx);
    return signInApi(ctx, role);
  };
  try {
    return await arrange(session);
  } finally {
    await Promise.all(opened.map((c) => c.dispose()));
  }
}

async function arrange(
  session: (role: 'center_lead' | 'center_staff' | 'hq_admin') => Promise<ApiSession>,
): Promise<Arranged> {
  // The record-keeping center: the station audit (station.a11y.ts) scans at the other center, so
  // the two specs never share a child, a device or a day's sessions (any order, any worker count).
  const c = await a11yCenter('records');
  const device = c.devices[0]!;
  const [closedChild, openChild, yesterdayChild] = c.codes.slice(-3);
  if (!closedChild || !openChild || !yesterdayChild) throw new Error('not enough synthetic codes');
  const lead = await session('center_lead');
  const now = Date.now();
  const today = dhakaDate(new Date(now));
  // Visits early enough in the day that the arrival is never before the start of the day.
  const dayStartMs = Date.parse(`${today}T00:00:00+06:00`);
  const minute = 60_000;
  const arrival = new Date(Math.max(dayStartMs + 5 * minute, now - 3 * 3600_000));
  const departure = new Date(Math.min(now - 2 * minute, arrival.getTime() + 60 * minute));
  const yesterday = new Date(dayStartMs - 12 * 3600_000);

  let sequence = Math.floor(now / 1000) * 10;
  const scan = async (value: string, at: Date): Promise<string[]> => {
    const env: ScanEnvelope = {
      event_id: uuidV7(at.getTime()),
      station_id: device.deviceId,
      occurred_at: at.toISOString(),
      sequence: sequence++,
      value,
      ...(now - at.getTime() > 5_000 ? { offline: true } : {}),
    };
    const r = await postScans((u, i) => fetch(u, i), a11yApiUrl(), device.token, env, env.event_id);
    if (r.status !== 200) throw new Error(`scan refused: ${r.error ?? r.status}`);
    return r.outcomes;
  };

  let sessions = await sessionsOf(lead, c.centerId, today);
  if (!sessions.some((s) => s.student_id === closedChild.studentId)) {
    await scan(closedChild.value, arrival);
    await scan(closedChild.value, departure);
    await scan(openChild.value, new Date(arrival.getTime() + minute));
    await scan(yesterdayChild.value, yesterday);
    const reject = c.rejectCodes[0];
    if (reject) await scan(reject.value, new Date(arrival.getTime() + 2 * minute));
    sessions = await sessionsOf(lead, c.centerId, today);
  }
  const closed = sessions.find((s) => s.student_id === closedChild.studentId && s.departure);
  const open = sessions.find((s) => s.student_id === openChild.studentId && !s.departure);
  if (!closed || !open) throw new Error('arranged visits not found');

  // A time change proposed by Center Staff waits for the lead's approval (FR-050).
  const staff = await session('center_staff');
  const pending = await lead.get(
    `/api/v1/corrections?center_id=${c.centerId}&status=pending&limit=50`,
  );
  const hasPending =
    pending.status === 200 &&
    (pending.body as { items: Array<{ session_id: string | null }> }).items.some(
      (x) => x.session_id === closed.session_id,
    );
  if (!hasPending) {
    const proposed = await staff.post('/api/v1/corrections', {
      type: 'replace_time',
      session_id: closed.session_id,
      departure_time: new Date(departure.getTime() - minute).toISOString(),
      version: closed.version,
      reason_code: 'missed_scan',
    });
    expectStatus('proposed correction', proposed, 201);
  }

  // A paper incident of today (FR-105 back-entry page).
  const incidents = await lead.get(`/api/v1/centers/${c.centerId}/paper-incidents?limit=200`);
  expectStatus('paper incidents', incidents, 200);
  let incident = (
    incidents.body as { items: Array<{ incident_id: string; incident_ref: string }> }
  ).items.find((i) => i.incident_ref === PAPER_REF);
  if (!incident) {
    const created = await lead.post(`/api/v1/centers/${c.centerId}/paper-incidents`, {
      incident_ref: PAPER_REF,
      business_date: today,
      note: 'Station did not start; paper sheet used',
    });
    expectStatus('paper incident', created, 201);
    incident = created.body as { incident_id: string; incident_ref: string };
  }

  // A privacy request (HQ, FR-093 data-subject request detail).
  const hq = await session('hq_admin');
  const requests = await hq.get(`/api/v1/privacy-requests?student_id=${closedChild.studentId}`);
  expectStatus('privacy requests', requests, 200);
  let privacy = (
    requests.body as { items: Array<{ request_id: string; request_reference: string }> }
  ).items.find((r) => r.request_reference === PRIVACY_REF);
  if (!privacy) {
    const created = await hq.post('/api/v1/privacy-requests', {
      student_id: closedChild.studentId,
      type: 'access',
      requester: 'guardian',
      request_reference: PRIVACY_REF,
    });
    expectStatus('privacy request', created, 201);
    privacy = created.body as { request_id: string; request_reference: string };
  }

  return {
    centerId: c.centerId,
    openSessionId: open.session_id,
    closedSessionId: closed.session_id,
    incidentId: incident.incident_id,
    privacyRequestId: privacy.request_id,
  };
}
