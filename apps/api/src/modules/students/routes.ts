import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  centerAssignmentSchema,
  commitImportBodySchema,
  createEnrollmentBodySchema,
  createImportBodySchema,
  createStudentBodySchema,
  duplicateCheckQuerySchema,
  duplicateCheckResponseSchema,
  endEnrollmentBodySchema,
  enrollmentParamsSchema,
  enrollmentSchema,
  idParamSchema,
  importBatchSchema,
  importDryRunResponseSchema,
  importsListQuerySchema,
  importsListResponseSchema,
  IMPORT_MAX_FILE_BYTES,
  mergeResultSchema,
  mergeStudentsBodySchema,
  reverseImportBodySchema,
  studentCountsQuerySchema,
  studentCountsSchema,
  studentDetailSchema,
  studentIdParamsSchema,
  studentsListQuerySchema,
  studentsListResponseSchema,
  transferStudentBodySchema,
  updateStudentBodySchema,
} from '@bkl/contracts';
import { withTransaction } from '../../core/db/tx.ts';
import { requirePermission, txScope } from '../../core/rbac/authorize.ts';
import { expectedVersion, listAssignments, resolveStudent } from './common.ts';
import { duplicateInputFromQuery, findDuplicates } from './duplicates.ts';
import {
  commitImport,
  dryRunImport,
  getImport,
  listImports,
  reverseImport,
} from './import-service.ts';
import { mergeStudents, transferStudent } from './lifecycle.ts';
import {
  addEnrollment,
  createStudent,
  endEnrollment,
  getEnrollments,
  getStudent,
  listStudents,
  studentCounts,
  updateStudent,
} from './service.ts';

/** Import requests carry the file as base64 in JSON (4/3 expansion plus the envelope). */
const IMPORT_BODY_LIMIT = Math.ceil((IMPORT_MAX_FILE_BYTES * 4) / 3) + 64 * 1024;

