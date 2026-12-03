import { inUpdateWindow } from '@bkl/contracts';
import type { StationSnapshot } from './controller.ts';

/**
 * Station updates (OPS-015, NFR-092, NFR-094; docs/ops/release/station-update-channel.md).
 *
 * The service worker downloads a new build in the background and waits (src/app/pwa.ts, prompt
 * mode). This module decides when the waiting build may take over:
 *
 *  - never while a scan is being processed or within QUIET_MS of the last scan (never mid-scan);
 *  - never while the staff panel is open (staff are working with the station);
 *  - an optional update only inside the update window (station_update_from / _to, outside operating
 *    hours) and only after the outbox is flushed (no unsent scans);
 *  - a required update (this build is below the server's minimum, NFR-094: the server refuses its
 *    scans anyway) as soon as the station is quiet, any time of day. Unsent scans are kept in the
 *    IndexedDB outbox, which the new build reads and sends with the same event ids (BR-ATT-017).
 *
 * Staff may also choose "Update now" in the staff panel: allowed outside the window, but an optional
 * update still flushes the outbox first.
 *
 * Updates reach stations without center action (NFR-092): the station asks the server for a newer
 * build every CHECK_INTERVAL_MS (a kiosk never navigates, so the browser would not check by itself)
 * and at once when it learns that it is outdated.
 */

/** No scan for this long before an update may be applied. */
export const QUIET_MS = 2 * 60_000;
/** How often the station asks for a newer build. */
export const CHECK_INTERVAL_MS = 30 * 60_000;
/** How often the policy is evaluated while an update waits. */
export const EVALUATE_INTERVAL_MS = 30_000;
/**
 * Applying reloads the page. If the page is still here after this long, the activation did not
 * happen (for example the waiting build was already taken over elsewhere): the station keeps running
 * the current build and the next evaluation tries again, instead of staying "updating" for ever.
 */
export const APPLY_TIMEOUT_MS = 60_000;

export type UpdateWaitReason =
  'not_running' | 'staff_mode' | 'in_flight' | 'recent_scan' | 'outside_window' | 'unsent_scans';

export type UpdateDecision =
  | { readonly kind: 'none' }
  | { readonly kind: 'wait'; readonly reason: UpdateWaitReason }
  | { readonly kind: 'apply'; readonly reason: 'required' | 'window' | 'staff' };

export interface UpdateInputs {
  readonly now: number;
  readonly timeZone: string;
  readonly window: { readonly from: string; readonly to: string };
  /** A newer build is downloaded and waiting. */
  readonly updateReady: boolean;
  /** This build is below the minimum supported version (NFR-094). */
  readonly required: boolean;
  readonly phase: StationSnapshot['phase'];
  readonly staffMode: boolean;
  readonly pendingScans: number;
  readonly inFlight: number;
  readonly lastScanAt: number | null;
}

function quiet(i: UpdateInputs): UpdateWaitReason | null {
  if (i.phase === 'booting') return 'not_running';
  if (i.inFlight > 0) return 'in_flight';
  if (i.lastScanAt !== null && i.now - i.lastScanAt < QUIET_MS) return 'recent_scan';
  return null;
}

/** Automatic decision, evaluated periodically while an update waits. */
export function decideAutomaticUpdate(i: UpdateInputs): UpdateDecision {
  if (!i.updateReady) return { kind: 'none' };
  if (i.staffMode) return { kind: 'wait', reason: 'staff_mode' };
  const busy = quiet(i);
  if (busy) return { kind: 'wait', reason: busy };
  if (i.required) return { kind: 'apply', reason: 'required' };
  if (!inUpdateWindow(i.now, i.timeZone, i.window.from, i.window.to)) {
    return { kind: 'wait', reason: 'outside_window' };
  }
  if (i.pendingScans > 0) return { kind: 'wait', reason: 'unsent_scans' };
  return { kind: 'apply', reason: 'window' };
}

/** Staff pressed "Update now" in the staff panel (staff mode is open by definition). */
export function decideStaffUpdate(i: UpdateInputs): UpdateDecision {
  if (!i.updateReady) return { kind: 'none' };
  if (i.phase === 'booting') return { kind: 'wait', reason: 'not_running' };
  if (i.inFlight > 0) return { kind: 'wait', reason: 'in_flight' };
  if (i.required) return { kind: 'apply', reason: 'required' };
  if (i.pendingScans > 0) return { kind: 'wait', reason: 'unsent_scans' };
  return { kind: 'apply', reason: 'staff' };
}

/** What the station needs from the service worker registration (src/app/pwa.ts). */
export interface UpdatePort {
  state(): { readonly supported: boolean; readonly updateReady: boolean };
  subscribe(listener: () => void): () => void;
  check(): Promise<boolean>;
  apply(): Promise<void>;
}

/** What the station needs from the controller. */
export interface UpdateSource {
  getSnapshot(): StationSnapshot;
  subscribe(listener: () => void): () => void;
  updateGate(): { readonly inFlight: number; readonly lastScanAt: number | null };
  flushOutbox(): Promise<number>;
}

export interface UpdateView {
  readonly supported: boolean;
  readonly updateReady: boolean;
  readonly required: boolean;
  readonly applying: boolean;
  /** Last automatic decision (for the staff panel and diagnostics). */
  readonly decision: UpdateDecision;
}

export type StaffUpdateResult =
  | { readonly kind: 'applying' }
  | { readonly kind: 'none' }
  | { readonly kind: 'wait'; readonly reason: UpdateWaitReason; readonly pending: number };

