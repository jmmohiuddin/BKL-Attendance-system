import {
  apiStation,
  codesFor,
  dhakaDate,
  en,
  expect,
  signInUi,
  studentName,
  test,
  allScans,
  type StaffApi,
} from './support/fixtures.ts';

/**
 * Normal day, reconciled (DOC-021 TC-E2E-001, Track 21 E2E-01; BIZ-002, FR-018, FR-020, FR-037,
 * FR-084, BR-ATT-012; supporting TC-ARR-001, TC-DEP-001, TC-DEP-003, TC-DUP-001).
 *
 * A scripted day of 40 arrivals in bursts, 25 departures and 3 repeats is replayed through the real
 * station contract by one station, then reconciled three ways, as Track 21 asks: the present list
 * holds exactly the 15 stayers (API and Today screen), every visit has the scripted times and
 * duration, and the daily register matches the script (visits, open/closed, total minutes rounded
 * down once from raw seconds). Zero lost or duplicated events.
 *
 * Time scale: the script covers up to the last 2 hours of today at the center. Near the start of
 * the attendance day it is compressed into the time since midnight (Asia/Dhaka), so all times stay
 * on today; below 20 minutes the test cannot fit the 5-minute arrival guard and is skipped. The
 * station captured these scans earlier and sends them now, so they are marked as synced late.
 */

interface Visit {
  value: string;
  studentId: string;
  arrival: Date;
  departure: Date | null;
}

function midnightDhaka(now: Date): number {
  const day = dhakaDate(now);
  return new Date(`${day}T00:00:00+06:00`).getTime();
}

async function dailyRegister(
  api: StaffApi,
  centerId: string,
  date: string,
): Promise<
  Array<{ student_id: string; state: string; duration_seconds: number | null; session_id: string }>
> {
  const rows: Array<{
    student_id: string;
    state: string;
    duration_seconds: number | null;
    session_id: string;
  }> = [];
  let cursor: string | null = null;
  for (let i = 0; i < 20; i++) {
    const q: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
    const r = await api.get<{ items: typeof rows; next_cursor: string | null }>(
      `/api/v1/reports/daily-register?center_id=${centerId}&date=${date}&limit=200${q}`,
    );
    expect(r.status, JSON.stringify(r.body).slice(0, 300)).toBe(200);
    rows.push(...r.body.items);
    cursor = r.body.next_cursor;
    if (!cursor) return rows;
  }
  throw new Error('daily register did not end');
}

