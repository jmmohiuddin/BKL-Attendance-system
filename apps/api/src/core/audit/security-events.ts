import type { FastifyBaseLogger } from 'fastify';

/**
 * Security event log (SEC-028, DOC-017, Track 19 section 13 "Security events to log and alert on").
 *
 * Every security-relevant audit entry is ALSO written, after its transaction commits, as one
 * structured log line `{ security_event, alert, ... }` so that a separate log service receives a copy
 * (Track 19 audit-integrity point 5) and the log pipeline can raise alerts. Lines carry ids, actions
 * and outcomes only: never names, codes, passwords or summaries (SEC-030, NFR-059).
 *
 * `alert: true` marks the events Track 19 says to alert on at every occurrence: lockouts, any access
 * denied for another center, break-glass use, changes to HQ admin / technical admin roles, device
 * enrolment, credential rotation or revocation, and audit-chain alerts. Threshold alerts (failed
 * sign-ins per account, large or out-of-hours exports, correction volume) are evaluated by the log
 * pipeline from the non-alert lines.
 */

/** Audit actions copied to the security event log. */
export const SECURITY_EVENT_ACTIONS: ReadonlySet<string> = new Set([
  'auth.sign_in_failed',
  'auth.account_locked',
  'auth.mfa_failed',
  'auth.mfa_enrolled',
  'auth.password_change_failed',
  'auth.password_changed',
  'break_glass.activated',
  'break_glass.revoked',
  'user.created',
  'user.role_granted',
  'user.role_ended',
  'user.deactivated',
  'device.enrolled',
  'device.credential_rotated',
  'device.revoked',
  'device.pairing_failed',
  'export.created',
  'export.downloaded',
  'audit.chain_alert',
]);

const ALWAYS_ALERT: ReadonlySet<string> = new Set([
  'auth.account_locked',
  'break_glass.activated',
  'break_glass.revoked',
  'device.enrolled',
  'device.credential_rotated',
  'device.revoked',
  'audit.chain_alert',
  'access.cross_center_denied',
]);

const PRIVILEGED_ROLES = new Set(['hq_admin', 'technical_admin']);

export interface SecurityEvent {
  action: string;
  actorType: string;
  actorId: string | null;
  objectType?: string | null;
  objectId?: string | null;
  centerId?: string | null;
  requestId?: string | null;
  /** Role named by a role change (alert when privileged). Never free text. */
  role?: string | null;
  /** Permission involved (cross-center denials). */
  permission?: string | null;
}

export function isSecurityEvent(action: string): boolean {
  return SECURITY_EVENT_ACTIONS.has(action);
}

export function securityEventAlerts(e: Pick<SecurityEvent, 'action' | 'role'>): boolean {
  if (ALWAYS_ALERT.has(e.action)) return true;
  return (
    (e.action === 'user.role_granted' || e.action === 'user.role_ended') &&
    typeof e.role === 'string' &&
    PRIVILEGED_ROLES.has(e.role)
  );
}

let sink: FastifyBaseLogger | null = null;

/** Set the logger that receives security event lines (the app's root logger; set by registerAuth). */
export function setSecurityEventLogger(logger: FastifyBaseLogger | null): void {
  sink = logger;
}

/** The log line of a security event: ids only (never summaries, names or codes). */
export function securityEventLine(e: SecurityEvent): Record<string, unknown> {
  const uuidOrNull = (v: string | null | undefined) =>
    typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : null;
  return {
    security_event: e.action,
    alert: securityEventAlerts(e),
    actor_type: e.actorType,
    actor_id: uuidOrNull(e.actorId),
    object_type: e.objectType ?? null,
    object_id: uuidOrNull(e.objectId),
    center_id: uuidOrNull(e.centerId),
    request_id: e.requestId ?? null,
    ...(e.role ? { role: e.role } : {}),
    ...(e.permission ? { permission: e.permission } : {}),
  };
}

/** Write one security event line (warn when it alerts, info otherwise). No-op without a sink. */
export function emitSecurityEvent(e: SecurityEvent, logger: FastifyBaseLogger | null = sink): void {
  if (!logger) return;
  const line = securityEventLine(e);
  if (line.alert) logger.warn(line, 'security event');
  else logger.info(line, 'security event');
}

/** Role named in an audit summary of a role change (for the privileged-role alert). */
export function roleFromSummary(summary: unknown): string | null {
  if (summary && typeof summary === 'object' && 'role' in summary) {
    const r = summary.role;
    return typeof r === 'string' && /^[a-z_]{1,40}$/.test(r) ? r : null;
  }
  return null;
}
