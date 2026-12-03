import {
  apiStation,
  center as seededCenter,
  codesFor,
  en,
  expect,
  signInApi,
  signInUi,
  studentName,
  test,
} from './support/fixtures.ts';

/**
 * Center isolation (DOC-021 TC-SEC-002, TC-STF-008, TC-UNK-005; SEC-006, NFR-049, DATA-013, FR-017,
 * FR-070). A Center Lead of center B sees only center B: center A's visits, students and live data
 * are "not found" (404, never 403, so their existence is not revealed) in the API and in the UI,
 * even when the IDs are typed into the address bar. A center A code scanned at a center B station
 * is rejected as "other center" and creates no attendance at B.
 */

test('TC-SEC-002 TC-STF-008 TC-UNK-005 SEC-006 NFR-049 FR-017 FR-070 lead of center B cannot see or change center A', async ({
  page,
  hq,
  playwright,
}) => {
  test.setTimeout(180_000);
  const { center: a, codes } = await codesFor('isolation_a');
  const b = await seededCenter(1);
  const child = codes[0]!;
  const childName = await studentName(hq, child.studentId);

  // A visit at center A.
  const stationA = await apiStation(hq, a.centerId, 'Isolation A');
  expect(await stationA.scan(child.value)).toEqual(['arrival']);
  const presentA = await hq.get<{ items: Array<{ session_id: string; student_id: string }> }>(
    `/api/v1/centers/${a.centerId}/present`,
  );
  const sessionId = presentA.body.items.find((p) => p.student_id === child.studentId)!.session_id;

  // The same child's code at a center B station: rejected, nothing recorded at B (FR-017).
  const stationB = await apiStation(hq, b.centerId, 'Isolation B');
  expect(await stationB.scan(child.value)).toEqual(['other_center']);

  // --- API: center B lead, IDs of center A -----------------------------------------------------
  const request = await playwright.request.newContext();
  try {
    const leadB = await signInApi(request, 'center_lead', b.code);
    const probes = [
      `/api/v1/centers/${a.centerId}`,
      `/api/v1/centers/${a.centerId}/present`,
      `/api/v1/centers/${a.centerId}/today`,
      `/api/v1/centers/${a.centerId}/sessions`,
      `/api/v1/centers/${a.centerId}/scans`,
      `/api/v1/students/${child.studentId}`,
      `/api/v1/history/sessions/${sessionId}`,
    ];
    for (const path of probes) {
      const r = await leadB.get(path);
      expect(r.status, path).toBe(404);
    }
    const correction = await leadB.post('/api/v1/corrections', {
      type: 'void',
      session_id: sessionId,
      version: 1,
      confirmed: true,
      reason_code: 'other',
      note: 'Isolation probe from another center',
    });
    expect(correction.status).toBe(404);
    const centers = await leadB.get<{ items: Array<{ center_id: string }> }>('/api/v1/centers');
    expect(centers.status).toBe(200);
    expect(centers.body.items.map((c) => c.center_id)).toEqual([b.centerId]);
    const presentB = await leadB.get<{ items: Array<{ student_id: string }> }>(
      `/api/v1/centers/${b.centerId}/present`,
    );
    expect(presentB.body.items.some((p) => p.student_id === child.studentId)).toBe(false);
  } finally {
    await request.dispose();
  }

  // --- UI: only center B; typed URLs of center A records show nothing of them -----------------
  await signInUi(page, 'center_lead', b.code);
  await expect(page.getByText(`${b.code})`).first()).toBeVisible();
  await expect(page.getByText(`${a.code})`)).toHaveCount(0);

  await page.goto(`/staff/history/sessions/${sessionId}`);
  await expect(page.getByText(en['hist.detail.load_failed'])).toBeVisible();
  await expect(page.getByText(childName)).toHaveCount(0);

  await page.goto(`/staff/students/${child.studentId}`);
  await expect(page.getByText(en['stu.not_found'], { exact: true }).first()).toBeVisible();
  await expect(page.getByText(childName)).toHaveCount(0);

  await page.goto('/staff/today');
  const present = page.getByRole('region', { name: en['tdy.zone.present'] });
  await expect(present).toBeVisible();
  // Synthetic display names can repeat: the UI check applies when no center B child has the name.
  const presentB = await hq.get<{ items: Array<{ display_name: string }> }>(
    `/api/v1/centers/${b.centerId}/present`,
  );
  if (!presentB.body.items.some((p) => p.display_name === childName)) {
    await expect(present.getByText(childName)).toHaveCount(0);
  }
});
