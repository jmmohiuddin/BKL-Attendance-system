import type { z } from 'zod';
import {
  AbortedError,
  InvalidResponseError,
  NetworkError,
  type ProblemError,
  problemFromResponse,
} from './errors.ts';

/**
 * Staff API client (INTEGRATION_CONTRACTS §2-3, IMP-006).
 *
 *  - Base path /api/v1, same origin, cookies always sent (`credentials: 'include'`).
 *  - Every non-GET request carries `X-CSRF-Token` = Me.csrf_token (double-submit, IMP-006).
 *  - Errors are RFC 9457 problems parsed into typed errors (errors.ts).
 *  - 401 `unauthenticated` (session ended, idle timeout…) calls the registered handler, which sends
 *    the user to sign-in; 401 `mfa-required` calls the MFA handler.
 *  - Idempotent GETs are retried on network failure, 429 and 502/503/504 with exponential backoff.
 *
 * Station requests do NOT use this client (they use a device bearer credential, no cookie).
 */

export const API_BASE = '/api/v1';

type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];
export type Query = Readonly<Record<string, QueryValue>>;

export interface RequestOptions<S extends z.ZodType | undefined = undefined> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD';
  query?: Query;
  /** JSON body (serialised) or a FormData/Blob passed as-is. */
  body?: unknown;
  headers?: Readonly<Record<string, string>>;
  /** Response schema; when given the parsed result is validated and typed. */
  schema?: S;
  signal?: AbortSignal;
  /** Retries for idempotent GETs (default 2). Ignored for other methods. */
  retries?: number;
  /** Do not redirect to sign-in on 401 (used by the auth flow itself). */
  skipAuthRedirect?: boolean;
}

export interface ClientHooks {
  onUnauthenticated?: (error: ProblemError) => void;
  onMfaRequired?: (error: ProblemError) => void;
}

interface ClientState {
  csrfToken: string | null;
  hooks: ClientHooks;
  fetchImpl: typeof fetch;
  sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  random: () => number;
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new AbortedError());
      return;
    }
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new AbortedError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

const state: ClientState = {
  csrfToken: null,
  hooks: {},
  fetchImpl: (...args) => globalThis.fetch(...args),
  sleep: defaultSleep,
  random: Math.random,
};

/** Set (or clear) the CSRF token of the current staff session. */
export function setCsrfToken(token: string | null): void {
  state.csrfToken = token;
}

export function getCsrfToken(): string | null {
  return state.csrfToken;
}

/** Register global handlers (AuthProvider). Returns an unregister function. */
export function setClientHooks(hooks: ClientHooks): () => void {
  state.hooks = hooks;
  return () => {
    if (state.hooks === hooks) state.hooks = {};
  };
}

/** Test seam: replace fetch / sleep / random. Returns a restore function. */
export function configureClientForTests(
  overrides: Partial<Pick<ClientState, 'fetchImpl' | 'sleep' | 'random'>>,
): () => void {
  const prev = { fetchImpl: state.fetchImpl, sleep: state.sleep, random: state.random };
  Object.assign(state, overrides);
  return () => {
    Object.assign(state, prev);
  };
}

