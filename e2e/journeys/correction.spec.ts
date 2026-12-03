import {
  account,
  apiStation,
  codesFor,
  dhakaDate,
  dhakaTime,
  en,
  expect,
  signInUi,
  studentName,
  test,
  userIdOf,
  type StaffApi,
} from './support/fixtures.ts';

/**
 * Correction cycle (DOC-021 TC-E2E-005; supporting TC-COR-001, TC-COR-009, TC-STF-004;
 * FR-048, FR-050, FR-052, BIZ-006).
 *
 *  1. A Center Lead adds a missed check-out from the visit's detail page, then undoes it from the
 *     10-second toast: the visit is open again (FR-052).
 *  2. A Center Staff member proposes a new check-out time; nothing changes until the Center Lead
 *     approves it in the approval queue (four-eyes, FR-050); then the visit has the new time.
 */

async function openSessionOf(api: StaffApi, centerId: string, studentId: string): Promise<string> {
  const present = await api.get<{ items: Array<{ session_id: string; student_id: string }> }>(
    `/api/v1/centers/${centerId}/present`,
  );
  expect(present.status).toBe(200);
  const visit = present.body.items.find((p) => p.student_id === studentId);
  expect(visit, 'the child is checked in').toBeTruthy();
  return visit!.session_id;
}

async function departureOf(api: StaffApi, sessionId: string): Promise<unknown> {
  const r = await api.get<{ session: { departure: unknown } }>(
    `/api/v1/history/sessions/${sessionId}`,
  );
  expect(r.status).toBe(200);
  return r.body.session.departure;
}

/** The visit's check-out instant, to the second (UTC ISO without milliseconds). */
async function departureTime(api: StaffApi, sessionId: string): Promise<string | null> {
  const r = await api.get<{ session: { departure: { time: string } | null } }>(
    `/api/v1/history/sessions/${sessionId}`,
  );
  expect(r.status).toBe(200);
  const t = r.body.session.departure?.time;
  return t ? new Date(t).toISOString().slice(0, 19) : null;
}

/** A corrected time is entered as HH:MM at the center: the instant it stands for (UTC, to the second). */
function dhakaIso(at: Date): string {
  const minute = new Date(Math.floor(at.getTime() / 60_000) * 60_000);
  return minute.toISOString().slice(0, 19);
}

