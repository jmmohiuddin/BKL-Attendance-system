import { translate } from '@bkl/contracts';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { StationController, StationSnapshot } from '../core/controller.ts';
import { DEFAULT_STATION_CONFIG } from '../core/config.ts';
import { ChildScreen, FAMILY_COLOURS } from '../ui/ChildScreen.tsx';
import { EnrolmentScreen } from '../ui/EnrolmentScreen.tsx';
import { StaffPanel } from '../ui/StaffPanel.tsx';
import { FAMILY_ICON } from '../ui/icons.tsx';

describe('Child screen (FR-031..FR-035, UX-001..UX-009)', () => {
  it('TC-CHD-001 / FR-107: Ready shows Bangla first, then English, with lang attributes', () => {
    render(
      <ChildScreen
        screen="S1"
        seq={1}
        shortName={null}
        languageOrder="bn,en"
        savedOnStation={false}
      />,
    );
    const bn = screen.getByText(translate('bn', 'stn.s1.ready'));
    const en = screen.getByText(translate('en', 'stn.s1.ready'));
    expect(bn).toHaveAttribute('lang', 'bn');
    expect(en).toHaveAttribute('lang', 'en');
    expect(bn.compareDocumentPosition(en) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('TC-CHD-002 / WCAG 1.4.1: each family has its own colour, an icon and text', () => {
    const cases = [
      ['S3', 'youre_in', 'stn.s3.arrival'],
      ['S4', 'goodbye', 'stn.s4.departure'],
      ['S5', 'already_done', 'stn.s5.already'],
      ['S6', 'ask_teacher', 'stn.s6.ask'],
      ['S9', 'not_saved', 'stn.s9.notsaved'],
    ] as const;
    for (const [id, family, key] of cases) {
      const { container, unmount } = render(
        <ChildScreen
          screen={id}
          seq={1}
          shortName={null}
          languageOrder="bn,en"
          savedOnStation={false}
        />,
      );
      const main = container.querySelector('main')!;
      expect(main).toHaveAttribute('data-family', family);
      expect(main.querySelector('svg.stn-icon')).not.toBeNull();
      expect(within(main).getByText(translate('en', key))).toBeInTheDocument();
      unmount();
    }
  });

  it('TC-CHD-002 UX-002 UX-003 UX-030 DOC-010 s.5: each result family shows its own literal picture', () => {
    const cases = [
      ['S3', 'door-with-tick'],
      ['S4', 'door-with-waving-hand'],
      ['S5', 'tick-with-clock-badge'],
      ['S6', 'teacher-figure'],
      ['S7', 'teacher-figure'],
      ['S10', 'teacher-figure'],
      ['S9', 'information-mark'],
    ] as const;
    const drawings = new Map<string, string>();
    for (const [id, icon] of cases) {
      const { container, unmount } = render(
        <ChildScreen
          screen={id}
          seq={1}
          shortName={null}
          languageOrder="bn,en"
          savedOnStation={false}
        />,
      );
      const svg = container.querySelector('svg.stn-icon')!;
      expect(svg).toHaveAttribute('data-icon', icon);
      // Single colour, hidden from assistive technology (the words carry the meaning).
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('focusable', 'false');
      const colours = [...svg.querySelectorAll('[stroke],[fill]')]
        .flatMap((el) => [el.getAttribute('stroke'), el.getAttribute('fill')])
        .filter((c): c is string => c !== null && c !== 'none');
      expect(new Set(colours)).toEqual(new Set(['currentColor']));
      drawings.set(icon, svg.innerHTML);
      unmount();
    }
    // Arrival and departure differ in picture, not only colour (UX-002); every picture is distinct.
    expect(drawings.get('door-with-tick')).not.toBe(drawings.get('door-with-waving-hand'));
    expect(new Set(drawings.values()).size).toBe(drawings.size);
    expect(new Set(Object.values(FAMILY_ICON)).size).toBe(Object.keys(FAMILY_ICON).length);
  });

  it('TC-CHD-008 / UX-009: attention families use amber tokens, never the danger red', () => {
    expect(FAMILY_COLOURS.ask_teacher.fg).toBe('--color-attention');
    expect(FAMILY_COLOURS.not_saved.fg).toBe('--color-attention');
    expect(JSON.stringify(FAMILY_COLOURS)).not.toContain('danger');
    const { container } = render(
      <ChildScreen
        screen="S9"
        seq={1}
        shortName={null}
        languageOrder="bn,en"
        savedOnStation={false}
      />,
    );
    expect(container.querySelector('main')!.getAttribute('style')).toContain('--color-attention');
  });

  it('TC-CHD-012 / FR-032: the short name appears on arrival only when passed, never on other screens', () => {
    const { rerender } = render(
      <ChildScreen
        screen="S3"
        seq={1}
        shortName="Rafi"
        languageOrder="bn,en"
        savedOnStation={false}
      />,
    );
    expect(screen.getByText('Rafi')).toBeInTheDocument();
    rerender(
      <ChildScreen
        screen="S6"
        seq={2}
        shortName="Rafi"
        languageOrder="bn,en"
        savedOnStation={false}
      />,
    );
    expect(screen.queryByText('Rafi')).toBeNull();
  });

  it('TC-BR-005 / UX-005: no counts on the child screen; the saved-on-station mark has no number', () => {
    render(
      <ChildScreen screen="S1" seq={1} shortName={null} languageOrder="en,bn" savedOnStation />,
    );
    const mark = screen.getByRole('img', {
      name: translate('en', 'stn.indicator.saved_on_station'),
    });
    expect(mark.textContent).toBe('');
    expect(document.body.textContent).not.toMatch(/\d/);
  });

  it('WCAG 4.1.3: each result is announced once in a polite live region', () => {
    render(
      <ChildScreen
        screen="S4"
        seq={3}
        shortName={null}
        languageOrder="bn,en"
        savedOnStation={false}
      />,
    );
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status.textContent).toContain(translate('en', 'stn.s4.departure'));
  });

  it('UX-006 / FR-032: the short name is shown but never spoken through the live region', () => {
    render(
      <ChildScreen
        screen="S3"
        seq={4}
        shortName="Rafi"
        languageOrder="bn,en"
        savedOnStation={false}
      />,
    );
    expect(screen.getByText('Rafi')).toBeInTheDocument();
    const status = screen.getByRole('status');
    expect(status.textContent).toContain(translate('en', 'stn.s3.arrival'));
    expect(status.textContent).not.toContain('Rafi');
  });
});

describe('Enrolment screen (FR-078, WP-D3)', () => {
  it('checks the PIN twice and passes the code and PIN to enrolment', async () => {
    const onEnrol = vi.fn(async () => ({ ok: true as const }));
    render(<EnrolmentScreen locale="en" onEnrol={onEnrol} />);
    fireEvent.change(screen.getByLabelText(translate('en', 'stn.enrol.code')), {
      target: { value: '1234-5678-9012' },
    });
    fireEvent.change(screen.getByLabelText(translate('en', 'stn.enrol.pin')), {
      target: { value: '482913' },
    });
    fireEvent.change(screen.getByLabelText(translate('en', 'stn.enrol.pin_again')), {
      target: { value: '482910' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: translate('en', 'stn.enrol.submit') }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent(
      translate('en', 'stn.enrol.err.pin_mismatch'),
    );
    fireEvent.change(screen.getByLabelText(translate('en', 'stn.enrol.pin_again')), {
      target: { value: '482913' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: translate('en', 'stn.enrol.submit') }));
    });
    expect(onEnrol).toHaveBeenCalledWith('1234-5678-9012', '482913');
  });

  it('HW-017: a scanner burst typed into a field is discarded, not submitted', () => {
    const onEnrol = vi.fn(async () => ({ ok: true as const }));
    let t = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (t += 5));
    render(<EnrolmentScreen locale="en" onEnrol={onEnrol} />);
    const code = screen.getByLabelText(translate('en', 'stn.enrol.code'));
    fireEvent.change(code, { target: { value: 'BKL-0042' } });
    for (const key of ['B', 'K', 'L', '-', '0', 'Enter']) fireEvent.keyDown(code, { key });
    expect(code).toHaveValue('');
    expect(onEnrol).not.toHaveBeenCalled();
  });
});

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
      lastScanAt: Date.parse('2026-12-03T04:00:00.000Z'),
      verifiedAt: null,
    },
    queue: { pending: 4, oldestPendingAt: '2026-12-03T03:00:00.000Z', sentKept: 9, rejected: 0 },
    storage: { persisted: false, usage: 1, quota: 2_000_000_000, suspectedPrivateMode: false },
    storageOk: true,
    storageWarning: 'not_persisted',
    online: false,
    lastHeartbeatOkAt: null,
    notConnected: true,
    clockOffsetS: null,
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