/** Build '/api/v1/path?x=1&y=a&y=b' (null/undefined values are skipped). */
export function buildUrl(path: string, query?: Query): string {
  const base = path.startsWith('/api/')
    ? path
    : `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
  if (!query) return base;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const v of value as readonly (string | number)[]) params.append(key, String(v));
    } else {
      params.append(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 10_000;

/** Backoff for attempt n (0-based): 300 ms · 2^n with ±20 % jitter, or Retry-After when given. */
export function retryDelayMs(
  attempt: number,
  retryAfterS: number | undefined,
  random: () => number = Math.random,
): number {
  if (retryAfterS !== undefined) return Math.min(retryAfterS * 1000, MAX_RETRY_DELAY_MS);
  const base = 300 * 2 ** attempt;
  const jitter = base * 0.2 * (random() * 2 - 1);
  return Math.min(Math.round(base + jitter), MAX_RETRY_DELAY_MS);
}

function isBodyInit(body: unknown): body is FormData | Blob | URLSearchParams | ArrayBuffer {
  return (
    (typeof FormData !== 'undefined' && body instanceof FormData) ||
    (typeof Blob !== 'undefined' && body instanceof Blob) ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer
  );
}

type Result<S> = S extends z.ZodType ? z.infer<S> : unknown;

/**
 * Perform a request. Resolves with the parsed JSON body (undefined for 204), or rejects with a
 * ProblemError / NetworkError / InvalidResponseError / AbortedError.
 */
export async function apiRequest<S extends z.ZodType | undefined = undefined>(
  path: string,
  options: RequestOptions<S> = {},
): Promise<Result<S>> {
  const method = options.method ?? 'GET';
  const url = buildUrl(path, options.query);
  const headers = new Headers(options.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json, application/problem+json');

  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    if (isBodyInit(options.body)) {
      body = options.body;
    } else {
      body = JSON.stringify(options.body);
      headers.set('Content-Type', 'application/json');
    }
  }
  if (!SAFE_METHODS.has(method) && state.csrfToken) {
    headers.set('X-CSRF-Token', state.csrfToken);
  }

  const maxRetries = method === 'GET' ? (options.retries ?? 2) : 0;
  let attempt = 0;

  for (;;) {
    if (options.signal?.aborted) throw new AbortedError();
    let res: Response;
    try {
      res = await state.fetchImpl(url, {
        method,
        headers,
        body,
        credentials: 'include',
        signal: options.signal,
        cache: 'no-store',
      });
    } catch (cause) {
      if (
        options.signal?.aborted ||
        (cause instanceof DOMException && cause.name === 'AbortError')
      ) {
        throw new AbortedError();
      }
      if (attempt < maxRetries) {
        await state.sleep(retryDelayMs(attempt, undefined, state.random), options.signal);
        attempt += 1;
        continue;
      }
      throw new NetworkError(cause);
    }

    if (!res.ok) {
      const problem = await problemFromResponse(res);
      if (attempt < maxRetries && RETRYABLE_STATUS.has(res.status)) {
        await state.sleep(retryDelayMs(attempt, problem.retryAfterS, state.random), options.signal);
        attempt += 1;
        continue;
      }
      if (res.status === 401 && !options.skipAuthRedirect) {
        if (problem.slug === 'mfa-required') state.hooks.onMfaRequired?.(problem);
        else state.hooks.onUnauthenticated?.(problem);
      }
      throw problem;
    }

    if (res.status === 204 || res.status === 205 || method === 'HEAD') {
      return undefined as Result<S>;
    }
    const text = await res.text();
    if (text.length === 0) return undefined as Result<S>;
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch (cause) {
      throw new InvalidResponseError(res.status, cause);
    }
    if (options.schema) {
      const parsed = options.schema.safeParse(json);
      if (!parsed.success) throw new InvalidResponseError(res.status, parsed.error);
      return parsed.data as Result<S>;
    }
    return json as Result<S>;
  }
}

/** Shorthands. */
export const api = {
  get<S extends z.ZodType | undefined = undefined>(
    path: string,
    options: Omit<RequestOptions<S>, 'method' | 'body'> = {},
  ) {
    return apiRequest(path, { ...options, method: 'GET' });
  },
  post<S extends z.ZodType | undefined = undefined>(
    path: string,
    body?: unknown,
    options: Omit<RequestOptions<S>, 'method' | 'body'> = {},
  ) {
    return apiRequest(path, { ...options, method: 'POST', body });
  },
  patch<S extends z.ZodType | undefined = undefined>(
    path: string,
    body?: unknown,
    options: Omit<RequestOptions<S>, 'method' | 'body'> = {},
  ) {
    return apiRequest(path, { ...options, method: 'PATCH', body });
  },
  put<S extends z.ZodType | undefined = undefined>(
    path: string,
    body?: unknown,
    options: Omit<RequestOptions<S>, 'method' | 'body'> = {},
  ) {
    return apiRequest(path, { ...options, method: 'PUT', body });
  },
  delete<S extends z.ZodType | undefined = undefined>(
    path: string,
    options: Omit<RequestOptions<S>, 'method'> = {},
  ) {
    return apiRequest(path, { ...options, method: 'DELETE' });
  },
};
