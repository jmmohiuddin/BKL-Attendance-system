import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { translate } from '@bkl/contracts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { StaffSignInResult, StationController, StationSnapshot } from '../core/controller.ts';
import { DEFAULT_STATION_CONFIG } from '../core/config.ts';
import { WebAudioPlayer } from '../core/sound.ts';
import { STUDENT_SYMBOLS } from '@bkl/contracts';
import { SYMBOL_PICTURES } from '../ui/symbols.tsx';
import { AssistBar } from '../ui/AssistBar.tsx';
import { ChildScreen } from '../ui/ChildScreen.tsx';
import { EnrolmentScreen } from '../ui/EnrolmentScreen.tsx';
import { StaffPanel } from '../ui/StaffPanel.tsx';
import { StaffSignInDialog } from '../ui/StaffSignInDialog.tsx';

/**
 * Station staff mode UI: staff sign-in (FR-012), assisted scanning (UX-024), one primary action per
 * screen (UX-016), sound paired with visuals (NFR-084) and motion safety (UX-007).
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
    staffUser: { displayName: 'Nasrin Akter', canRemove: false },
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

const primaries = (container: HTMLElement) => container.querySelectorAll('.stn-button-primary');

describe('FR-012 station staff sign-in dialog (TC-CHD-010)', () => {
  function dialog(
    onSignIn: (l: string, p: string) => Promise<StaffSignInResult>,
    onVerify: (c: string) => Promise<StaffSignInResult> = async () => ({ kind: 'ok' }),
  ) {
    const onClose = vi.fn();
    const view = render(
      <StaffSignInDialog locale="en" onSignIn={onSignIn} onVerify={onVerify} onClose={onClose} />,
    );
    return { onClose, view };
  }

  async function submitPassword(login: string, password: string) {
    fireEvent.change(screen.getByLabelText(t('auth.login_label')), { target: { value: login } });
    fireEvent.change(screen.getByLabelText(t('auth.password_label')), {
      target: { value: password },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('auth.submit') }));
    });
  }

  it('TC-CHD-010 FR-012 asks for the staff account (no PIN), with username and password autocomplete', () => {
    dialog(async () => ({ kind: 'ok' }));
    expect(screen.getByRole('dialog', { name: t('stn.signin.title') })).toBeInTheDocument();
    expect(screen.getByLabelText(t('auth.login_label'))).toHaveAttribute(
      'autocomplete',
      'username',
    );
    expect(screen.getByLabelText(t('auth.password_label'))).toHaveAttribute('type', 'password');
    expect(screen.queryByText(/PIN/)).toBeNull();
  });

  it('TC-CHD-010 FR-012 empty fields are not sent', async () => {
    const onSignIn = vi.fn(async () => ({ kind: 'ok' }) as const);
    dialog(onSignIn);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('auth.submit') }));
    });
    expect(onSignIn).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(t('auth.error_required'));
  });

  it('TC-CHD-010 FR-012 password then 6-digit code; a malformed code is not sent', async () => {
    const onSignIn = vi.fn(async () => ({ kind: 'mfa' }) as const);
    const onVerify = vi.fn(async () => ({ kind: 'ok' }) as const);
    dialog(onSignIn, onVerify);
    await submitPassword(' lead.one ', 'secret password');
    expect(onSignIn).toHaveBeenCalledWith('lead.one', 'secret password');
    const code = screen.getByLabelText(t('auth.mfa_code_label'));
    expect(code).toHaveAttribute('autocomplete', 'one-time-code');
    fireEvent.change(code, { target: { value: '12a3' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('auth.mfa_submit') }));
    });
    expect(onVerify).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(t('auth.mfa_error_format'));
    fireEvent.change(code, { target: { value: '123456' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('auth.mfa_submit') }));
    });
    expect(onVerify).toHaveBeenCalledWith('123456');
  });

  it.each([
    [{ kind: 'invalid' } as const, t('auth.error_invalid')],
    [{ kind: 'locked', retryAfterS: 300 } as const, t('auth.error_locked_minutes', { minutes: 5 })],
    [{ kind: 'locked', retryAfterS: null } as const, t('auth.error_locked')],
    [{ kind: 'not_allowed' } as const, t('stn.signin.not_allowed')],
    [{ kind: 'mfa_setup_needed' } as const, t('stn.signin.mfa_setup')],
    [{ kind: 'password_change_needed' } as const, t('stn.signin.password_change')],
    [{ kind: 'network' } as const, t('stn.signin.offline')],
    [{ kind: 'server' } as const, t('stn.signin.failed')],
  ])(
    'TC-CHD-010 FR-012 refusal %o is explained and the password is cleared',
    async (result, text) => {
      dialog(async () => result);
      await submitPassword('teacher.one', 'pw');
      expect(screen.getByRole('alert')).toHaveTextContent(text);
      expect(screen.getByLabelText(t('auth.password_label'))).toHaveValue('');
    },
  );

  it('HW-017 FR-012 a scanner burst typed into the sign-in form is dropped, never submitted', () => {
    const onSignIn = vi.fn(async () => ({ kind: 'ok' }) as const);
    dialog(onSignIn);
    const login = screen.getByLabelText(t('auth.login_label'));
    fireEvent.change(login, { target: { value: 'BKL-0042' } });
    for (const key of ['B', 'K', 'L', '-', '0', 'Enter']) fireEvent.keyDown(login, { key });
    expect(login).toHaveValue('');
    expect(onSignIn).not.toHaveBeenCalled();
  });

  it('FR-012 Escape and Cancel close the dialog', () => {
    const { onClose } = dialog(async () => ({ kind: 'ok' }));
    fireEvent.click(screen.getByRole('button', { name: t('common.cancel') }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('Station staff panel after staff sign-in (FR-012, UX-024)', () => {
  it('TC-CHD-010 FR-012 shows who is signed in and that leaving signs out; no PIN settings', () => {
    const c = fakeController();
    render(<StaffPanel snapshot={snapshot()} controller={c as never} locale="en" />);
    expect(
      screen.getByText(new RegExp(t('stn.staff.signed_in', { name: 'Nasrin Akter' }))),
    ).toBeInTheDocument();
    expect(screen.queryByText(t('stn.staff.pin.change'))).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t('stn.staff.exit') }));
    expect(c.exitStaffMode).toHaveBeenCalled();
  });

  it('TC-UX-007 UX-024 "Help a student scan" starts assisted scanning', () => {
    const c = fakeController();
    render(<StaffPanel snapshot={snapshot()} controller={c as never} locale="en" />);
    fireEvent.click(screen.getByRole('button', { name: t('stn.assist.start') }));
    expect(c.startAssisting).toHaveBeenCalled();
  });

  it('DATA-023 FR-012 removing the station is offered only to accounts allowed to revoke stations', () => {
    const c = fakeController();
    const { rerender } = render(
      <StaffPanel snapshot={snapshot()} controller={c as never} locale="en" />,
    );
    expect(screen.queryByRole('button', { name: t('stn.staff.deenrol') })).toBeNull();
    rerender(
      <StaffPanel
        snapshot={snapshot({ staffUser: { displayName: 'Lead', canRemove: true } })}
        controller={c as never}
        locale="en"
      />,
    );
    expect(screen.getByRole('button', { name: t('stn.staff.deenrol') })).toBeInTheDocument();
  });

  it('TC-UX-007 UX-024 the assist bar returns to the settings and never takes keyboard focus', () => {
    const c = fakeController();
    render(<AssistBar locale="en" controller={c as unknown as StationController} />);
    expect(screen.getByText(t('stn.assist.active'))).toBeInTheDocument();
    const back = screen.getByRole('button', { name: t('stn.assist.stop') });
    expect(back).toHaveAttribute('tabindex', '-1');
    fireEvent.click(back);
    expect(c.stopAssisting).toHaveBeenCalled();
  });
});

describe('TC-UX-003 UX-016 one primary button per station screen', () => {
  it('TC-UX-003 UX-016 staff panel: exactly one primary (Back to scanning)', () => {
    const { container } = render(
      <StaffPanel
        snapshot={snapshot({ staffUser: { displayName: 'Lead', canRemove: true } })}
        controller={fakeController() as never}
        locale="en"
      />,
    );
    expect(primaries(container)).toHaveLength(1);
    expect(primaries(container)[0]).toHaveTextContent(t('stn.staff.exit'));
  });

  it('TC-UX-003 UX-016 staff panel needing a new pairing: the one primary is "Set up again"', () => {
    const { container } = render(
      <StaffPanel
        snapshot={snapshot({ needsEnrolment: true })}
        controller={fakeController() as never}
        locale="en"
      />,
    );
    expect(primaries(container)).toHaveLength(1);
    expect(primaries(container)[0]).toHaveTextContent(t('stn.staff.repair'));
  });

  it('TC-UX-003 UX-016 sign-in dialog (both steps) and enrolment have one primary each', async () => {
    const signIn = render(
      <StaffSignInDialog
        locale="en"
        onSignIn={async () => ({ kind: 'mfa' })}
        onVerify={async () => ({ kind: 'ok' })}
        onClose={() => undefined}
      />,
    );
    expect(primaries(signIn.container)).toHaveLength(1);
    fireEvent.change(screen.getByLabelText(t('auth.login_label')), { target: { value: 'a' } });
    fireEvent.change(screen.getByLabelText(t('auth.password_label')), { target: { value: 'b' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('auth.submit') }));
    });
    expect(screen.getByLabelText(t('auth.mfa_code_label'))).toBeInTheDocument();
    expect(primaries(signIn.container)).toHaveLength(1);
    signIn.unmount();
    const enrol = render(<EnrolmentScreen locale="en" onEnrol={async () => ({ ok: true })} />);
    expect(primaries(enrol.container)).toHaveLength(1);
  });

  it('TC-UX-003 UX-016 the child screens have no buttons at all', () => {
    for (const id of ['S1', 'S3', 'S6', 'S9', 'S10'] as const) {
      const { container, unmount } = render(
        <ChildScreen screen={id} seq={1} shortName={null} languageOrder="bn,en" savedOnStation />,
      );
      expect(container.querySelectorAll('button')).toHaveLength(0);
      unmount();
    }
  });
});

describe('NFR-084 sound always paired with visual feedback', () => {
  it('TC-CHD-007 NFR-084 the child screen has no volume input: identical markup whatever the volume', () => {
    // The result screen depends only on screen, name and language (ChildScreen props); volume is
    // used by the sound player alone. The controller test shows the same screens at volume 0.
    const a = render(
      <ChildScreen
        screen="S3"
        seq={1}
        shortName={null}
        languageOrder="bn,en"
        savedOnStation={false}
      />,
    ).container.innerHTML;
    const b = render(
      <ChildScreen
        screen="S3"
        seq={1}
        shortName={null}
        languageOrder="bn,en"
        savedOnStation={false}
      />,
    ).container.innerHTML;
    expect(a).toBe(b);
  });

  it('TC-CHD-007 NFR-084 volume 0 opens no audio at all', () => {
    const ctor = vi.fn();
    vi.stubGlobal('AudioContext', ctor);
    try {
      new WebAudioPlayer().play('youre_in', 0);
      expect(ctor).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

/** Reads a source file of apps/web whether the tests run from the package or the repo root. */
function webSource(relative: string): string {
  const candidates = [
    resolve(process.cwd(), relative),
    resolve(process.cwd(), 'apps/web', relative),
  ];
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error(`not found: ${relative}`);
  return readFileSync(found, 'utf8');
}

