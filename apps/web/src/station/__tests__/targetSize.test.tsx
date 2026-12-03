import { translate } from '@bkl/contracts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { StaffSignInResult } from '../core/controller.ts';
import { AssistBar } from '../ui/AssistBar.tsx';
import { EnrolmentScreen } from '../ui/EnrolmentScreen.tsx';
import { StaffPanel } from '../ui/StaffPanel.tsx';
import { StaffSignInDialog } from '../ui/StaffSignInDialog.tsx';
import {
  fakeController,
  fakeUpdater,
  installStationStyles,
  lengthPx,
  rootTokens,
  snapshot,
} from './evidenceKit.ts';

/**
 * NFR-082 (TC-NFR-035) and UX-019 (TC-ACC-004), station side: every control on the station's
 * staff-facing pages (staff sign-in, staff panel in each state, enrolment, the assist bar and the
 * hidden staff corner) is at least 44 x 44 CSS px.
 *
 * jsdom has no layout engine, so this test does the part of layout that decides target size:
 * the real station stylesheets (tokens.css, base.css, station.css; the three StationApp.tsx
 * imports) are added to the document, jsdom's cascade picks the winning min-height / min-width /
 * height / width for each rendered control, and the test resolves the design tokens (var(--...))
 * and rem to CSS px at the browser default root size (base.css keeps html font-size at 100%).
 * A control that fills its row counts as full width: a button or field only with an explicit
 * width of 100%, a label row (non-replaced block) also with width auto.
 */

const MIN_TARGET_PX = 44;
const t = (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) =>
  translate('en', key, params);

let removeStyles: () => void = () => undefined;
const tokens = rootTokens();

beforeAll(() => {
  removeStyles = installStationStyles();
});
afterAll(() => removeStyles());

interface Measured {
  readonly label: string;
  readonly height: number | null;
  readonly width: number | null;
  readonly fullWidth: boolean;
}

function largest(...values: (number | null)[]): number | null {
  const nums = values.filter((v): v is number => v !== null);
  return nums.length > 0 ? Math.max(...nums) : null;
}

/** The element a pointer actually has to hit: a radio's target is its whole label row. */
function targetOf(el: Element): Element {
  if (el instanceof HTMLInputElement && (el.type === 'radio' || el.type === 'checkbox')) {
    return el.closest('label') ?? el;
  }
  return el;
}

function measure(el: Element): Measured {
  const target = targetOf(el);
  const cs = getComputedStyle(target);
  const height = largest(lengthPx(cs.minHeight, tokens), lengthPx(cs.height, tokens));
  const width = largest(lengthPx(cs.minWidth, tokens), lengthPx(cs.width, tokens));
  const blockLevel = cs.display === 'block' || cs.display === 'flex' || cs.display === 'grid';
  // Buttons and form fields keep their intrinsic width even when display is block: only an
  // explicit 100% width stretches them. A non-replaced box (the label row of a radio) stretches
  // with width auto.
  const intrinsic = target.matches('button, input, select, textarea');
  const autoWidth = cs.width === '' || cs.width === 'auto';
  const fullWidth = blockLevel && (cs.width === '100%' || (!intrinsic && autoWidth));
  const name =
    target.getAttribute('aria-label') ??
    (target.textContent ?? '').trim().slice(0, 40) ??
    target.tagName;
  return {
    label: `${target.tagName.toLowerCase()}.${target.className || '-'} "${name}"`,
    height,
    width,
    fullWidth,
  };
}

const CONTROLS = 'button, input, select, textarea, a[href], [role="button"]';

/** Asserts every control in `root` is >= 44 x 44 px; returns how many were checked. */
function expectTargets(root: HTMLElement): number {
  const controls = [...root.querySelectorAll(CONTROLS)];
  const failures = controls
    .map(measure)
    .filter(
      (m) =>
        m.height === null ||
        m.height < MIN_TARGET_PX ||
        (!m.fullWidth && (m.width === null || m.width < MIN_TARGET_PX)),
    );
  expect(failures).toEqual([]);
  return controls.length;
}

