import { z } from 'zod';

/** Shared primitive schemas (INTEGRATION_CONTRACTS §2). */

export const uuidSchema = z.uuid();
/** Instant: ISO-8601 with offset (DOC-015 §2). */
export const instantSchema = z.iso.datetime({ offset: true });
/** Calendar date YYYY-MM-DD. */
export const dateSchema = z.iso.date();
/** Reporting month YYYY-MM. */
export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Expected YYYY-MM');
/** IANA time zone name (validated against Intl at runtime by the API). */
export const timeZoneSchema = z.string().min(1).max(64);

/** Cursor pagination query (API-008, DOC-015 §12): limit default 50, maximum 200. */
export const paginationQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().min(1).max(512).optional(),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/** `{ items, next_cursor }` list envelope. */
export function listResponseSchema<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), next_cursor: z.string().nullable() });
}
export interface ListResponse<T> {
  items: T[];
  next_cursor: string | null;
}

/** Optimistic locking: `If-Match: <version>` header or body `version` (FR-053). */
export const versionSchema = z.number().int().min(1);

export const idParamSchema = z.strictObject({ id: uuidSchema });

/** Generic text bounded by DOC-013 lengths; trims and rejects control characters. */
export function boundedText(min: number, max: number) {
  return z
    .string()
    .trim()
    .min(min)
    .max(max)

    .refine((s) => !/[\u0000-\u001f\u007f]/.test(s), 'Control characters are not allowed');
}
