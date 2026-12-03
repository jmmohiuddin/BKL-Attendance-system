import { z } from 'zod';
import {
  centerAssignmentSchema,
  centerSchema,
  credentialLookupResponseSchema,
  credentialSchema,
  duplicateCheckResponseSchema,
  enrollmentSchema,
  mergeResultSchema,
  programSchema,
  replaceCredentialResponseSchema,
  studentDetailSchema,
  studentSchema,
  type ChangeCredentialStateBody,
  type Center,
  type CreateEnrollmentBody,
  type CreateStudentBody,
  type Credential,
  type CredentialLookupBody,
  type DuplicateCheckQuery,
  type EndEnrollmentBody,
  type LinkCredentialBody,
  type MergeStudentsBody,
  type Program,
  type ReplaceCredentialBody,
  type RevokeCredentialBody,
  type StudentDetail,
  type TransferStudentBody,
  type UpdateStudentBody,
} from '@bkl/contracts';
import { api, iterateAll } from '../../../shared/api/index.ts';

/**
 * Typed calls to the student register and credential endpoints (WP-C5/C6/C7, DOC-015). Every
 * response is validated against the shared contract; the server enforces permission and center
 * scope (out of scope = 404) on every call.
 */

const enc = encodeURIComponent;
const itemsOf = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item) });

/** Request bodies are sent as the API expects them (server applies the contract defaults). */
type Body<T> = Partial<T>;

export const studentsApi = {
  get(id: string, signal?: AbortSignal): Promise<StudentDetail> {
    return api.get(`/students/${enc(id)}`, { schema: studentDetailSchema, signal });
  },
  create(body: Body<CreateStudentBody>) {
    return api.post('/students', body, { schema: studentDetailSchema });
  },
  update(id: string, body: Body<UpdateStudentBody>) {
    return api.patch(`/students/${enc(id)}`, body, { schema: studentDetailSchema });
  },
  duplicates(query: DuplicateCheckQuery, signal?: AbortSignal) {
    return api.get('/students/duplicates', {
      query: { ...query },
      schema: duplicateCheckResponseSchema,
      signal,
      retries: 0,
    });
  },
  assignments(id: string, signal?: AbortSignal) {
    return api.get(`/students/${enc(id)}/assignments`, {
      schema: itemsOf(centerAssignmentSchema),
      signal,
    });
  },
  addEnrollment(id: string, body: CreateEnrollmentBody) {
    return api.post(`/students/${enc(id)}/enrollments`, body, { schema: enrollmentSchema });
  },
  endEnrollment(id: string, enrollmentId: string, body: Body<EndEnrollmentBody>) {
    return api.patch(`/students/${enc(id)}/enrollments/${enc(enrollmentId)}`, body, {
      schema: enrollmentSchema,
    });
  },
  transfer(id: string, body: Body<TransferStudentBody>) {
    return api.post(`/students/${enc(id)}/transfer`, body, { schema: studentDetailSchema });
  },
  merge(survivorId: string, body: Body<MergeStudentsBody>) {
    return api.post(`/students/${enc(survivorId)}/merge`, body, { schema: mergeResultSchema });
  },
  /** Search used by the merge picker (same endpoint as the list). */
  search(query: { q: string; center_id?: string }, signal?: AbortSignal) {
    return api.get('/students', {
      query: { ...query, limit: 20 },
      schema: z.object({ items: z.array(studentSchema), next_cursor: z.string().nullable() }),
      signal,
    });
  },
};

export const credentialsApi = {
  list(studentId: string, reveal: boolean, signal?: AbortSignal): Promise<{ items: Credential[] }> {
    return api.get(`/students/${enc(studentId)}/credentials`, {
      query: reveal ? { reveal: 'true' } : undefined,
      schema: itemsOf(credentialSchema),
      signal,
    });
  },
  link(studentId: string, body: Body<LinkCredentialBody>) {
    return api.post(`/students/${enc(studentId)}/credentials`, body, { schema: credentialSchema });
  },
  revoke(id: string, body: Body<RevokeCredentialBody>) {
    return api.post(`/credentials/${enc(id)}/revocation`, body, { schema: credentialSchema });
  },
  changeState(id: string, body: Body<ChangeCredentialStateBody>) {
    return api.post(`/credentials/${enc(id)}/state`, body, { schema: credentialSchema });
  },
  replace(id: string, body: Body<ReplaceCredentialBody>) {
    return api.post(`/credentials/${enc(id)}/replacement`, body, {
      schema: replaceCredentialResponseSchema,
    });
  },
  lookup(body: Body<CredentialLookupBody>) {
    return api.post('/credentials/lookup', body, { schema: credentialLookupResponseSchema });
  },
};

export async function loadPrograms(signal?: AbortSignal): Promise<Program[]> {
  const res = await api.get('/programs', { schema: itemsOf(programSchema), signal });
  return res.items;
}

/** Every center in the caller's scope (small bounded list). */
export async function loadCenters(signal?: AbortSignal): Promise<Center[]> {
  const out: Center[] = [];
  for await (const c of iterateAll('/centers', centerSchema, signal ? { signal } : {})) out.push(c);
  return out;
}