/** /students/* (DOC-015 §6) and /imports/* (FR-092..FR-095). */
export function studentRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db, config, settings } = app.services;
  const deps = { config, settings };

  r.get(
    '/students',
    {
      schema: {
        tags: ['students'],
        summary: 'List and search students in scope (name in either script, BKL number or code)',
        querystring: studentsListQuerySchema,
        response: { 200: studentsListResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.read');
      return withTransaction(
        db,
        txScope(request),
        (tx) => listStudents(tx, deps, user, request.query),
        {
          readOnly: true,
        },
      );
    },
  );

  r.post(
    '/students',
    {
      schema: {
        tags: ['students'],
        summary: 'Add a student (minimum data set; draft allowed; duplicate warning)',
        body: createStudentBodySchema,
        response: { 201: studentDetailSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'students.write', {
        centerId: request.body.center_id,
      });
      const s = await withTransaction(db, txScope(request), (tx) =>
        createStudent(tx, deps, request, user, request.body),
      );
      return reply.code(201).header('etag', `"${s.version}"`).send(s);
    },
  );

  r.get(
    '/students/duplicates',
    {
      schema: {
        tags: ['students'],
        summary: 'Possible duplicates for a name / BKL number (FR-058)',
        querystring: duplicateCheckQuerySchema,
        response: { 200: duplicateCheckResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.read', {
        centerId: request.query.center_id,
      });
      const items = await withTransaction(
        db,
        txScope(request),
        (tx) => findDuplicates(tx, user, duplicateInputFromQuery(request.query)),
        { readOnly: true },
      );
      return { items };
    },
  );

  r.get(
    '/students/counts',
    {
      schema: {
        tags: ['students'],
        summary: 'Student counts by status, including incomplete records (drafts)',
        querystring: studentCountsQuerySchema,
        response: { 200: studentCountsSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.read');
      return withTransaction(
        db,
        txScope(request),
        (tx) => studentCounts(tx, user, request.query.center_id),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/students/:id',
    {
      schema: {
        tags: ['students'],
        summary: 'Student detail with enrollments, center history and scan readiness',
        params: studentIdParamsSchema,
        response: { 200: studentDetailSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'students.read');
      const s = await withTransaction(
        db,
        txScope(request),
        (tx) => getStudent(tx, deps, user, request.params.id),
        {
          readOnly: true,
        },
      );
      return reply.header('etag', `"${s.version}"`).send(s);
    },
  );

  r.patch(
    '/students/:id',
    {
      schema: {
        tags: ['students'],
        summary: 'Edit a student or change status (If-Match or body version required)',
        params: studentIdParamsSchema,
        body: updateStudentBodySchema,
        response: { 200: studentDetailSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'students.write');
      const version = expectedVersion(request, request.body.version, true);
      const s = await withTransaction(db, txScope(request), (tx) =>
        updateStudent(tx, deps, request, user, request.params.id, request.body, version),
      );
      return reply.header('etag', `"${s.version}"`).send(s);
    },
  );

  r.get(
    '/students/:id/assignments',
    {
      schema: {
        tags: ['students'],
        summary: 'Center assignment history (effective dated)',
        params: studentIdParamsSchema,
        response: { 200: z.object({ items: z.array(centerAssignmentSchema) }) },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.read');
      const items = await withTransaction(
        db,
        txScope(request),
        async (tx) => {
          await resolveStudent(tx, user, request.params.id, 'students.read', 'read');
          return listAssignments(tx, request.params.id);
        },
        { readOnly: true },
      );
      return { items };
    },
  );

  r.get(
    '/students/:id/enrollments',
    {
      schema: {
        tags: ['students'],
        summary: 'Program enrollments of a student',
        params: studentIdParamsSchema,
        response: { 200: z.object({ items: z.array(enrollmentSchema) }) },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.read');
      const items = await withTransaction(
        db,
        txScope(request),
        (tx) => getEnrollments(tx, user, request.params.id),
        { readOnly: true },
      );
      return { items };
    },
  );

  r.post(
    '/students/:id/enrollments',
    {
      schema: {
        tags: ['students'],
        summary: 'Enroll the student in a program at the home center',
        params: studentIdParamsSchema,
        body: createEnrollmentBodySchema,
        response: { 201: enrollmentSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'students.write');
      const e = await withTransaction(db, txScope(request), (tx) =>
        addEnrollment(tx, request, user, request.params.id, request.body),
      );
      return reply.code(201).send(e);
    },
  );

  r.patch(
    '/students/:id/enrollments/:enrollmentId',
    {
      schema: {
        tags: ['students'],
        summary: 'End a program enrollment (history kept)',
        params: enrollmentParamsSchema,
        body: endEnrollmentBodySchema,
        response: { 200: enrollmentSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.write');
      const version = expectedVersion(request, request.body.version, false);
      return withTransaction(db, txScope(request), (tx) =>
        endEnrollment(
          tx,
          request,
          user,
          request.params.id,
          request.params.enrollmentId,
          request.body,
          version,
        ),
      );
    },
  );

  r.post(
    '/students/:id/transfer',
    {
      schema: {
        tags: ['students'],
        summary: 'Transfer a student to another center from an effective date (HQ)',
        params: studentIdParamsSchema,
        body: transferStudentBodySchema,
        response: { 200: studentDetailSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.transfer');
      const version = expectedVersion(request, request.body.version, false);
      return withTransaction(db, txScope(request), (tx) =>
        transferStudent(tx, deps, request, user, request.params.id, request.body, version),
      );
    },
  );

  r.post(
    '/students/:id/merge',
    {
      schema: {
        tags: ['students'],
        summary: 'Merge a duplicate record into this student (HQ; both histories kept)',
        params: studentIdParamsSchema,
        body: mergeStudentsBodySchema,
        response: { 200: mergeResultSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.merge');
      return withTransaction(db, txScope(request), (tx) =>
        mergeStudents(tx, deps, request, user, request.params.id, request.body),
      );
    },
  );

  // -------------------------------------------------------------------------------------------
  // Imports (HQ only)
  // -------------------------------------------------------------------------------------------

  r.get(
    '/imports',
    {
      schema: {
        tags: ['imports'],
        summary: 'Import batches',
        querystring: importsListQuerySchema,
        response: { 200: importsListResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.import');
      return withTransaction(db, txScope(request), (tx) => listImports(tx, user, request.query), {
        readOnly: true,
      });
    },
  );

  r.post(
    '/imports',
    {
      bodyLimit: IMPORT_BODY_LIMIT,
      schema: {
        tags: ['imports'],
        summary:
          'Upload a template file as a dry run: row-level report and preview, nothing imported',
        body: createImportBodySchema,
        response: { 201: importDryRunResponseSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'students.import');
      const result = await withTransaction(db, txScope(request), (tx) =>
        dryRunImport(tx, deps, request, user, request.body),
      );
      return reply.code(201).send(result);
    },
  );

  r.get(
    '/imports/:id',
    {
      schema: {
        tags: ['imports'],
        summary: 'Import batch with its row-level report',
        params: idParamSchema,
        response: { 200: importBatchSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.import');
      return withTransaction(db, txScope(request), (tx) => getImport(tx, user, request.params.id), {
        readOnly: true,
      });
    },
  );

  r.post(
    '/imports/:id/commit',
    {
      bodyLimit: IMPORT_BODY_LIMIT,
      schema: {
        tags: ['imports'],
        summary: 'Commit a dry-run batch: valid and confirmed rows are imported, the rest rejected',
        params: idParamSchema,
        body: commitImportBodySchema,
        response: { 200: importBatchSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.import');
      const version = expectedVersion(request, request.body.version, false);
      return withTransaction(db, txScope(request), (tx) =>
        commitImport(tx, deps, request, user, request.params.id, request.body, version),
      );
    },
  );

  r.post(
    '/imports/:id/reversal',
    {
      schema: {
        tags: ['imports'],
        summary:
          'Reverse a committed batch (students without attendance removed, others deactivated)',
        params: idParamSchema,
        body: reverseImportBodySchema,
        response: { 200: importBatchSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'students.import');
      const version = expectedVersion(request, request.body.version, false);
      return withTransaction(db, txScope(request), (tx) =>
        reverseImport(tx, request, user, request.params.id, request.body, version),
      );
    },
  );
}