describe('NFR-082 station target size: the design tokens', () => {
  it('TC-NFR-035 NFR-082 --control-height resolves to 44 CSS px at the default root size', () => {
    expect(lengthPx('var(--control-height)', tokens)).toBe(44);
  });

  it('TC-NFR-035 NFR-082 the stylesheet gives .stn-button a 44 px minimum in both directions', () => {
    const button = document.createElement('button');
    button.className = 'stn-button';
    document.body.appendChild(button);
    try {
      const cs = getComputedStyle(button);
      expect(lengthPx(cs.minHeight, tokens)).toBe(44);
      expect(lengthPx(cs.minWidth, tokens)).toBe(44);
    } finally {
      button.remove();
    }
  });

  it('TC-NFR-035 NFR-082 the hidden staff corner (long press) is an 80 x 80 px area', () => {
    const corner = document.createElement('button');
    corner.className = 'stn-staff-corner';
    document.body.appendChild(corner);
    try {
      const cs = getComputedStyle(corner);
      expect(lengthPx(cs.width, tokens)).toBe(80);
      expect(lengthPx(cs.height, tokens)).toBe(80);
      expect(80).toBeGreaterThanOrEqual(MIN_TARGET_PX);
    } finally {
      corner.remove();
    }
  });

  it('TC-NFR-035 NFR-082 the checker does not treat a block-level button of auto width as full width', () => {
    const box = document.createElement('div');
    box.innerHTML = '<button style="display: block; min-height: 44px">x</button>';
    document.body.appendChild(box);
    try {
      expect(() => expectTargets(box)).toThrow();
    } finally {
      box.remove();
    }
  });

  it('TC-NFR-035 NFR-082 the checker itself rejects a control below 44 px', () => {
    const small = document.createElement('div');
    small.innerHTML = '<button style="min-height: 24px; min-width: 24px">x</button>';
    document.body.appendChild(small);
    try {
      expect(() => expectTargets(small)).toThrow();
    } finally {
      small.remove();
    }
  });
});

describe('NFR-082 UX-019 station staff-facing controls are at least 44 x 44 px', () => {
  it('TC-NFR-035 TC-ACC-004 NFR-082 UX-019 staff panel, normal state (every section, remove offered)', () => {
    const { container } = render(
      <StaffPanel
        snapshot={snapshot()}
        controller={fakeController() as never}
        locale="en"
        updater={fakeUpdater({ updateReady: true })}
      />,
    );
    expect(expectTargets(container)).toBeGreaterThanOrEqual(8);
  });

  it('TC-NFR-035 TC-ACC-004 NFR-082 UX-019 staff panel with Web Serial: scanner mode radios, port and baud controls', () => {
    const { container } = render(
      <StaffPanel
        snapshot={snapshot({
          serialSupported: true,
          scanner: { mode: 'web_serial', baudRate: 9600 },
        })}
        controller={fakeController() as never}
        locale="en"
        updater={fakeUpdater({ supported: false })}
      />,
    );
    expect(container.querySelectorAll('input[type="radio"]').length).toBeGreaterThanOrEqual(2);
    expect(expectTargets(container)).toBeGreaterThanOrEqual(8);
  });

  it('TC-NFR-035 TC-ACC-004 NFR-082 UX-019 staff panel: remove confirmation and diagnostics text', async () => {
    const controller = fakeController();
    const { container } = render(
      <StaffPanel snapshot={snapshot()} controller={controller as never} locale="en" />,
    );
    fireEvent.click(screen.getByRole('button', { name: t('stn.staff.deenrol') }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('stn.staff.diagnostics') }));
    });
    expect(container.querySelector('textarea.stn-diag')).not.toBeNull();
    expect(expectTargets(container)).toBeGreaterThanOrEqual(8);
  });

  it('TC-NFR-035 TC-ACC-004 NFR-082 UX-019 staff panel when the station must be paired again', () => {
    const { container } = render(
      <StaffPanel
        snapshot={snapshot({ needsEnrolment: true })}
        controller={fakeController() as never}
        locale="en"
      />,
    );
    expect(container.querySelector('input')).not.toBeNull();
    expect(expectTargets(container)).toBeGreaterThanOrEqual(5);
  });

  it('TC-NFR-035 TC-ACC-004 NFR-082 UX-019 staff sign-in dialog: password step and 6-digit code step', async () => {
    const onSignIn = async (): Promise<StaffSignInResult> => ({ kind: 'mfa' });
    const { container } = render(
      <StaffSignInDialog
        locale="en"
        onSignIn={onSignIn}
        onVerify={async () => ({ kind: 'ok' })}
        onClose={() => undefined}
      />,
    );
    expect(expectTargets(container)).toBe(4);
    fireEvent.change(screen.getByLabelText(t('auth.login_label')), {
      target: { value: 'teacher.one' },
    });
    fireEvent.change(screen.getByLabelText(t('auth.password_label')), {
      target: { value: 'correct horse battery' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('auth.submit') }));
    });
    expect(screen.getByRole('button', { name: t('auth.mfa_submit') })).toBeInTheDocument();
    expect(expectTargets(container)).toBeGreaterThanOrEqual(3);
  });

  it('TC-NFR-035 TC-ACC-004 NFR-082 UX-019 enrolment screen', () => {
    const { container } = render(
      <EnrolmentScreen locale="en" onEnrol={async () => ({ ok: true })} />,
    );
    expect(expectTargets(container)).toBeGreaterThanOrEqual(2);
  });

  it('TC-NFR-035 TC-ACC-004 NFR-082 UX-024 the assist bar shown over the child screen', () => {
    const { container } = render(
      <AssistBar
        locale="en"
        controller={{ stopAssisting: () => undefined, staffTouch: () => undefined }}
      />,
    );
    expect(expectTargets(container)).toBe(1);
  });
});