export class StationUpdater {
  private readonly listeners = new Set<() => void>();
  private view: UpdateView;
  private applying = false;
  private lastRequired = false;
  private evaluateTimer: ReturnType<typeof setInterval> | null = null;
  private checkTimer: ReturnType<typeof setInterval> | null = null;
  private readonly unsubscribers: (() => void)[] = [];
  private flushing = false;
  private lastFlushAt = Number.NEGATIVE_INFINITY;
  private applyTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly source: UpdateSource;
  private readonly port: UpdatePort;
  private readonly now: () => number;

  constructor(source: UpdateSource, port: UpdatePort, now: () => number = () => Date.now()) {
    this.source = source;
    this.port = port;
    this.now = now;
    this.view = this.buildView({ kind: 'none' });
  }

  start(): void {
    this.unsubscribers.push(
      this.port.subscribe(() => this.evaluate()),
      this.source.subscribe(() => this.onSnapshot()),
    );
    this.evaluateTimer = setInterval(() => this.evaluate(), EVALUATE_INTERVAL_MS);
    this.checkTimer = setInterval(() => void this.port.check(), CHECK_INTERVAL_MS);
    void this.port.check();
    this.evaluate();
  }

  stop(): void {
    for (const u of this.unsubscribers.splice(0)) u();
    if (this.evaluateTimer !== null) clearInterval(this.evaluateTimer);
    if (this.checkTimer !== null) clearInterval(this.checkTimer);
    if (this.applyTimer !== null) clearTimeout(this.applyTimer);
    this.evaluateTimer = null;
    this.checkTimer = null;
    this.applyTimer = null;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getView = (): UpdateView => this.view;

  private inputs(): UpdateInputs {
    const s = this.source.getSnapshot();
    const gate = this.source.updateGate();
    return {
      now: this.now(),
      timeZone: s.config.timeZone,
      window: s.config.updateWindow,
      updateReady: this.port.state().updateReady,
      required: s.version.outdated,
      phase: s.phase,
      staffMode: s.staffMode,
      pendingScans: s.queue.pending,
      inFlight: gate.inFlight,
      lastScanAt: gate.lastScanAt,
    };
  }

  private buildView(decision: UpdateDecision): UpdateView {
    const port = this.port.state();
    return {
      supported: port.supported,
      updateReady: port.updateReady,
      required: this.source.getSnapshot().version.outdated,
      applying: this.applying,
      decision,
    };
  }

  private publish(decision: UpdateDecision): void {
    const next = this.buildView(decision);
    const prev = this.view;
    if (
      prev.supported === next.supported &&
      prev.updateReady === next.updateReady &&
      prev.required === next.required &&
      prev.applying === next.applying &&
      JSON.stringify(prev.decision) === JSON.stringify(next.decision)
    ) {
      return;
    }
    this.view = next;
    for (const l of this.listeners) l();
  }

  private onSnapshot(): void {
    const required = this.source.getSnapshot().version.outdated;
    // Learned that this build is outdated: look for the newer build at once (NFR-092).
    if (required && !this.lastRequired) void this.port.check();
    this.lastRequired = required;
    this.evaluate();
  }

  /** Evaluate the automatic policy; applies the update when it is safe. */
  evaluate(): UpdateDecision {
    if (this.applying) return { kind: 'none' };
    const inputs = this.inputs();
    const decision = decideAutomaticUpdate(inputs);
    this.publish(decision);
    if (decision.kind === 'apply') void this.apply();
    else if (decision.kind === 'wait' && decision.reason === 'unsent_scans') void this.flush();
    return decision;
  }

  /** "Update now" from the staff panel. */
  async staffUpdate(): Promise<StaffUpdateResult> {
    if (this.applying) return { kind: 'applying' };
    let inputs = this.inputs();
    if (inputs.updateReady && !inputs.required && inputs.pendingScans > 0) {
      // Flush first: an optional update never leaves scans behind unsent.
      const pending = await this.source.flushOutbox();
      inputs = { ...this.inputs(), pendingScans: pending };
    }
    const decision = decideStaffUpdate(inputs);
    this.publish(decision);
    if (decision.kind === 'none') return { kind: 'none' };
    if (decision.kind === 'wait') {
      return { kind: 'wait', reason: decision.reason, pending: inputs.pendingScans };
    }
    await this.apply();
    return { kind: 'applying' };
  }

  /** Check the server for a newer build now (staff panel). */
  async checkNow(): Promise<void> {
    await this.port.check();
    this.evaluate();
  }

  /** Flush before an optional update, at most once per evaluation interval (no tight loop). */
  private async flush(): Promise<void> {
    if (this.flushing || this.now() - this.lastFlushAt < EVALUATE_INTERVAL_MS) return;
    this.flushing = true;
    this.lastFlushAt = this.now();
    try {
      await this.source.flushOutbox();
    } finally {
      this.flushing = false;
    }
  }

  private async apply(): Promise<void> {
    if (this.applying) return;
    this.applying = true;
    this.publish(this.view.decision);
    try {
      await this.port.apply();
    } catch {
      // Activation failed: the current build keeps running; the next evaluation tries again.
      this.applying = false;
      this.publish(this.view.decision);
      return;
    }
    // Normally the page reloads before this fires.
    if (this.applyTimer !== null) clearTimeout(this.applyTimer);
    this.applyTimer = setTimeout(() => {
      this.applyTimer = null;
      this.applying = false;
      this.publish(this.view.decision);
    }, APPLY_TIMEOUT_MS);
  }
}
