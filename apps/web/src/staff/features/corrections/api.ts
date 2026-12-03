import { z } from 'zod';
import {
  correctionSchema,
  historyActivityResponseSchema,
  historyListResponseSchema,
  correctionsListResponseSchema,
  paperEntriesResultSchema,
  paperIncidentSchema,
  presentListResponseSchema,
  reportingPeriodSchema,
  scanLogItemSchema,
  sessionEvidenceSchema,
  sessionSchema,
  studentSchema,
  type Correction,
  type CorrectionRequest,
  type PaperEntriesBody,
  type PaperIncident,
  type ReportingPeriod,
  type SessionResolutionBody,
} from '@bkl/contracts';
import { api, type Query } from '../../../shared/api/index.ts';

/**
 * Typed calls used by the history, corrections, approvals, close-the-day, reporting-period and
 * paper back-entry screens (WP-D5; DOC-015 §6-9, INTEGRATION_CONTRACTS §11, §14). Every response is
 * validated against the shared contract. The server enforces permissions, center scope (out of
 * scope = 404), the correction authority matrix and optimistic locking on every call; the screens
 * only hide what a role cannot do.
 */

const enc = encodeURIComponent;
const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), next_cursor: z.string().nullable() });

export const correctionPageSchema = pageOf(correctionSchema);
export const paperIncidentPageSchema = pageOf(paperIncidentSchema);
export const sessionPageSchema = pageOf(sessionSchema);
export const scanLogPageSchema = pageOf(scanLogItemSchema);
export const periodsResponseSchema = z.object({ items: z.array(reportingPeriodSchema) });
export const studentPageSchema = pageOf(studentSchema);

/** Fresh idempotency key for one user action (a retry of the same action reuses it). */
export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback for very old browsers: RFC 4122 v4 from Math.random (uniqueness only, not secrecy).
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export const correctionsApi = {
  /** POST /corrections (applied at once or held for approval). */
  create(body: CorrectionRequest, idempotencyKey: string): Promise<Correction> {
    return api.post('/corrections', body, {
      schema: correctionSchema,
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  },
  get(id: string, signal?: AbortSignal): Promise<Correction> {
    return api.get(`/corrections/${enc(id)}`, { schema: correctionSchema, signal });
  },
  list(query: Query, signal?: AbortSignal) {
    return api.get('/corrections', { query, schema: correctionPageSchema, signal });
  },
  approve(id: string, note?: string): Promise<Correction> {
    return api.post(`/corrections/${enc(id)}/approval`, note ? { note } : {}, {
      schema: correctionSchema,
    });
  },
  reject(id: string, note: string): Promise<Correction> {
    return api.post(`/corrections/${enc(id)}/rejection`, { note }, { schema: correctionSchema });
  },
  /** FR-052: undo the caller's own routine correction inside the undo window. */
  undo(id: string): Promise<Correction> {
    return api.post(`/corrections/${enc(id)}/undo`, {}, { schema: correctionSchema });
  },
  /** BR-ATT-025: reverse an applied correction with a new, linked correction. */
  reverse(
    id: string,
    body: { reason_code: string; note?: string; confirmed?: boolean; version: number },
  ): Promise<Correction> {
    return api.post(`/corrections/${enc(id)}/reversal`, body, { schema: correctionSchema });
  },
};

export const historyApi = {
  sessions(query: Query, signal?: AbortSignal) {
    return api.get('/history/sessions', { query, schema: historyListResponseSchema, signal });
  },
  session(id: string, signal?: AbortSignal) {
    return api.get(`/history/sessions/${enc(id)}`, { schema: sessionEvidenceSchema, signal });
  },
  corrections(query: Query, signal?: AbortSignal) {
    return api.get('/history/corrections', {
      query,
      schema: correctionsListResponseSchema,
      signal,
    });
  },
  activity(query: Query, signal?: AbortSignal) {
    return api.get('/history/activity', { query, schema: historyActivityResponseSchema, signal });
  },
};

export const attendanceApi = {
  present(centerId: string, signal?: AbortSignal) {
    return api.get(`/centers/${enc(centerId)}/present`, {
      schema: presentListResponseSchema,
      signal,
    });
  },
  unresolved(centerId: string, query: Query, signal?: AbortSignal) {
    return api.get(`/centers/${enc(centerId)}/unresolved-visits`, {
      query,
      schema: sessionPageSchema,
      signal,
    });
  },
  scans(centerId: string, query: Query, signal?: AbortSignal) {
    return api.get(`/centers/${enc(centerId)}/scans`, {
      query,
      schema: scanLogPageSchema,
      signal,
    });
  },
  /** FR-055/056: departure known / unknown, confirm, void. */
  resolve(sessionId: string, body: SessionResolutionBody) {
    return api.post(`/sessions/${enc(sessionId)}/resolution`, body, { schema: sessionSchema });
  },
};

export const periodsApi = {
  /** Months of a center, newest first (default: the last 12; `range` narrows it, YYYY-MM). */
  list(
    centerId: string,
    signal?: AbortSignal,
    range?: { from: string; to: string },
  ): Promise<{ items: ReportingPeriod[] }> {
    return api.get('/reporting-periods', {
      query: { center_id: centerId, ...(range ?? {}) },
      schema: periodsResponseSchema,
      signal,
    });
  },
  lock(centerId: string, month: string, body: { version: number; note?: string }) {
    return api.post(`/centers/${enc(centerId)}/reporting-periods/${enc(month)}/lock`, body, {
      schema: reportingPeriodSchema,
    });
  },
  /** FR-090: corrections applied to a locked month (reports.read). */
  changes(centerId: string, month: string, signal?: AbortSignal) {
    return api.get('/reporting-periods/changes', {
      query: { center_id: centerId, month, limit: 200 },
      schema: correctionPageSchema,
      signal,
    });
  },
  unlock(centerId: string, month: string, body: { version: number; note: string }) {
    return api.post(`/centers/${enc(centerId)}/reporting-periods/${enc(month)}/unlock`, body, {
      schema: reportingPeriodSchema,
    });
  },
};

export const paperApi = {
  list(centerId: string, query: Query, signal?: AbortSignal) {
    return api.get(`/centers/${enc(centerId)}/paper-incidents`, {
      query,
      schema: paperIncidentPageSchema,
      signal,
    });
  },
  create(
    centerId: string,
    body: { incident_ref: string; business_date: string; note?: string },
  ): Promise<PaperIncident> {
    return api.post(`/centers/${enc(centerId)}/paper-incidents`, body, {
      schema: paperIncidentSchema,
    });
  },
  get(id: string, signal?: AbortSignal): Promise<PaperIncident> {
    return api.get(`/paper-incidents/${enc(id)}`, { schema: paperIncidentSchema, signal });
  },
  enter(id: string, body: Partial<PaperEntriesBody> & Pick<PaperEntriesBody, 'rows'>) {
    return api.post(`/paper-incidents/${enc(id)}/entries`, body, {
      schema: paperEntriesResultSchema,
    });
  },
  close(id: string, version: number): Promise<PaperIncident> {
    return api.post(
      `/paper-incidents/${enc(id)}/closure`,
      { version },
      {
        schema: paperIncidentSchema,
      },
    );
  },
};

export const studentsLookupApi = {
  /** Name (either script), student number or code value (UX-013); students.read required. */
  search(centerId: string, q: string, signal?: AbortSignal) {
    return api.get('/students', {
      query: { center_id: centerId, q, limit: 20 },
      schema: studentPageSchema,
      signal,
      retries: 0,
    });
  },
};
