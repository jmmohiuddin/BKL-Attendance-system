import {
  apiStation,
  codesFor,
  dhakaDate,
  en,
  expect,
  signInUi,
  test,
  type StaffApi,
} from './support/fixtures.ts';

/**
 * Two codes, one child (DOC-021 TC-DEP-002; FR-020, FR-067, BR-ATT-009; AC-10).
 *
 * A student holds two Active codes (the seeded worksheet code and a second code linked by HQ, e.g.
 * the Math and the English worksheet). The child arrives with one code and leaves with the other:
 * attendance pairs by STUDENT, not by code, so there is one visit, closed, whose check-out is the
 * scan of the second code. A scan of the second code inside the arrival guard is a repeat of the
 * same child (FR-020), not a second arrival. Real system end to end: the code is linked through the
 * credentials API, scans go through the station contract, the visit is checked in the staff app.
 */

interface Credential {
  credential_id: string;
  status: string;
  value?: string;
  value_masked: string;
}

async function activeCodes(api: StaffApi, studentId: string): Promise<Credential[]> {
  const r = await api.get<{ items: Credential[] }>(`/api/v1/students/${studentId}/credentials`);
  expect(r.status).toBe(200);
  return r.body.items.filter((c) => c.status === 'active');
}

test('TC-DEP-002 FR-067 BR-ATT-009 FR-020 arrival with one code and departure with the other code of the same student pair into one closed visit', async ({
  page,
  hq,
}) => {
  test.setTimeout(180_000);
  const { center, codes } = await codesFor('two_codes');
  const child = codes[0]!;
  const now = Date.now();
  // Arrival 40 min ago; a repeat with the second code 10 s later (inside the arrival guard at any
  // setting: its minimum is 30 s, and other journeys lower it to that minimum on this center);
  // departure with the second code 5 min ago (35 min after arrival: past either guard's maximum).
  const arrival = new Date(Math.floor((now - 40 * 60_000) / 1000) * 1000);
  const repeat = new Date(arrival.getTime() + 10_000);
  const departure = new Date(Math.floor((now - 5 * 60_000) / 1000) * 1000);
  test.skip(
    dhakaDate(arrival) !== dhakaDate(new Date(now)),
    'too close to the start of the attendance day',
  );

  // --- The student gets a second Active code (FR-067: several codes per student) ---------------
  const before = await activeCodes(hq, child.studentId);
  expect(before.length, 'the seeded code is active').toBeGreaterThanOrEqual(1);
  const linked = await hq.post<Credential>(`/api/v1/students/${child.studentId}/credentials`, {
    kind: 'student_card',
    generate: true,
  });
  expect(linked.status, JSON.stringify(linked.body)).toBe(201);
  expect(linked.body.status).toBe('active');
  const second = linked.body.value;
  expect(second, 'the generated value is returned once').toBeTruthy();
  expect(second).not.toBe(child.value);
  const after = await activeCodes(hq, child.studentId);
  expect(after).toHaveLength(before.length + 1);

  // --- Arrive with code A, repeat with code B, depart with code B -------------------------------
  const station = await apiStation(hq, center.centerId, 'Two codes desk');
  expect(await station.scan(child.value, arrival)).toEqual(['arrival']);
  expect(await station.scan(second!, repeat)).toEqual(['ignored_repeat']);
  expect(await station.scan(second!, departure)).toEqual(['departure']);

  // --- One visit, closed, check-out from code B (AC-10) -----------------------------------------
  const sessions = await hq.get<{
    items: Array<{
      session_id: string;
      student_id: string;
      state: string;
      arrival: { time: string };
      departure: { time: string } | null;
    }>;
  }>(`/api/v1/centers/${center.centerId}/sessions?date=${dhakaDate()}&limit=200`);
  expect(sessions.status).toBe(200);
  const visits = sessions.body.items.filter((s) => s.student_id === child.studentId);
  expect(visits, 'exactly one visit for the child').toHaveLength(1);
  const visit = visits[0]!;
  expect(visit.state).toBe('closed');
  expect(new Date(visit.arrival.time).getTime()).toBe(arrival.getTime());
  expect(new Date(visit.departure!.time).getTime()).toBe(departure.getTime());

  const evidence = await hq.get<{
    events: Array<{ type: string; status: string; scan_id: string | null }>;
    scans: Array<{ scan_id: string; outcome: string; value_masked: string; occurred_at: string }>;
  }>(`/api/v1/history/sessions/${visit.session_id}`);
  expect(evidence.status).toBe(200);
  const effective = evidence.body.events.filter((e) => e.status === 'effective');
  expect(effective.map((e) => e.type).sort()).toEqual(['arrival', 'departure']);
  const scanOf = (type: string) =>
    evidence.body.scans.find((s) => s.scan_id === effective.find((e) => e.type === type)?.scan_id);
  expect(scanOf('arrival')?.value_masked).toBe(`•••${child.value.slice(-3)}`);
  expect(scanOf('departure')?.value_masked).toBe(`•••${second!.slice(-3)}`);
  expect(new Date(scanOf('departure')!.occurred_at).getTime()).toBe(departure.getTime());

  // --- The Center Lead sees one closed visit in the staff app -----------------------------------
  await signInUi(page, 'center_lead', center.code);
  await page.goto(`/staff/history/sessions/${visit.session_id}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Visit details' })).toBeVisible();
  await expect(page.getByText(en['stf.session.closed']).first()).toBeVisible();
  // A closed visit offers no "Add check-out".
  await expect(page.getByRole('button', { name: en['cor.action.add_departure'] })).toHaveCount(0);
});
