import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import {
  meSchema,
  mfaEnrolBodySchema,
  mfaEnrolConfirmBodySchema,
  mfaEnrolResponseSchema,
  mfaVerifyBodySchema,
  mfaVerifyResponseSchema,
  passwordChangeBodySchema,
  signInBodySchema,
  signInResponseSchema,
} from '@bkl/contracts';
import { z } from 'zod';
import { withTransaction } from '../../core/db/tx.ts';
import { signInRateLimit } from '../../core/http/rate-limit.ts';
import { requireUser, txScope } from '../../core/rbac/authorize.ts';
import {
  changePassword,
  confirmMfaEnrolment,
  signIn,
  signOut,
  startMfaEnrolment,
  verifyMfa,
} from './auth-service.ts';
import { buildMe } from './me.ts';

/** /auth/* routes (INTEGRATION_CONTRACTS §3). */
export function authRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const services = app.services;

  r.post(
    '/auth/sign-in',
    {
      config: { auth: 'public', rateLimit: signInRateLimit(services.rateLimits) },
      schema: {
        tags: ['auth'],
        summary: 'Sign in with login and password',
        description:
          'Creates a session cookie. When MFA is enrolled or required the session is limited until ' +
          '/auth/mfa/verify or /auth/mfa/enrol/confirm succeeds. Failures are generic (401); repeated ' +
          'failures lock the account temporarily (429 with Retry-After).',
        body: signInBodySchema,
        response: { 200: signInResponseSchema },
      },
    },
    async (request, reply) => signIn(services, request, reply, request.body),
  );

  r.post(
    '/auth/mfa/verify',
    {
      config: { auth: 'user_pending', rateLimit: signInRateLimit(services.rateLimits) },
      schema: {
        tags: ['auth'],
        summary: 'Verify the TOTP second factor for this session',
        body: mfaVerifyBodySchema,
        response: { 200: mfaVerifyResponseSchema },
      },
    },
    async (request, reply) => {
      const user = requireUser(request);
      const me = await verifyMfa(services, request, reply, user, request.body.code);
      return { status: 'ok' as const, user: me };
    },
  );

  r.post(
    '/auth/mfa/enrol',
    {
      config: { auth: 'user_pending' },
      schema: {
        tags: ['auth'],
        summary: 'Start TOTP enrolment (returns the secret and a QR code)',
        body: mfaEnrolBodySchema.nullish(),
        response: { 200: mfaEnrolResponseSchema },
      },
    },
    async (request) => startMfaEnrolment(services, request, requireUser(request)),
  );

  r.post(
    '/auth/mfa/enrol/confirm',
    {
      config: { auth: 'user_pending', rateLimit: signInRateLimit(services.rateLimits) },
      schema: {
        tags: ['auth'],
        summary: 'Confirm TOTP enrolment with a first code',
        body: mfaEnrolConfirmBodySchema,
        response: { 200: mfaVerifyResponseSchema },
      },
    },
    async (request, reply) => {
      const user = requireUser(request);
      const me = await confirmMfaEnrolment(services, request, reply, user, request.body.code);
      return { status: 'ok' as const, user: me };
    },
  );

  r.post(
    '/auth/sign-out',
    {
      config: { auth: 'user_pending' },
      schema: { tags: ['auth'], summary: 'End the current session', response: { 204: z.null() } },
    },
    async (request, reply) => {
      await signOut(services, request, reply, requireUser(request));
      return reply.code(204).send(null);
    },
  );

  r.get(
    '/auth/me',
    {
      config: { auth: 'user_pending' },
      schema: {
        tags: ['auth'],
        summary: 'Current user, roles, centers and permissions',
        response: { 200: meSchema },
      },
    },
    async (request) => {
      const user = requireUser(request);
      return withTransaction(
        services.db,
        txScope(request),
        (tx) => buildMe(tx, services.config, user),
        {
          readOnly: true,
        },
      );
    },
  );

  r.post(
    '/auth/password',
    {
      config: { auth: 'user_pending', rateLimit: signInRateLimit(services.rateLimits) },
      schema: {
        tags: ['auth'],
        summary: 'Change own password',
        description:
          'Requires the current password and a completed second factor. Other sessions of the user are ' +
          'ended; the current session continues with a new token.',
        body: passwordChangeBodySchema,
        response: { 200: mfaVerifyResponseSchema },
      },
    },
    async (request, reply) => {
      const me = await changePassword(services, request, reply, requireUser(request), request.body);
      return { status: 'ok' as const, user: me };
    },
  );
}
