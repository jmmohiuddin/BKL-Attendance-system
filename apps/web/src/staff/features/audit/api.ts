import {
  auditVerificationSchema,
  type AuditVerification,
  type AuditVerifyBody,
} from '@bkl/contracts';
import {
  api,
  buildUrl,
  NetworkError,
  problemFromResponse,
  type Query,
} from '../../../shared/api/index.ts';

/**
 * Audit log calls (WP-D8 audit viewer; DOC-015 `/audit-log*`, FR-102..FR-104). The list and the
 * digests use the shared cursor pagination; these are the calls that need more than a GET of JSON.
 */
export const auditApi = {
  /** POST /audit-log/verification (audit.verify, all-centers grant). The run itself is audited. */
  verify(body: AuditVerifyBody): Promise<AuditVerification> {
    return api.post('/audit-log/verification', body, { schema: auditVerificationSchema });
  },
  /**
   * GET /audit-log/export (audit.export with a verified second factor). The server writes the
   * `audit.exported` entry and returns a CSV attachment; the file name comes from the server.
   */
  async exportCsv(query: Query, signal?: AbortSignal): Promise<{ fileName: string; blob: Blob }> {
    let res: Response;
    try {
      res = await fetch(buildUrl('/audit-log/export', { ...query, format: 'csv' }), {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: { Accept: 'text/csv, application/problem+json' },
        signal,
      });
    } catch (cause) {
      throw new NetworkError(cause);
    }
    if (!res.ok) throw await problemFromResponse(res);
    return { fileName: fileNameOf(res.headers.get('content-disposition')), blob: await res.blob() };
  },
};

/** File name from a Content-Disposition header (RFC 6266 filename* first). */
export function fileNameOf(header: string | null): string {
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
  return 'audit-log.csv';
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

/**
 * Keys whose values are never shown, even if a summary carried one (API-017, SEC-030). The server
 * already masks them; this is a second line of defense in the viewer.
 */
const SECRET_KEY =
  /(secret|token|password|passcode|otp|totp|pin$|api_?key|private|code_value|credential_value|raw_value|recovery|cookie|authorization)/i;
export const MASK = '••••';

export function maskSecrets(value: unknown, depth = 0): unknown {
  if (depth > 20 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => maskSecrets(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SECRET_KEY.test(k) && v !== null && v !== '' ? MASK : maskSecrets(v, depth + 1);
  }
  return out;
}

/**
 * Off-system digest values typed or pasted by an auditor: one "seq hash" pair per line (space,
 * comma, tab or colon between). Returns the anchors or the 1-based numbers of the invalid lines.
 */
export function parseAnchors(
  text: string,
): { anchors: { seq: number; hash: string }[]; invalidLines: number[] } {
  const anchors: { seq: number; hash: string }[] = [];
  const invalidLines: number[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const m = /^(\d{1,15})\s*[\s,:;]\s*([0-9a-fA-F]{64})$/.exec(line);
    const seq = m ? Number(m[1]) : NaN;
    if (!m || !Number.isSafeInteger(seq) || seq < 1) {
      invalidLines.push(i + 1);
      return;
    }
    anchors.push({ seq, hash: m[2]!.toLowerCase() });
  });
  return { anchors, invalidLines };
}
