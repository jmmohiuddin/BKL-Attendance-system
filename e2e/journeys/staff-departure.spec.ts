import {
  apiStation,
  codesFor,
  dhakaDate,
  dhakaTime,
  en,
  expect,
  signInUi,
  test,
} from './support/fixtures.ts';

/**
 * D-1 (BR-ATT-026, FR-049, FR-050): Center Staff adding TODAY's missing check-out is applied at once
 * by the server's authority matrix, so the correction panel must say "Save correction", not "Send
 * for approval", and the visit is closed as soon as it is saved. A time change by the same person
 * still needs approval and the panel says so. Real system end to end (API, web app, Chromium).
 */

test('D-1 BR-ATT-026 FR-049 Center Staff adds today\'s missing check-out: the panel says "Save correction" and it applies at once', async ({
  page,
  hq,
}) => {
  test.setTimeout(180_000);
  const { center, codes } = await codesFor('staff_departure');
  const child = codes[0]!;
  const now = Date.now();
  const arrival = new Date(now - 50 * 60_000);
  const departure = new Date(now - 10 * 60_000);
  test.skip(
    dhakaDate(arrival) !== dhakaDate(new Date(now)),
    'too close to the start of the attendance day',
  );
  const station = await apiStation(hq, center.centerId, 'Staff check-out desk');
  expect(await station.scan(child.value, arrival)).toEqual(['arrival']);
  const present = await hq.get<{ items: Array<{ session_id: string; student_id: string }> }>(
    `/api/v1/centers/${center.centerId}/present`,
  );
  const sessionId = present.body.items.find((p) => p.student_id === child.studentId)?.session_id;
  expect(sessionId, 'the child is checked in').toBeTruthy();

  await signInUi(page, 'center_staff', center.code);
  await page.goto(`/staff/history/sessions/${sessionId}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Visit details' })).toBeVisible();

  // A time change of the same visit needs the lead's approval: the panel says so.
  await page.getByRole('button', { name: en['cor.action.replace_time'] }).click();
  const change = page.getByRole('dialog', { name: en['cor.panel.replace_time'] });
  await expect(change.getByRole('button', { name: en['cor.panel.propose'] })).toBeVisible();
  await expect(change.getByText(en['cor.panel.propose_hint'])).toBeVisible();
  await change.getByRole('button', { name: en['common.cancel'] }).click();
  await expect(change).toBeHidden();

  // Adding today's missing check-out is a direct change for Center Staff.
  await page.getByRole('button', { name: en['cor.action.add_departure'] }).click();
  const panel = page.getByRole('dialog', { name: en['cor.panel.add_departure'] });
  const save = panel.getByRole('button', { name: en['cor.panel.save'] });
  await expect(save).toBeVisible();
  await expect(panel.getByRole('button', { name: en['cor.panel.propose'] })).toHaveCount(0);
  await expect(panel.getByText(en['cor.panel.propose_hint'])).toHaveCount(0);
  await panel.getByLabel(new RegExp(`^${en['cor.field.reason']}`)).selectOption('missed_scan');
  await panel
    .getByLabel(new RegExp(`^${en['cor.field.departure_time']}`))
    .fill(dhakaTime(departure));
  await save.click();
  await expect(panel).toBeHidden();
  await expect(page.getByText(en['cor.saved'])).toBeVisible();
  await expect(page.getByText(en['cor.sent_for_approval'])).toHaveCount(0);

  // The server applied it: the visit has its check-out now, no approval waiting.
  const detail = await hq.get<{ session: { state: string; departure: { time: string } | null } }>(
    `/api/v1/history/sessions/${sessionId}`,
  );
  expect(detail.status).toBe(200);
  expect(detail.body.session.departure).not.toBeNull();
  const corrections = await hq.get<{
    items: Array<{ session_id: string; approval_status: string }>;
  }>(`/api/v1/corrections?session_id=${sessionId}`);
  expect(corrections.status).toBe(200);
  expect(corrections.body.items.map((c) => c.approval_status)).not.toContain('pending');
});
