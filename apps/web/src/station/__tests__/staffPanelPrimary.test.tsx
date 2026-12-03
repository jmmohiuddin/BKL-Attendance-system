import { translate } from '@bkl/contracts';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { StationSnapshot } from '../core/controller.ts';
import { DEFAULT_STATION_CONFIG } from '../core/config.ts';
import type { StationUpdater, UpdateView } from '../core/update.ts';
import { StaffPanel } from '../ui/StaffPanel.tsx';

/**
 * UX-016 / TC-UX-003: the station staff panel has exactly one primary button in every state,
 * including the "Station update" section (OPS-015, NFR-094). An optional update is a secondary
 * action next to "Back to scanning"; a required update (build below the server minimum) makes
 * "Update now" the one primary; a station that needs a new pairing keeps "Set up again" as primary.
 */

const t = (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) =>
  translate('en', key, params);

function snapshot(overrides: Partial<StationSnapshot> = {}): StationSnapshot {
  return {
    phase: 'running',
    screen: { id: 'S11', shortName: null, provisional: false, seq: 1 },
    processingVisible: false,
    staffMode: true,
    identity: { deviceId: 'd', centerId: 'c', label: 'Front door' },
    config: DEFAULT_STATION_CONFIG,
    configReceivedAt: null,
    scanner: { mode: 'keyboard_wedge', baudRate: 9600 },
    serialSupported: false,
    readiness: {
      level: 'receiving',
      wire: 'ready',
      verified: false,
      lastScanAt: null,
      verifiedAt: null,
    },
    queue: { pending: 0, oldestPendingAt: null, sentKept: 0, rejected: 0 },
    storage: { persisted: true, usage: 1, quota: 2_000_000_000, suspectedPrivateMode: false },
    storageOk: true,
    storageWarning: 'none',
    online: true,
    lastHeartbeatOkAt: '2026-12-03T04:00:00.000Z',
    notConnected: false,
    clockOffsetS: 0,
    needsEnrolment: false,
    unsentAlert: false,
    roster: null,
    partialFrames: 0,
    outcomes: [],
    lastStaffTest: null,
    staffUser: { displayName: 'Nasrin Akter', canRemove: true },
    assisting: false,
    presentCount: 0,
    version: { current: '0.1.0', minSupported: '0.1.0', outdated: false },
    ...overrides,
  };
}

function fakeController() {
  return {
    staffTouch: vi.fn(),
    exitStaffMode: vi.fn(),
    startAssisting: vi.fn(),
    stopAssisting: vi.fn(),
    syncNow: vi.fn(),
    resendKept: vi.fn(async () => 0),
    refreshRoster: vi.fn(async () => undefined),
    diagnosticsText: vi.fn(() => 'diag'),
    deEnrol: vi.fn(async () => ({ ok: true, pending: 0 })),
    setScanner: vi.fn(async () => undefined),
    chooseSerialPort: vi.fn(async () => false),
    rePair: vi.fn(async () => ({ ok: true })),
  };
}

function fakeUpdater(view: Partial<UpdateView>): StationUpdater {
  const full: UpdateView = {
    supported: true,
    updateReady: false,
    required: false,
    applying: false,
    decision: { kind: 'none' },
    ...view,
  };
  return {
    subscribe: () => () => undefined,
    getView: () => full,
    staffUpdate: vi.fn(async () => ({ kind: 'none' }) as const),
    checkNow: vi.fn(async () => undefined),
  } as unknown as StationUpdater;
}

const primaries = (container: HTMLElement) => container.querySelectorAll('.stn-button-primary');

function renderPanel(snap: StationSnapshot, updater?: StationUpdater) {
  return render(
    <StaffPanel
      snapshot={snap}
      controller={fakeController() as never}
      locale="en"
      updater={updater}
    />,
  );
}

describe('TC-UX-003 UX-016 station staff panel with the update section: one primary button', () => {
  it('TC-UX-003 UX-016 no update waiting: the one primary is "Back to scanning"', () => {
    const { container, getByRole } = renderPanel(snapshot(), fakeUpdater({}));
    expect(primaries(container)).toHaveLength(1);
    expect(primaries(container)[0]).toHaveTextContent(t('stn.staff.exit'));
    expect(getByRole('button', { name: t('stn.update.check') })).not.toHaveClass(
      'stn-button-primary',
    );
  });

  it('TC-UX-003 UX-016 OPS-015 an optional update is secondary; "Back to scanning" stays primary', () => {
    const { container, getByRole } = renderPanel(snapshot(), fakeUpdater({ updateReady: true }));
    expect(primaries(container)).toHaveLength(1);
    expect(primaries(container)[0]).toHaveTextContent(t('stn.staff.exit'));
    const update = getByRole('button', { name: t('stn.update.now') });
    expect(update).toHaveClass('stn-button');
    expect(update).not.toHaveClass('stn-button-primary');
  });

  it('TC-UX-003 UX-016 NFR-094 a required update (outdated build) makes "Update now" the one primary', () => {
    const { container, getByRole } = renderPanel(
      snapshot({ version: { current: '0.1.0', minSupported: '0.2.0', outdated: true } }),
      fakeUpdater({ updateReady: true, required: true }),
    );
    expect(primaries(container)).toHaveLength(1);
    expect(primaries(container)[0]).toHaveTextContent(t('stn.update.now'));
    expect(getByRole('button', { name: t('stn.staff.exit') })).not.toHaveClass(
      'stn-button-primary',
    );
  });

  it('TC-UX-003 UX-016 outdated but no new build downloaded yet: "Back to scanning" stays primary', () => {
    const { container } = renderPanel(
      snapshot({ version: { current: '0.1.0', minSupported: '0.2.0', outdated: true } }),
      fakeUpdater({ updateReady: false, required: true }),
    );
    expect(primaries(container)).toHaveLength(1);
    expect(primaries(container)[0]).toHaveTextContent(t('stn.staff.exit'));
  });

  it('TC-UX-003 UX-016 a new pairing comes first: "Set up again" is the one primary even with a required update', () => {
    const { container } = renderPanel(
      snapshot({
        needsEnrolment: true,
        version: { current: '0.1.0', minSupported: '0.2.0', outdated: true },
      }),
      fakeUpdater({ updateReady: true, required: true }),
    );
    expect(primaries(container)).toHaveLength(1);
    expect(primaries(container)[0]).toHaveTextContent(t('stn.staff.repair'));
  });

  it('TC-UX-003 UX-016 unsupported update channel: one primary and a secondary reload button', () => {
    const { container, getByRole } = renderPanel(snapshot(), fakeUpdater({ supported: false }));
    expect(primaries(container)).toHaveLength(1);
    expect(getByRole('button', { name: t('stn.update.reload') })).not.toHaveClass(
      'stn-button-primary',
    );
  });
});
