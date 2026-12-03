import {
  anonymisationResultSchema,
  consentReportSchema,
  listResponseSchema,
  privacyRequestSchema,
  retentionPoliciesResponseSchema,
  retentionRunStartedSchema,
  studentSchema,
  type AnonymisationResult,
  type AnonymiseBody,
  type CompletePrivacyRequestBody,
  type ConsentReport,
  type CreatePrivacyRequestBody,
  type PrivacyRequest,
  type RejectPrivacyRequestBody,
  type RetentionMode,
  type RetentionPoliciesResponse,
  type Student,
} from '@bkl/contracts';
import { type z } from 'zod';
import {
  api,
  buildUrl,
  getCsrfToken,
  NetworkError,
  problemFromResponse,
} from '../../../shared/api/index.ts';

/**
 * Privacy calls (WP-C15 API; FR-113 data-subject requests, FR-114 / NFR-057 consent check, DATA-019 /
 * NFR-060 / OPS-027 retention). Requests and anonymisation need `privacy.manage` with a verified
 * second factor; the server answers 404 for anything outside the caller's center scope.
 */

export const PRIVACY_REQUESTS_PATH = '/privacy-requests';
export const RETENTION_RUNS_PATH = '/privacy/retention-runs';

export type RetentionRunStarted = z.infer<typeof retentionRunStartedSchema>;

export const privacyApi = {
  get(id: string, signal?: AbortSignal): Promise<PrivacyRequest> {
    return api.get(`${PRIVACY_REQUESTS_PATH}/${encodeURIComponent(id)}`, {
      schema: privacyRequestSchema,
      ...(signal ? { signal } : {}),
    });
  },
  create(body: CreatePrivacyRequestBody): Promise<PrivacyRequest> {
    return api.post(PRIVACY_REQUESTS_PATH, body, { schema: privacyRequestSchema });
  },
  complete(id: string, body: CompletePrivacyRequestBody): Promise<PrivacyRequest> {
    return api.post(`${PRIVACY_REQUESTS_PATH}/${encodeURIComponent(id)}/completion`, body, {
      schema: privacyRequestSchema,
    });
  },
  reject(id: string, body: RejectPrivacyRequestBody): Promise<PrivacyRequest> {
    return api.post(`${PRIVACY_REQUESTS_PATH}/${encodeURIComponent(id)}/rejection`, body, {
      schema: privacyRequestSchema,
    });
  },
  anonymise(id: string, body: AnonymiseBody): Promise<AnonymisationResult> {
    return api.post(`${PRIVACY_REQUESTS_PATH}/${encodeURIComponent(id)}/anonymisation`, body, {
      schema: anonymisationResultSchema,
    });
  },
  /**
   * POST /privacy-requests/{id}/access-export: the server logs the export (export_log + audit, with
   * the file's SHA-256) and returns the bundle as an attachment. The exact bytes are kept (never
   * re-serialised) so the saved file matches the logged hash.
   */
  async accessExport(id: string): Promise<{ fileName: string; blob: Blob }> {
    const headers: Record<string, string> = {
      Accept: 'application/json, application/problem+json',
    };
    const csrf = getCsrfToken();
    if (csrf) headers['X-CSRF-Token'] = csrf;
    let res: Response;
    try {
      res = await fetch(
        buildUrl(`${PRIVACY_REQUESTS_PATH}/${encodeURIComponent(id)}/access-export`),
        { method: 'POST', credentials: 'include', cache: 'no-store', headers },
      );
    } catch (cause) {
      throw new NetworkError(cause);
    }
    if (!res.ok) throw await problemFromResponse(res);
    return {
      fileName: fileNameOf(res.headers.get('content-disposition'), `access-export-${id}.json`),
      blob: await res.blob(),
    };
  },
  consentReport(centerId: string | null, signal?: AbortSignal): Promise<ConsentReport> {
    return api.get('/privacy/consent-report', {
      schema: consentReportSchema,
      query: { center_id: centerId ?? undefined },
      ...(signal ? { signal } : {}),
    });
  },
  retentionPolicies(signal?: AbortSignal): Promise<RetentionPoliciesResponse> {
    return api.get('/privacy/retention-policies', {
      schema: retentionPoliciesResponseSchema,
      ...(signal ? { signal } : {}),
    });
  },
  startRetentionRun(mode: RetentionMode): Promise<RetentionRunStarted> {
    return api.post(RETENTION_RUNS_PATH, { mode }, { schema: retentionRunStartedSchema });
  },
  /** Student search for a new request (students.read; name, number or code, UX-013). */
  async searchStudents(q: string, signal?: AbortSignal): Promise<Student[]> {
    const res = await api.get('/students', {
      schema: listResponseSchema(studentSchema),
      query: { q, limit: 10, include_former: 'true' },
      ...(signal ? { signal } : {}),
    });
    return res.items;
  },
  student(id: string, signal?: AbortSignal): Promise<Student> {
    return api.get(`/students/${encodeURIComponent(id)}`, {
      schema: studentSchema,
      ...(signal ? { signal } : {}),
    });
  },
};

/** File name from a Content-Disposition header (RFC 6266 filename* first). */
export function fileNameOf(header: string | null, fallback: string): string {
  if (header) {
    const star = /filename\*=UTF-8''([^;]+)/i.exec(header);
    if (star?.[1]) {
      try {
        return decodeURIComponent(star[1]);
      } catch {
        // fall through to the plain parameter
      }
    }
    const plain = /filename="([^"]+)"/i.exec(header);
    if (plain?.[1]) return plain[1];
  }
  return fallback;
}

/** Save a downloaded file through a temporary object URL. */
export function saveBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Whole days from `now` until `dueAt` (negative when overdue). */
export function daysUntil(dueAt: string, now: number = Date.now()): number {
  return Math.floor((Date.parse(dueAt) - now) / 86_400_000);
}
