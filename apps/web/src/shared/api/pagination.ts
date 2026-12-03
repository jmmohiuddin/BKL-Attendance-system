import { useCallback, useEffect, useRef, useState } from 'react';
import { listResponseSchema, type ListResponse } from '@bkl/contracts';
import type { z } from 'zod';
import { apiRequest, type Query } from './client.ts';
import { isApiError, type ApiError, AbortedError } from './errors.ts';

/**
 * Cursor pagination (API-008, DOC-015 §12): `{ items, next_cursor }`, `limit` default 50, max 200.
 * The cursor is opaque; the client never builds or inspects it.
 */

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;

export interface PageRequest {
  cursor?: string | null;
  limit?: number;
  query?: Query;
  signal?: AbortSignal;
}

/** Fetch one page of a list endpoint, validating each item with `item`. */
export async function fetchPage<T extends z.ZodType>(
  path: string,
  item: T,
  { cursor, limit = DEFAULT_PAGE_SIZE, query, signal }: PageRequest = {},
): Promise<ListResponse<z.infer<T>>> {
  const result = await apiRequest(path, {
    query: {
      ...query,
      limit: Math.min(Math.max(1, limit), MAX_PAGE_SIZE),
      cursor: cursor ?? undefined,
    },
    schema: listResponseSchema(item),
    ...(signal ? { signal } : {}),
  });
  return result;
}

/**
 * Iterate every item across pages (for small bounded lists such as a center's stations).
 * `maxPages` guards against a server bug returning the same cursor forever.
 */
export async function* iterateAll<T extends z.ZodType>(
  path: string,
  item: T,
  {
    limit = MAX_PAGE_SIZE,
    query,
    signal,
    maxPages = 100,
  }: Omit<PageRequest, 'cursor'> & { maxPages?: number } = {},
): AsyncGenerator<z.infer<T>, void, undefined> {
  let cursor: string | null = null;
  const seen = new Set<string>();
  for (let page = 0; page < maxPages; page += 1) {
    const res: ListResponse<z.infer<T>> = await fetchPage(path, item, {
      cursor,
      limit,
      ...(query ? { query } : {}),
      ...(signal ? { signal } : {}),
    });
    for (const it of res.items) yield it;
    if (!res.next_cursor || seen.has(res.next_cursor)) return;
    seen.add(res.next_cursor);
    cursor = res.next_cursor;
  }
}

export interface CursorPageState<T> {
  items: T[];
  status: 'loading' | 'ready' | 'error';
  error: ApiError | null;
  /** 1-based page number for display. */
  page: number;
  hasNext: boolean;
  hasPrevious: boolean;
  next: () => void;
  previous: () => void;
  reload: () => void;
}

/**
 * React hook: one page at a time with Previous/Next over an opaque cursor. Keeps the stack of
 * cursors so Previous works without server support for backward cursors. Changing `query`
 * (serialised) resets to the first page.
 */
export function useCursorPagination<T extends z.ZodType>(
  path: string | null,
  item: T,
  { limit = DEFAULT_PAGE_SIZE, query }: { limit?: number; query?: Query } = {},
): CursorPageState<z.infer<T>> {
  const queryKey = JSON.stringify(query ?? {});
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [items, setItems] = useState<z.infer<T>[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const itemRef = useRef(item);
  itemRef.current = item;

  // Reset to the first page when the list identity changes.
  useEffect(() => {
    setCursors([null]);
  }, [path, queryKey, limit]);

  const cursor = cursors[cursors.length - 1] ?? null;

  useEffect(() => {
    if (path === null) return undefined;
    const controller = new AbortController();
    setStatus('loading');
    setError(null);
    const parsedQuery = JSON.parse(queryKey) as Query;
    fetchPage(path, itemRef.current, {
      cursor,
      limit,
      query: parsedQuery,
      signal: controller.signal,
    })
      .then((res) => {
        setItems(res.items);
        setNextCursor(res.next_cursor);
        setStatus('ready');
      })
      .catch((e: unknown) => {
        if (e instanceof AbortedError) return;
        setError(isApiError(e) ? e : null);
        setStatus('error');
      });
    return () => controller.abort();
  }, [path, cursor, limit, queryKey, reloadToken]);

  const next = useCallback(() => {
    if (nextCursor) setCursors((c) => [...c, nextCursor]);
  }, [nextCursor]);
  const previous = useCallback(() => {
    setCursors((c) => (c.length > 1 ? c.slice(0, -1) : c));
  }, []);
  const reload = useCallback(() => setReloadToken((n) => n + 1), []);

  return {
    items,
    status,
    error,
    page: cursors.length,
    hasNext: nextCursor !== null,
    hasPrevious: cursors.length > 1,
    next,
    previous,
    reload,
  };
}
