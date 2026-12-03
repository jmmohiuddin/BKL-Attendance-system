import { useEffect, useState } from 'react';
import { programSchema, type Program } from '@bkl/contracts';
import { z } from 'zod';
import { api } from '../../../shared/api/index.ts';

const programsResponseSchema = z.object({ items: z.array(programSchema) });

/**
 * Programs for the DOC-019 §12 program filter (a short global list), used by Reports and History.
 * Empty while loading, without centers.read, or when it cannot be loaded: the filter is then simply
 * not offered and the lists still load.
 */
export function usePrograms(allowed: boolean): readonly Program[] {
  const [programs, setPrograms] = useState<readonly Program[]>([]);
  useEffect(() => {
    if (!allowed) return undefined;
    const controller = new AbortController();
    api
      .get('/programs', { schema: programsResponseSchema, signal: controller.signal })
      .then((res) => setPrograms(res.items))
      .catch(() => {
        // Not offered without the list.
      });
    return () => controller.abort();
  }, [allowed]);
  return programs;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A program id taken from the URL, or '' when absent or malformed (never sent to the API). */
export function programParam(value: string | null): string {
  return value && UUID_RE.test(value) ? value.toLowerCase() : '';
}
