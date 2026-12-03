import {
  PROBLEM_CATALOGUE,
  type DisplayFamily,
  type ProblemFieldError,
  type ProblemSlug,
} from '@bkl/contracts';

/**
 * Application error carrying an RFC 9457 problem (API-002). Throw it from any layer; the global error
 * handler renders application/problem+json. Never put personal data in `detail`.
 */
export class AppError extends Error {
  override readonly name = 'AppError';
  readonly slug: ProblemSlug;
  readonly status: number;
  readonly detail: string | undefined;
  readonly code: string | undefined;
  readonly errors: ProblemFieldError[] | undefined;
  readonly display: { family: DisplayFamily } | undefined;
  readonly headers: Record<string, string> | undefined;

  constructor(
    slug: ProblemSlug,
    opts: {
      status?: number;
      detail?: string;
      code?: string;
      errors?: ProblemFieldError[];
      display?: { family: DisplayFamily };
      headers?: Record<string, string>;
      cause?: unknown;
    } = {},
  ) {
    super(opts.detail ?? PROBLEM_CATALOGUE[slug].title, { cause: opts.cause });
    this.slug = slug;
    this.status = opts.status ?? PROBLEM_CATALOGUE[slug].status;
    this.detail = opts.detail;
    this.code = opts.code;
    this.errors = opts.errors;
    this.display = opts.display;
    this.headers = opts.headers;
  }
}

export const isAppError = (e: unknown): e is AppError => e instanceof AppError;

export const badRequest = (detail?: string, errors?: ProblemFieldError[], code?: string) =>
  new AppError('validation-error', {
    status: 400,
    ...(detail ? { detail } : {}),
    ...(errors ? { errors } : {}),
    ...(code ? { code } : {}),
  });

export const unprocessable = (detail?: string, errors?: ProblemFieldError[], code?: string) =>
  new AppError('validation-error', {
    status: 422,
    ...(detail ? { detail } : {}),
    ...(errors ? { errors } : {}),
    ...(code ? { code } : {}),
  });

export const unauthenticated = (code?: string, detail?: string) =>
  new AppError('unauthenticated', { ...(code ? { code } : {}), ...(detail ? { detail } : {}) });

export const mfaRequired = (
  code: 'mfa_verification_required' | 'mfa_enrolment_required' | 'mfa_step_up_required',
) => new AppError('mfa-required', { code });

export const forbidden = (detail?: string, code?: string) =>
  new AppError('forbidden', { ...(detail ? { detail } : {}), ...(code ? { code } : {}) });

export const notFound = (detail?: string) => new AppError('not-found', detail ? { detail } : {});

export const conflict = (detail?: string, code?: string) =>
  new AppError('conflict', { ...(detail ? { detail } : {}), ...(code ? { code } : {}) });

export const rateLimited = (retryAfterSeconds: number, code?: string) =>
  new AppError('rate-limited', {
    headers: { 'retry-after': String(Math.max(1, Math.ceil(retryAfterSeconds))) },
    ...(code ? { code } : {}),
  });

/** Optimistic locking helper (FR-053): compare an expected version with the stored one. */
export function assertVersion(expected: number | undefined, actual: number): void {
  if (expected !== undefined && expected !== actual) {
    throw conflict(`Version mismatch: expected ${expected}, current ${actual}`, 'version_mismatch');
  }
}