const deEnrol = vi.fn(async () => ({ ok: false, pending: 4 }));
const fakeController = {
  staffTouch: vi.fn(),
  exitStaffMode: vi.fn(),
  syncNow: vi.fn(),
  resendKept: vi.fn(async () => 0),
  refreshRoster: vi.fn(async () => undefined),
  diagnosticsText: vi.fn(() => 'diag'),
  deEnrol,
  setScanner: vi.fn(async () => undefined),
  chooseSerialPort: vi.fn(async () => false),
  startAssisting: vi.fn(),
  stopAssisting: vi.fn(),
} as unknown as StationController;

describe('Station staff panel (FR-012, FR-080, NFR-027, NFR-091, WP-D3)', () => {
  it('TC-STF-006 / BR-ATT-020: keyboard mode says "ready to receive" and last scan, never connected', () => {
    render(<StaffPanel snapshot={snapshot()} controller={fakeController} locale="en" />);
    expect(screen.getByText(translate('en', 'stn.staff.readiness.receiving'))).toBeInTheDocument();
    expect(screen.getByText(/Last scan received/)).toBeInTheDocument();
    expect(screen.queryByText(translate('en', 'stn.staff.readiness.connected'))).toBeNull();
    expect(
      screen.getByText(translate('en', 'stn.staff.readiness.not_verified')),
    ).toBeInTheDocument();
  });

  it('NFR-027 / NFR-091 / UX-011: queue count, persistence warning and Not connected checklist', () => {
    render(<StaffPanel snapshot={snapshot()} controller={fakeController} locale="en" />);
    expect(screen.getByText(translate('en', 'stf.offline.queue', { n: 4 }))).toBeInTheDocument();
    expect(
      screen.getByText(translate('en', 'stn.staff.storage.not_persisted')),
    ).toBeInTheDocument();
    expect(screen.getByText(translate('en', 'stf.readiness.not_connected'))).toBeInTheDocument();
    expect(screen.getAllByText(translate('en', 'stn.s11.staff', {})).length).toBeGreaterThan(0);
  });

  it('DATA-023: removing a station always asks first and warns about unsent scans', async () => {
    render(<StaffPanel snapshot={snapshot()} controller={fakeController} locale="en" />);
    fireEvent.click(screen.getByRole('button', { name: translate('en', 'stn.staff.deenrol') }));
    expect(deEnrol).not.toHaveBeenCalled();
    expect(
      screen.getByText(translate('en', 'stn.staff.deenrol.confirm', { n: 4 })),
    ).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: translate('en', 'common.confirm') }));
    });
    expect(deEnrol).toHaveBeenCalledWith(4);
  });
});
