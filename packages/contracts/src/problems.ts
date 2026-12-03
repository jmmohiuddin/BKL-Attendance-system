import { z } from 'zod';
import { DISPLAY_FAMILIES } from './enums.ts';

/**
 * RFC 9457 problem catalogue (API-002, DOC-015 §14, IMP-005). The `type` member of every problem is
 * `<BASE_URL>/problems/<slug>`. Titles are stable English strings; clients localise by slug.
 */
export const PROBLEM_CATALOGUE = {
  'validation-error': {
    status: 400,
    title: 'The request is not valid',
    action: 'Fix the input and try again.',
  },
  'unknown-credential': {
    status: 422,
    title: 'Code not recognised',
    action: 'Station: show the Ask-teacher family.',
  },
  'idempotency-key-required': {
    status: 400,
    title: 'Idempotency-Key header is required',
    action: 'Client bug: always send the event ID as Idempotency-Key.',
  },
  'idempotency-key-mismatch': {
    status: 422,
    title: 'Idempotency-Key was already used with a different payload',
    action: 'Alert: never reuse an event ID for different content.',
  },
  'request-in-progress': {
    status: 409,
    title: 'The original request is still being processed',
    action: 'Retry later with the same key.',
  },
  unauthenticated: {
    status: 401,
    title: 'Sign-in required',
    action: 'Sign in again (staff) or re-enrol (station).',
  },
  'mfa-required': {
    status: 401,
    title: 'Second-factor verification required',
    action: 'Complete MFA verification or enrolment.',
  },
  forbidden: {
    status: 403,
    title: 'You do not have permission for this action',
    action: 'None.',
  },
  'not-found': {
    status: 404,
    title: 'Not found',
    action: 'None.',
  },
  conflict: {
    status: 409,
    title: 'The resource was changed or is in a conflicting state',
    action: 'Reload and try again.',
  },
  'period-locked': {
    status: 409,
    title: 'The reporting period is locked',
    action: 'Request approval for a change after reporting.',
  },
  'rate-limited': {
    status: 429,
    title: 'Too many requests',
    action: 'Back off and retry after the Retry-After interval.',
  },
  'payload-too-large': {
    status: 413,
    title: 'The request body is too large',
    action: 'Send a smaller request.',
  },
  'unsupported-media-type': {
    status: 415,
    title: 'Unsupported content type',
    action: 'Send application/json.',
  },
  'method-not-allowed': {
    status: 405,
    title: 'Method not allowed',
    action: 'None.',
  },
  'station-outdated': {
    status: 426,
    title: 'This station version is no longer supported',
    action: 'Station: keep the scans queued, apply the update, then send them (NFR-094).',
  },
  'server-error': {
    status: 500,
    title: 'Something went wrong on the server',
    action: 'Retry with backoff using the same key.',
  },
  'service-unavailable': {
    status: 503,
    title: 'The service is temporarily unavailable',
    action: 'Retry with backoff using the same key.',
  },
} as const satisfies Record<string, { status: number; title: string; action: string }>;

export type ProblemSlug = keyof typeof PROBLEM_CATALOGUE;
export const PROBLEM_SLUGS = Object.keys(PROBLEM_CATALOGUE) as ProblemSlug[];

export const problemFieldErrorSchema = z.object({
  path: z.string(),
  message: z.string(),
  /** Machine-readable reason for the field (e.g. password policy rule), when available. */
  code: z.string().optional(),
});
export type ProblemFieldError = z.infer<typeof problemFieldErrorSchema>;

/** application/problem+json body as produced by the API. */
export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  instance: z.string().optional(),
  request_id: z.string(),
  /** Machine-readable sub-code, e.g. 'idle_timeout', 'csrf', 'account_locked'. */
  code: z.string().optional(),
  errors: z.array(problemFieldErrorSchema).optional(),
  display: z.object({ family: z.enum(DISPLAY_FAMILIES) }).optional(),
});
export type Problem = z.infer<typeof problemSchema>;

export const PROBLEM_CONTENT_TYPE = 'application/problem+json';
