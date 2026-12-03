import { badRequest } from '../errors/problem.ts';

/**
 * Opaque cursor pagination (API-008, DOC-015 §12): stable order by (sort key, id). The cursor encodes
 * the last row's sort key and id; clients must treat it as opaque.
 */

export interface Cursor {
  /** Sort key of the last row (ISO instant, text or number). */
  k: string | number;
  /** Id of the last row (tie-breaker). */
  id: string;
}

export function encodeCursor(c: Cursor): string {
  return Buffer.from(JSON.stringify([c.k, c.id]), 'utf8').toString('base64url');
}

export function decodeCursor(raw: string | undefined): Cursor | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as unknown;
    if (
      Array.isArray(v) &&
      v.length === 2 &&
      (typeof v[0] === 'string' || typeof v[0] === 'number') &&
      typeof v[1] === 'string' &&
      v[1].length <= 64
    ) {
      return { k: v[0], id: v[1] };
    }
  } catch {
    // fall through
  }
  throw badRequest('Invalid cursor', [{ path: 'query.cursor', message: 'Invalid cursor' }]);
}

/** Build `{ items, next_cursor }` from `limit + 1` fetched rows. */
export function page<T>(
  rows: T[],
  limit: number,
  cursorOf: (row: T) => Cursor,
): { items: T[]; next_cursor: string | null } {
  if (rows.length > limit) {
    const items = rows.slice(0, limit);
    return { items, next_cursor: encodeCursor(cursorOf(items[items.length - 1]!)) };
  }
  return { items: rows, next_cursor: null };
}
