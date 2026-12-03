import { z } from 'zod';
import {
  activityListResponseSchema,
  attentionItemSchema,
  attentionListResponseSchema,
  centerStationsResponseSchema,
  correctionSchema,
  presentListResponseSchema,
  sessionSchema,
  todayResponseSchema,
  type ActivityListResponse,
  type AttentionItem,
  type AttentionKind,
  type AttentionListResponse,
  type CenterStationsResponse,
  type Correction,
  type CorrectionReasonCode,
  type PresentListResponse,
  type Session,
  type SessionResolutionBody,
  type TodayResponse,
} from '@bkl/contracts';
import { api } from '../../../shared/api/index.ts';

/**
 * REST calls of the Today screen (WP-C9 live presence, WP-C1..C4 attendance, WP-C10 corrections;
 * INTEGRATION_CONTRACTS §11-§13). Live events only tell the screen *that* something changed; the
 * screen then refetches these resources (INTEGRATION_CONTRACTS §6).
 */

const center = (id: string) => `/centers/${encodeURIComponent(id)}`;

const sessionListSchema = z.object({
  items: z.array(sessionSchema),
  next_cursor: z.string().nullable(),
});
export type SessionList = z.infer<typeof sessionListSchema>;

export const todayApi = {
  today(centerId: string, signal?: AbortSignal): Promise<TodayResponse> {
    return api.get(`${center(centerId)}/today`, { schema: todayResponseSchema, signal });
  },
  activity(
    centerId: string,
    opts: { cursor?: string | null; includeRejected: boolean; limit?: number },
    signal?: AbortSignal,
  ): Promise<ActivityListResponse> {
    return api.get(`${center(centerId)}/activity`, {
      query: {
        cursor: opts.cursor ?? undefined,
        include_rejected: String(opts.includeRejected),
        limit: opts.limit ?? 50,
      },
      schema: activityListResponseSchema,
      signal,
    });
  },
  attention(
    centerId: string,
    opts: { cursor?: string | null; kind?: AttentionKind; limit?: number } = {},
    signal?: AbortSignal,
  ): Promise<AttentionListResponse> {
    return api.get(`${center(centerId)}/attention`, {
      query: { cursor: opts.cursor ?? undefined, kind: opts.kind, limit: opts.limit ?? 50 },
      schema: attentionListResponseSchema,
      signal,
    });
  },
  acknowledge(centerId: string, item: AttentionItem): Promise<AttentionItem> {
    return api.post(
      `${center(centerId)}/attention/${item.kind}/${encodeURIComponent(item.subject_id)}/acknowledgement`,
      {},
      { schema: attentionItemSchema },
    );
  },
  dismiss(centerId: string, item: AttentionItem): Promise<AttentionItem> {
    return api.post(
      `${center(centerId)}/attention/${item.kind}/${encodeURIComponent(item.subject_id)}/resolution`,
      {},
      { schema: attentionItemSchema },
    );
  },
  present(centerId: string, signal?: AbortSignal): Promise<PresentListResponse> {
    return api.get(`${center(centerId)}/present`, { schema: presentListResponseSchema, signal });
  },
  unresolved(
    centerId: string,
    opts: { cursor?: string | null } = {},
    signal?: AbortSignal,
  ): Promise<SessionList> {
    return api.get(`${center(centerId)}/unresolved-visits`, {
      query: { cursor: opts.cursor ?? undefined, limit: 200 },
      schema: sessionListSchema,
      signal,
    });
  },
  stations(centerId: string, signal?: AbortSignal): Promise<CenterStationsResponse> {
    return api.get(`${center(centerId)}/stations`, {
      schema: centerStationsResponseSchema,
      signal,
    });
  },
  session(sessionId: string, signal?: AbortSignal): Promise<Session> {
    return api.get(`/sessions/${encodeURIComponent(sessionId)}`, { schema: sessionSchema, signal });
  },
  resolve(sessionId: string, body: SessionResolutionBody): Promise<Session> {
    return api.post(`/sessions/${encodeURIComponent(sessionId)}/resolution`, body, {
      schema: sessionSchema,
    });
  },
  /** BR-ATT-023: the ignored repeat's capture time becomes the departure (corrections module). */
  convertRepeat(
    body: {
      session_id: string;
      scan_id: string;
      version: number;
      reason_code: CorrectionReasonCode;
      note?: string;
    },
    idempotencyKey: string,
  ): Promise<Correction> {
    return api.post(
      '/corrections',
      { type: 'convert_repeat', ...body },
      { schema: correctionSchema, headers: { 'Idempotency-Key': idempotencyKey } },
    );
  },
};