test('TC-E2E-005 TC-COR-001 TC-COR-009 TC-STF-004 FR-048 FR-050 FR-052 BIZ-006 correction with undo, then a time change proposed by staff and approved by the lead', async ({
  page,
  browser,
  hq,
}) => {
  test.setTimeout(240_000);
  const { center, codes } = await codesFor('correction');
  const [undone, proposed] = codes;
  const now = Date.now();
  const arrival = new Date(now - 40 * 60_000);
  const departure = new Date(now - 10 * 60_000);
  test.skip(
    dhakaDate(arrival) !== dhakaDate(new Date(now)),
    'too close to the start of the attendance day',
  );
  const station = await apiStation(hq, center.centerId, 'Correction desk');
  expect(await station.scan(undone!.value, arrival)).toEqual(['arrival']);
  expect(await station.scan(proposed!.value, arrival)).toEqual(['arrival']);
  // The second child left 20 minutes ago (whole second, so it compares exactly).
  const departedAt = new Date(Math.floor((now - 20 * 60_000) / 1000) * 1000);
  const newDeparture = new Date(now - 15 * 60_000);
  const proposedSession = await openSessionOf(hq, center.centerId, proposed!.studentId);
  expect(await station.scan(proposed!.value, departedAt)).toEqual(['departure']);
  const undoneSession = await openSessionOf(hq, center.centerId, undone!.studentId);
  const proposedName = await studentName(hq, proposed!.studentId);

  // --- 1. Lead adds a check-out and undoes it (TC-COR-001, TC-COR-009) --------------------------
  await signInUi(page, 'center_lead', center.code);
  await page.goto(`/staff/history/sessions/${undoneSession}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Visit details' })).toBeVisible();
  await page.getByRole('button', { name: en['cor.action.add_departure'] }).click();
  const panel = page.getByRole('dialog', { name: en['cor.panel.add_departure'] });
  await expect(panel.getByText(en['cor.panel.original'])).toBeVisible();
  await panel.getByLabel(new RegExp(`^${en['cor.field.reason']}`)).selectOption('missed_scan');
  await panel
    .getByLabel(new RegExp(`^${en['cor.field.departure_time']}`))
    .fill(dhakaTime(departure));
  await panel.getByRole('button', { name: en['cor.panel.save'] }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByText(en['cor.saved'])).toBeVisible();
  expect(await departureOf(hq, undoneSession)).not.toBeNull();
  await page.getByRole('button', { name: /^Undo \(\d+ s\)$/ }).click();
  await expect(page.getByText('Change undone')).toBeVisible();
  await expect.poll(() => departureOf(hq, undoneSession)).toBeNull();

  // --- 2. Center Staff proposes a time change; nothing changes yet (FR-050, BR-ATT-026) ----------
  // (A missed check-out of today is a direct change for Center Staff by the rules; changing a
  // recorded time needs the lead's approval.)
  const staffContext = await browser.newContext();
  try {
    const staffPage = await staffContext.newPage();
    await signInUi(staffPage, 'center_staff', center.code);
    await staffPage.goto(`/staff/history/sessions/${proposedSession}`);
    await staffPage.getByRole('button', { name: en['cor.action.replace_time'] }).click();
    const propose = staffPage.getByRole('dialog', { name: en['cor.panel.replace_time'] });
    await propose.getByLabel(new RegExp(`^${en['cor.field.reason']}`)).selectOption('missed_scan');
    await propose
      .getByLabel(new RegExp(`^${en['cor.field.new_departure_time']}`))
      .fill(dhakaTime(newDeparture));
    await propose.getByRole('button', { name: en['cor.panel.propose'] }).click();
    await expect(propose).toBeHidden();
    await expect(staffPage.getByText(en['cor.sent_for_approval'])).toBeVisible();
  } finally {
    await staffContext.close();
  }
  expect(await departureTime(hq, proposedSession)).toBe(departedAt.toISOString().slice(0, 19));

  // --- 3. Lead approves in the queue; the visit is closed ---------------------------------------
  await page.goto('/staff/corrections/approvals');
  const list = page.getByRole('list', { name: en['apr.list_label'] });
  const item = list.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: `${en['cor.type.replace_time']} - ${proposedName}` }),
  });
  await expect(item).toBeVisible();
  await expect(item.getByText(en['apr.reason.propose_only'])).toBeVisible();
  await item.getByRole('button', { name: en['apr.approve'], exact: true }).click();
  const confirm = page.getByRole('alertdialog', { name: en['apr.approve_title'] });
  await confirm.getByRole('button', { name: en['apr.approve'], exact: true }).click();
  await expect(page.getByText(en['apr.approved_toast'])).toBeVisible();
  await expect.poll(() => departureTime(hq, proposedSession)).toBe(`${dhakaIso(newDeparture)}`);

  // The correction is in the record with its approval (audit trail, TC-STF-004).
  const corrections = await hq.get<{
    items: Array<{
      correction_id: string;
      session_id: string;
      approval_status: string;
      type: string;
      actor_name: string | null;
      approval: { approver_name: string | null } | null;
    }>;
  }>(`/api/v1/corrections?session_id=${proposedSession}`);
  expect(corrections.status).toBe(200);
  const approved = corrections.body.items.find(
    (c) => c.session_id === proposedSession && c.approval_status === 'approved',
  );
  expect(approved, 'approved correction on the visit').toBeTruthy();
  const staffAcc = await account('center_staff', center.code);
  const leadAcc = await account('center_lead', center.code);
  const staffId = await userIdOf(hq, staffAcc.login);
  const leadId = await userIdOf(hq, leadAcc.login);

  // Audit complete (Track 21 E2E-05, DOC-036 SMK-10): the proposal by staff and the approval by
  // the lead are both in the audit log, attributed to the right people.
  const audit = await hq.get<{ items: Array<{ action: string; actor_id: string | null }> }>(
    `/api/v1/audit-log?object_id=${approved!.correction_id}&limit=50`,
  );
  expect(audit.status).toBe(200);
  const byAction = (a: string) => audit.body.items.filter((e) => e.action === a);
  expect(byAction('correction.created').map((e) => e.actor_id)).toEqual([staffId]);
  expect(byAction('correction.approved').map((e) => e.actor_id)).toEqual([leadId]);
  // The undone check-out is audited too (FR-052): created, then undone.
  const undoneAudit = await hq.get<{ items: Array<{ action: string; actor_id: string | null }> }>(
    `/api/v1/audit-log?center_id=${center.centerId}&action=correction.undone&actor_id=${leadId}&limit=200`,
  );
  expect(undoneAudit.status).toBe(200);
  expect(undoneAudit.body.items.length).toBeGreaterThan(0);

  // Original visible (FR-043, BIZ-008): the visit page keeps the replaced check-out beside the new
  // one, and lists the correction.
  await page.goto(`/staff/history/sessions/${proposedSession}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Visit details' })).toBeVisible();
  await expect(page.getByText(en['hist.event.superseded']).first()).toBeVisible();
  await expect(page.getByText(en['hist.event.effective']).first()).toBeVisible();
  await expect(page.getByText(en['hist.detail.no_corrections'])).toHaveCount(0);
});