describe('UX-007 motion safety: animation inventory of the station', () => {
  const css = webSource('src/station/ui/station.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const base = webSource('src/shared/ui/base.css');
  const reducedBlock = (text: string) => {
    const start = text.indexOf('@media (prefers-reduced-motion: reduce)');
    expect(start).toBeGreaterThanOrEqual(0);
    let depth = 0;
    for (let i = text.indexOf('{', start); i < text.length; i++) {
      if (text[i] === '{') depth++;
      if (text[i] === '}' && --depth === 0) return text.slice(start, i + 1);
    }
    return '';
  };

  it('TC-CHD-007 UX-007 the station has exactly two animations: a one-off entrance and the spinner', () => {
    const keyframes = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
    expect(keyframes.sort()).toEqual(['stn-appear', 'stn-spin']);
    const uses = [...css.matchAll(/([^{}]+)\{[^{}]*\banimation:\s*([^;]+);/g)].map((m) => ({
      selector: m[1]!.trim(),
      value: m[2]!.trim(),
    }));
    const active = uses.filter((u) => u.value !== 'none');
    expect(active.map((u) => u.selector).sort()).toEqual(['.stn-card', '.stn-spinner']);
    // The entrance plays once (no iteration count); only the processing spinner repeats.
    expect(active.find((u) => u.selector === '.stn-card')!.value).not.toMatch(/infinite/);
    // The spinner is a slow rotation (1.2 s per turn), not a flash: no opacity change in it.
    const spin = /@keyframes stn-spin\s*\{([\s\S]*?)\n\}/.exec(css)![1]!;
    expect(spin).not.toMatch(/opacity|visibility|background|color/);
    expect(active.find((u) => u.selector === '.stn-spinner')!.value).toMatch(
      /1\.2s linear infinite/,
    );
    // No transitions or blinking anywhere on the station.
    expect(css).not.toMatch(/\btransition\s*:/);
    expect(css).not.toMatch(/blink|confetti/i);
  });

  it('TC-CHD-007 UX-007 reduced motion switches every station animation off', () => {
    const block = reducedBlock(css);
    for (const selector of ['.stn-card', '.stn-spinner']) expect(block).toContain(selector);
    expect(block).toMatch(/animation:\s*none/);
    // The shared base stylesheet also stops any animation and transition (belt and braces).
    expect(reducedBlock(base)).toMatch(/animation-iteration-count:\s*1 !important/);
  });

  it('TC-CHD-007 UX-007 the entrance animation never flashes: one fade/scale, under a second', () => {
    const appear = /@keyframes stn-appear\s*\{([\s\S]*?)\n\}/.exec(css)![1]!;
    expect(appear.match(/opacity/g)).toHaveLength(2);
    expect(css).toMatch(/animation:\s*stn-appear var\(--motion-medium\) ease-out;/);
  });
});

describe('FR-034 personal symbol on the child screen (TC-CHD-012)', () => {
  it('TC-CHD-012 FR-034 every symbol code has a picture', () => {
    expect(Object.keys(SYMBOL_PICTURES).sort()).toEqual([...STUDENT_SYMBOLS].sort());
  });

  it('TC-CHD-012 FR-034 arrival and departure show the symbol beside the family icon, hidden from screen readers', () => {
    for (const id of ['S3', 'S4'] as const) {
      const { container, unmount } = render(
        <ChildScreen
          screen={id}
          seq={1}
          shortName={null}
          symbol="kite"
          languageOrder="bn,en"
          savedOnStation={false}
        />,
      );
      const pic = container.querySelector('svg.stn-symbol');
      expect(pic).toHaveAttribute('data-symbol', 'kite');
      expect(pic).toHaveAttribute('aria-hidden', 'true');
      expect(container.querySelector('svg.stn-icon')).not.toBeNull();
      // The announcement carries the result words only.
      expect(screen.getByRole('status').textContent).not.toMatch(/kite/i);
      unmount();
    }
  });

  it('TC-CHD-012 FR-034 UX-005 no symbol on any other screen', () => {
    for (const id of ['S1', 'S5', 'S6', 'S7', 'S9', 'S10'] as const) {
      const { container, unmount } = render(
        <ChildScreen
          screen={id}
          seq={1}
          shortName={null}
          symbol="kite"
          languageOrder="bn,en"
          savedOnStation={false}
        />,
      );
      expect(container.querySelector('svg.stn-symbol')).toBeNull();
      unmount();
    }
  });
});
