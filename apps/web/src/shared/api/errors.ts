import {
  PROBLEM_CATALOGUE,
  PROBLEM_CONTENT_TYPE,
  problemSchema,
  type MessageKey,
  type Problem,
  type ProblemFieldError,
  problemMessageKey,
} from '@bkl/contracts';

/**
 * Typed API errors (IMP-005, RFC 9457). Screens show `messageKey` (plain words, UX-028) and, for
 * support, the `requestId`. Field errors map to inline messages next to fields (DOC-010 §21).
 */
export abstract class ApiError extends Error {
  abstract readonly kind: 'problem' | 'network' | 'invalid-response' | 'aborted';
  /** Catalogue key explaining what happened and what to do. */
  abstract readonly messageKey: MessageKey;
}

/** The server answered with an error status (problem+json or not). */
export class ProblemError extends ApiError {
  readonly kind = 'problem' as const;
  readonly status: number;
  /** Problem slug from the `type` URI (`/problems/<slug>`), e.g. 'conflict'. */
  readonly slug: string;
  readonly title: string;
  readonly detail: string | undefined;
  readonly code: string | undefined;
  readonly requestId: string | undefined;
  readonly fieldErrors: readonly ProblemFieldError[];
  readonly displayFamily: string | undefined;
  /** Seconds from a Retry-After header (429/503), if any. */
  readonly retryAfterS: number | undefined;
  readonly messageKey: MessageKey;

  constructor(init: {
    status: number;
    slug: string;
    title: string;
    detail?: string | undefined;
    code?: string | undefined;
    requestId?: string | undefined;
    fieldErrors?: readonly ProblemFieldError[] | undefined;
    displayFamily?: string | undefined;
    retryAfterS?: number | undefined;
  }) {
    super(`${init.status} ${init.slug}: ${init.title}`);
    this.name = 'ProblemError';
    this.status = init.status;
    this.slug = init.slug;
    this.title = init.title;
    this.detail = init.detail;
    this.code = init.code;
    this.requestId = init.requestId;
    this.fieldErrors = init.fieldErrors ?? [];
    this.displayFamily = init.displayFamily;
    this.retryAfterS = init.retryAfterS;
    this.messageKey = problemMessageKey(init.slug);
  }

  /** First error message for a field path such as 'body.login' or 'login'. */
  fieldError(path: string): string | undefined {
    return this.fieldErrors.find((e) => e.path === path || e.path.endsWith(`.${path}`))?.message;
  }
}

/** The request never reached the server or the connection dropped. */
export class NetworkError extends ApiError {
  readonly kind = 'network' as const;
  readonly messageKey: MessageKey = 'err.network';
  constructor(cause?: unknown) {
    super('Network request failed', { cause });
    this.name = 'NetworkError';
  }
}

/** The server answered 2xx but the body did not match the contract. */
export class InvalidResponseError extends ApiError {
  readonly kind = 'invalid-response' as const;
  readonly messageKey: MessageKey = 'err.invalid-response';
  readonly status: number;
  constructor(status: number, cause?: unknown) {
    super(`Response did not match the expected schema (HTTP ${status})`, { cause });
    this.name = 'InvalidResponseError';
    this.status = status;
  }
}

/** The caller aborted the request (component unmounted, new search typed…). */
export class AbortedError extends ApiError {
  readonly kind = 'aborted' as const;
  readonly messageKey: MessageKey = 'err.unknown';
  constructor() {
    super('Request aborted');
    this.name = 'AbortedError';
  }
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError;
}

export function isProblem(e: unknown, slug?: string): e is ProblemError {
  return e instanceof ProblemError && (slug === undefined || e.slug === slug);
}

/** Slug from a problem `type` URI: 'https://x/problems/conflict' -> 'conflict'. */
export function slugFromType(type: string): string | undefined {
  const m = /\/problems\/([a-z0-9-]+)\/?$/i.exec(type);
  return m?.[1]?.toLowerCase();
}

/** Fallback slug when the server did not send a problem body (proxy pages, HTML 502 …). */
export function slugForStatus(status: number): string {
  switch (status) {
    case 400:
    case 422:
      return 'validation-error';
    case 401:
      return 'unauthenticated';
    case 403:
      return 'forbidden';
    case 404:
      return 'not-found';
    case 405:
      return 'method-not-allowed';
    case 409:
      return 'conflict';
    case 413:
      return 'payload-too-large';
    case 415:
      return 'unsupported-media-type';
    case 429:
      return 'rate-limited';
    case 502:
    case 503:
    case 504:
      return 'service-unavailable';
    default:
      return 'server-error';
  }
}

/** Parse a Retry-After header (delta-seconds or HTTP-date) into seconds. */
export function parseRetryAfter(
  value: string | null,
  now: number = Date.now(),
): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) return undefined;
  return Math.max(0, Math.ceil((at - now) / 1000));
}

/**
 * Build a ProblemError from an error Response. Never throws: malformed bodies fall back to the
 * status-derived slug so screens always have a plain-language message.
 */
export async function problemFromResponse(res: Response): Promise<ProblemError> {
  const retryAfterS = parseRetryAfter(res.headers.get('Retry-After'));
  const contentType = res.headers.get('Content-Type') ?? '';
  let body: unknown;
  if (contentType.includes(PROBLEM_CONTENT_TYPE) || contentType.includes('application/json')) {
    try {
      body = await res.json();
    } catch {
      body = undefined;
    }
  }
  const parsed = problemSchema.safeParse(body);
  if (parsed.success) {
    const p: Problem = parsed.data;
    const slug = slugFromType(p.type) ?? slugForStatus(res.status);
    return new ProblemError({
      status: res.status,
      slug,
      title: p.title,
      detail: p.detail,
      code: p.code,
      requestId: p.request_id,
      fieldErrors: p.errors,
      displayFamily: p.display?.family,
      retryAfterS,
    });
  }
  const slug = slugForStatus(res.status);
  const known = (PROBLEM_CATALOGUE as Record<string, { title: string }>)[slug];
  return new ProblemError({
    status: res.status,
    slug,
    title: known?.title ?? res.statusText,
    requestId: res.headers.get('X-Request-Id') ?? undefined,
    retryAfterS,
  });
}
