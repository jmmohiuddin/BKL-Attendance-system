import { useCallback, useEffect, useRef, useState } from 'react';
import type { z } from 'zod';
import {
  AbortedError,
  apiRequest,
  isApiError,
  type ApiError,
  type Query,
} from '../../../shared/api/index.ts';

/**
 * Loading a report one page at a time (API-008 cursor pagination). Report responses carry more than
 * `{items, next_cursor}` (totals, provisional, revision...), so the whole latest response is kept.
 * Previous/Next keep a stack of cursors because the server only returns a forward cursor. Changing
 * `path` or `query` returns to the first page and never shows the previous report's rows.
 */

type Paged = { items: unknown[]; next_cursor: string | null };

export interface ReportPage<R extends Paged> {
  data: R | null;
  status: 'loading' | 'ready' | 'error';
  error: ApiError | null;
  page: number;
  hasNext: boolean;
  hasPrevious: boolean;
  next: () => void;
  previous: () => void;
  reload: () => void;
}

export const REPORT_PAGE_SIZE = 200;

export function useReport<S extends z.ZodType<Paged>>(
  path: string | null,
  schema: S,
  query: Query,
  limit = REPORT_PAGE_SIZE,
): ReportPage<z.infer<S>> {
  const key = path === null ? null : `${path}?${JSON.stringify(query)}|${limit}`;
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [cursorKey, setCursorKey] = useState(key);
  const [data, setData] = useState<z.infer<S> | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<ApiError | null>(null);
  const [token, setToken] = useState(0);
  const schemaRef = useRef(schema);
  schemaRef.current = schema;
  const queryRef = useRef(query);
  queryRef.current = query;

  // A different report or filter starts again at the first page (reset during render so the old
  // cursor is never sent with the new filters).
  let activeCursors = cursors;
  if (cursorKey !== key) {
    activeCursors = [null];
    setCursorKey(key);
    setCursors(activeCursors);
    setData(null);
    setStatus('loading');
  }
  const cursor = activeCursors[activeCursors.length - 1] ?? null;

  useEffect(() => {
    if (path === null) return undefined;
    const controller = new AbortController();
    setStatus('loading');
    setError(null);
    apiRequest(path, {
      query: { ...queryRef.current, limit, cursor: cursor ?? undefined },
      schema: schemaRef.current,
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        setData(res as z.infer<S>);
        setStatus('ready');
      })
      .catch((e: unknown) => {
        if (e instanceof AbortedError || controller.signal.aborted) return;
        setError(isApiError(e) ? e : null);
        setStatus('error');
      });
    return () => controller.abort();
    // `key` covers path, query and limit.
  }, [key, path, limit, cursor, token]);

  const nextCursor = data?.next_cursor ?? null;
  const next = useCallback(() => {
    if (nextCursor) setCursors((c) => [...c, nextCursor]);
  }, [nextCursor]);
  const previous = useCallback(() => {
    setCursors((c) => (c.length > 1 ? c.slice(0, -1) : c));
  }, []);
  const reload = useCallback(() => setToken((n) => n + 1), []);

  return {
    data,
    status,
    error,
    page: activeCursors.length,
    hasNext: status === 'ready' && nextCursor !== null,
    hasPrevious: activeCursors.length > 1,
    next,
    previous,
    reload,
  };
}

/**
 * Every page of a report up to `maxRows` (print view). Returns the first response (for totals and
 * status) with the items of all pages, and whether rows were left out.
 */
export async function fetchAllPages<R extends Paged>(
  path: string,
  schema: z.ZodType<R>,
  query: Query,
  maxRows: number,
  signal: AbortSignal,
): Promise<{ first: R; items: R['items']; truncated: boolean }> {
  let cursor: string | null = null;
  let first: R | null = null;
  const items: unknown[] = [];
  const seen = new Set<string>();
  for (;;) {
    const res: R = await apiRequest(path, {
      query: { ...query, limit: REPORT_PAGE_SIZE, cursor: cursor ?? undefined },
      schema,
      signal,
    });
    first ??= res;
    items.push(...res.items);
    const more = res.next_cursor !== null && !seen.has(res.next_cursor);
    if (items.length > maxRows || (items.length === maxRows && more)) {
      return { first, items: items.slice(0, maxRows), truncated: true };
    }
    if (!more || !res.next_cursor) {
      return { first, items, truncated: false };
    }
    seen.add(res.next_cursor);
    cursor = res.next_cursor;
  }
}
