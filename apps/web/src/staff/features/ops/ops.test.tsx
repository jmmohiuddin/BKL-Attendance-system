import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jsonResponse } from '../../../test/helpers.tsx';
import {
  C1,
  NOW,
  callsTo,
  meFor,
  queryOf,
  renderAt,
  setupHarness,
  signIn,
  teardownHarness,
} from '../admin/testing.tsx';
import { addDays } from './api.ts';

beforeEach(setupHarness);
afterEach(teardownHarness);

const D1 = '0190a000-0000-7000-8000-000000000d01';
const D2 = '0190a000-0000-7000-8000-000000000d02';

const status = (over: Record<string, unknown> = {}) => ({
  status: 'degraded',
  checked_at: NOW,
  version: '1.4.0',
  commit: null,
  schema_version: '0100',
  components: [
    { name: 'database', status: 'ok', detail: null },
    { name: 'jobs', status: 'degraded', detail: 'retention late' },
  ],
  jobs: {
    enabled: true,
    registered: ['privacy.retention'],
    queued: 1,
    due: 0,
    running: 0,
    failed_retrying: 0,
    dead_last_24h: 1,
    oldest_due_lag_s: null,
    schedules: [
      {
        schedule: 'retention-nightly',
        job: 'privacy.retention',
        every_seconds: 86400,
        last_enqueued_at: NOW,
        last_succeeded_at: null,
        late: true,
      },
    ],
  },
  database: { pool_total: 10, pool_idle: 8, pool_waiting: 0 },
  outbox: { undelivered: 0, oldest_created_at: null, delivery_enabled: false },
  stations: { active: 2, not_connected: 1 },
  ...over,
});

const station = (over: Record<string, unknown> = {}) => ({
  device_id: D1,
  center_id: C1,
  center_code: 'DHK-01',
  label: 'Front desk',
  status: 'active',
  connection: 'online',
  last_heartbeat_at: NOW,
  heartbeat_age_s: 10,
  app_version: '1.4.0',
  queue_depth: 0,
  oldest_queued_at: null,
  persistence_granted: true,
  scanner_mode: 'hid',
  scanner_readiness: 'ready',
  last_scan_at: NOW,
  clock_offset_s: 1,
  version_status: 'supported',
  ...over,
});

describe('Operations screen (WP-D8 ops, OPS-015, NFR-094)', () => {
  it('OPS-015 shows overall status, components and late schedules for ops.read', async () => {
    signIn(meFor(['technical_admin']), { 'GET /api/v1/ops/status': () => jsonResponse(status()) });
    renderAt('/staff/ops');
    expect(await screen.findByText('Working with problems')).toBeInTheDocument();
    const components = screen.getByRole('table', { name: 'Components' });
    expect(within(components).getByText('retention late')).toBeInTheDocument();
    const schedules = screen.getByRole('table', { name: 'Schedules' });
    expect(within(schedules).getByText('Late')).toBeInTheDocument();
  });

  it('TC-NFR-040 TC-OPS-012 TC-NFR-038 the fleet marks outdated stations and the minimum version', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['technical_admin']), {
      'GET /api/v1/ops/status': () => jsonResponse(status()),
      'GET /api/v1/ops/fleet': () =>
        jsonResponse({
          generated_at: NOW,
          stale_after_s: 120,
          min_supported_version: '1.3.0',
          summary: {
            stations: 2,
            online: 2,
            not_connected: 0,
            never_seen: 0,
            queued_scans: 5,
            outdated: 1,
            versions: [
              { app_version: '1.4.0', stations: 1 },
              { app_version: '1.2.0', stations: 1 },
            ],
          },
          items: [
            station(),
            station({
              device_id: D2,
              label: 'Back room',
              app_version: '1.2.0',
              queue_depth: 5,
              version_status: 'outdated',
            }),
          ],
        }),
    });
    renderAt('/staff/ops');
    await user.click(await screen.findByRole('tab', { name: 'Stations' }));
    expect(await screen.findByText('1 stations must update')).toBeInTheDocument();
    expect(screen.getByText(/older than 1.3.0/)).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Stations' });
    const row = within(table).getByText('Back room').closest('tr')!;
    expect(within(row).getByText('Must update')).toBeInTheDocument();
    expect(within(row).getByText('1.2.0')).toBeInTheDocument();
    // NFR-092 / TC-NFR-038: the fleet board shows how many active stations run each version.
    const versions = screen.getByRole('list', { name: 'Versions in use (active stations)' });
    expect(within(versions).getByText('1.4.0: 1')).toBeInTheDocument();
    expect(within(versions).getByText('1.2.0: 1')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Show revoked stations' }));
    await waitFor(() => {
      const last = callsTo(m.calls, 'GET', '/ops/fleet').at(-1)!;
      expect(queryOf(last).get('include_revoked')).toBe('true');
    });
  });

  it('NFR-020 availability asks for the chosen range and shows a missed target', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['technical_admin']), {
      'GET /api/v1/ops/status': () => jsonResponse(status()),
      'GET /api/v1/ops/availability': (req) => {
        const q = queryOf(req);
        return jsonResponse({
          from: q.get('from'),
          to: q.get('to'),
          items: [
            {
              center_id: C1,
              center_code: 'DHK-01',
              basis: 'class_hours',
              operating_seconds: 36000,
              capture_seconds: 35000,
              availability_pct: 97.22,
              target_pct: 99,
              target_met: false,
              days: [],
            },
          ],
        });
      },
    });
    renderAt('/staff/ops');
    await user.click(await screen.findByRole('tab', { name: 'Availability' }));
    expect(await screen.findByText('Missed')).toBeInTheDocument();
    const q = queryOf(callsTo(m.calls, 'GET', '/ops/availability')[0]!);
    expect(addDays(q.get('from')!, 6)).toBe(q.get('to'));
  });

  it('FR-072 a center lead without ops.read is not offered Operations', async () => {
    signIn(meFor(['center_lead']), {});
    renderAt('/staff/today');
    await screen.findAllByRole('navigation');
    expect(screen.queryByRole('link', { name: 'Operations' })).toBeNull();
  });
});