test('TC-E2E-001 BIZ-002 FR-018 FR-020 FR-037 FR-084 TC-DEP-003 scripted day of 40 arrivals, departures and repeats reconciles with present list, visits and daily register', async ({
  page,
  hq,
}) => {
  test.setTimeout(300_000);
  const { center, codes } = await codesFor('scripted_day');
  expect(codes).toHaveLength(40);
  const now = Date.now();
  const sinceMidnight = now - midnightDhaka(new Date(now));
  const spanMs = Math.min(120 * 60_000, sinceMidnight - 3 * 60_000);
  test.skip(spanMs < 20 * 60_000, 'too close to the start of the attendance day for the script');
  const start = Math.floor((now - spanMs) / 1000) * 1000;
  const lastAllowed = now - 60_000;
  const second = (ms: number) => new Date(Math.floor(ms / 1000) * 1000);

  // --- The script: 4 bursts of 10 arrivals in the first half; 25 leave >= 6 min after arriving ---
  const arrivalWindow = spanMs / 2;
  const visits: Visit[] = codes.map((c, i) => {
    const burst = Math.floor(i / 10);
    const arrival = second(start + (burst * arrivalWindow) / 4 + (i % 10) * 7_000);
    let departure: Date | null = null;
    if (i % 8 !== 0 && i % 8 !== 3 && i % 8 !== 5) {
      const earliest = arrival.getTime() + 6 * 60_000;
      const stay = earliest + ((i * 37_000) % Math.max(lastAllowed - earliest, 1));
      departure = second(Math.min(stay, lastAllowed));
    }
    return { value: c.value, studentId: c.studentId, arrival, departure };
  });
  const leaving = visits.filter((v) => v.departure !== null);
  const staying = visits.filter((v) => v.departure === null);
  expect(leaving).toHaveLength(25);
  expect(staying).toHaveLength(15);
  // Three children scan twice within the arrival guard (absorbed as repeats, BR-ATT-007).
  const repeats = visits
    .slice(1, 4)
    .map((v) => ({ ...v, at: second(v.arrival.getTime() + 20_000) }));

  // One station sends the day's scans in capture order (sequence numbers ascend with time).
  const events = [
    ...visits.map((v) => ({ value: v.value, at: v.arrival, expect: 'arrival' })),
    ...repeats.map((r) => ({ value: r.value, at: r.at, expect: 'ignored_repeat' })),
    ...leaving.map((v) => ({ value: v.value, at: v.departure!, expect: 'departure' })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  const station = await apiStation(hq, center.centerId, 'Scripted day desk');
  for (const e of events) {
    expect(await station.scan(e.value, e.at), `${e.expect} at ${e.at.toISOString()}`).toEqual([
      e.expect,
    ]);
  }

  // --- Reconciliation 1: raw scans - every scripted scan exactly once --------------------------
  const ids = new Set(codes.map((c) => c.studentId));
  const date = dhakaDate();
  const scans = (await allScans(hq, center.centerId, date)).filter(
    (s) => s.student_id !== null && ids.has(s.student_id),
  );
  expect(scans).toHaveLength(events.length);
  expect(new Set(scans.map((s) => s.scan_id)).size).toBe(events.length);
  const count = (o: string) => scans.filter((s) => s.outcome === o).length;
  expect([count('arrival'), count('departure'), count('ignored_repeat')]).toEqual([40, 25, 3]);

  // --- Reconciliation 2: present list = the 15 stayers ----------------------------------------
  const present = await hq.get<{ items: Array<{ student_id: string; display_name: string }> }>(
    `/api/v1/centers/${center.centerId}/present`,
  );
  expect(present.status).toBe(200);
  const presentMine = present.body.items.map((p) => p.student_id).filter((id) => ids.has(id));
  expect(presentMine.sort()).toEqual(staying.map((v) => v.studentId).sort());

  // --- Reconciliation 3: daily register = the script (visits, states, raw-second durations) -----
  const register = (await dailyRegister(hq, center.centerId, date)).filter((r) =>
    ids.has(r.student_id),
  );
  expect(register).toHaveLength(40);
  expect(new Set(register.map((r) => r.student_id)).size).toBe(40);
  let rawSeconds = 0;
  for (const v of visits) {
    const row = register.find((r) => r.student_id === v.studentId)!;
    if (v.departure) {
      const expected = (v.departure.getTime() - v.arrival.getTime()) / 1000;
      expect(row.state, v.studentId).toBe('closed');
      expect(row.duration_seconds, v.studentId).toBe(expected);
      rawSeconds += expected;
    } else {
      expect(row.state, v.studentId).toBe('open');
      expect(row.duration_seconds).toBeNull();
    }
  }
  const scriptMinutes = Math.floor(rawSeconds / 60);
  test.info().annotations.push({
    type: 'scripted-day',
    description: `span ${Math.round(spanMs / 60_000)} min, ${events.length} scans, ${scriptMinutes} min of closed visits`,
  });

  // --- The Today screen shows exactly the stayers of the script ---------------------------------
  await signInUi(page, 'center_lead', center.code);
  await page.goto('/staff/today');
  const zone = page.getByRole('region', { name: en['tdy.zone.present'] });
  for (const v of staying)
    await expect(zone.getByText(await studentName(hq, v.studentId)).first()).toBeVisible();
  // Children who left are gone from the list (unless another present child has the same name).
  const presentNames = new Set(present.body.items.map((p) => p.display_name));
  for (const v of leaving.slice(0, 5)) {
    const n = await studentName(hq, v.studentId);
    if (!presentNames.has(n)) await expect(zone.getByText(n)).toHaveCount(0);
  }
});
