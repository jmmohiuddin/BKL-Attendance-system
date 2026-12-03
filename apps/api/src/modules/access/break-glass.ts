import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import {
  BREAK_GLASS_MAX_MINUTES,
  breakGlassCreateBodySchema,
  breakGlassGrantSchema,
  breakGlassListQuerySchema,
  endRoleBodySchema,
  idParamSchema,
  listResponseSchema,
  type BreakGlassGrant,
} from '@bkl/contracts';
import { requestActor } from '../../core/audit/context.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import { withTransaction, type Tx } from '../../core/db/tx.ts';
import { conflict, forbidden, notFound, unprocessable } from '../../core/errors/problem.ts';
import { decodeCursor, page } from '../../core/http/pagination.ts';
import {
  hasPermission,
  requirePermission,
  requireUser,
  txScope,
} from '../../core/rbac/authorize.ts';

/**
 * Break-glass support access (FR-077): a technical administrator activates time-limited access with
 * a reason (and ticket); it is audited, visible to HQ (break_glass.review) and can be revoked.
 * Effective permissions are BREAK_GLASS_PERMISSIONS in the grant's scope (core/rbac computeAccess).
 */

interface GrantRow {
  grant_id: string;
  user_id: string;
  user_login: string;
  center_id: string | null;
  reason: string;
  ticket_ref: string | null;
  granted_at: Date;
  expires_at: Date;
  ended_at: Date | null;
  ended_by: string | null;
  active: boolean;
}

const GRANT_COLUMNS = `g.grant_id, g.user_id, u.login AS user_login, g.center_id, g.reason, g.ticket_ref, g.granted_at,
  g.expires_at, g.ended_at, g.ended_by, (g.ended_at IS NULL AND g.expires_at > now()) AS active`;

function toGrant(r: GrantRow): BreakGlassGrant {
  return {
    grant_id: r.grant_id,
    user_id: r.user_id,
    user_login: r.user_login,
    center_id: r.center_id,
    reason: r.reason,
    ticket_ref: r.ticket_ref,
    granted_at: r.granted_at.toISOString(),
    expires_at: r.expires_at.toISOString(),
    ended_at: r.ended_at?.toISOString() ?? null,
    ended_by: r.ended_by,
    active: r.active,
  };
}

async function loadGrant(tx: Tx, grantId: string, forUpdate = false): Promise<GrantRow | null> {
  const { rows } = await tx.query<GrantRow>(
    `SELECT ${GRANT_COLUMNS} FROM break_glass_grant g JOIN staff_user u ON u.user_id = g.user_id
      WHERE g.grant_id = $1 ${forUpdate ? 'FOR UPDATE OF g' : ''}`,
    [grantId],
  );
  return rows[0] ?? null;
}

export function breakGlassRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db, settings } = app.services;

  r.post(
    '/break-glass',
    {
      schema: {
        tags: ['break-glass'],
        summary: 'Activate time-limited break-glass access',
        body: breakGlassCreateBodySchema,
        response: { 201: breakGlassGrantSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'break_glass.activate');
      const maxMin = Math.min(
        await settings.globalValue('break_glass_max_min'),
        BREAK_GLASS_MAX_MINUTES,
      );
      const body = request.body;
      if (body.duration_min > maxMin) {
        throw unprocessable(`Duration may be at most ${maxMin} minutes`, [
          { path: 'duration_min', message: `At most ${maxMin} minutes`, code: 'too_long' },
        ]);
      }
      const grant = await withTransaction(db, txScope(request), async (tx) => {
        if (body.center_id) {
          const c = await tx.query(
            `SELECT 1 FROM center WHERE center_id = $1 AND status = 'active'`,
            [body.center_id],
          );
          if (c.rows.length === 0) {
            throw unprocessable('Unknown or inactive center', [
              { path: 'center_id', message: 'Unknown or inactive center', code: 'unknown_center' },
            ]);
          }
        }
        const active = await tx.query(
          `SELECT 1 FROM break_glass_grant WHERE user_id = $1 AND ended_at IS NULL AND expires_at > now() FOR UPDATE`,
          [user.userId],
        );
        if (active.rows.length > 0)
          throw conflict('Break-glass access is already active', 'break_glass_active');
        const { rows } = await tx.query<{ grant_id: string }>(
          `INSERT INTO break_glass_grant (user_id, center_id, reason, ticket_ref, expires_at)
           VALUES ($1, $2, $3, $4, now() + make_interval(mins => $5)) RETURNING grant_id`,
          [user.userId, body.center_id, body.reason, body.ticket_ref ?? null, body.duration_min],
        );
        const g = (await loadGrant(tx, rows[0]!.grant_id))!;
        await writeAudit(tx, {
          ...requestActor(request),
          action: 'break_glass.activated',
          objectType: 'break_glass_grant',
          objectId: g.grant_id,
          centerId: g.center_id,
          after: {
            center_id: g.center_id,
            expires_at: g.expires_at.toISOString(),
            duration_min: body.duration_min,
            ticket_ref: g.ticket_ref,
          },
          reason: body.reason,
        });
        return toGrant(g);
      });
      return reply.code(201).send(grant);
    },
  );

  r.get(
    '/break-glass',
    {
      schema: {
        tags: ['break-glass'],
        summary: 'List break-glass activations (HQ review: all; technical admin: own)',
        querystring: breakGlassListQuerySchema,
        response: { 200: listResponseSchema(breakGlassGrantSchema) },
      },
    },
    async (request) => {
      const user = requireUser(request);
      const review = hasPermission(user, 'break_glass.review');
      if (!review && !hasPermission(user, 'break_glass.activate'))
        throw forbidden(undefined, 'missing_permission');
      const q = request.query;
      const cursor = decodeCursor(q.cursor);
      return withTransaction(
        db,
        txScope(request),
        async (tx) => {
          const params: unknown[] = [];
          const where: string[] = [];
          const p = (v: unknown) => {
            params.push(v);
            return `$${params.length}`;
          };
          if (!review) where.push(`g.user_id = ${p(user.userId)}`);
          if (q.active === true) where.push('g.ended_at IS NULL AND g.expires_at > now()');
          if (q.active === false) where.push('(g.ended_at IS NOT NULL OR g.expires_at <= now())');
          if (cursor)
            where.push(
              `(g.granted_at, g.grant_id) < (${p(String(cursor.k))}::timestamptz, ${p(cursor.id)}::uuid)`,
            );
          const { rows } = await tx.query<GrantRow>(
            `SELECT ${GRANT_COLUMNS} FROM break_glass_grant g JOIN staff_user u ON u.user_id = g.user_id
              ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
              ORDER BY g.granted_at DESC, g.grant_id DESC LIMIT ${p(q.limit + 1)}`,
            params,
          );
          const result = page(rows, q.limit, (g) => ({
            k: g.granted_at.toISOString(),
            id: g.grant_id,
          }));
          return { items: result.items.map(toGrant), next_cursor: result.next_cursor };
        },
        { readOnly: true },
      );
    },
  );

  r.post(
    '/break-glass/:id/revocation',
    {
      schema: {
        tags: ['break-glass'],
        summary: 'End a break-glass activation early (own grant, or HQ administrator)',
        params: idParamSchema,
        body: endRoleBodySchema.nullish(),
        response: { 200: breakGlassGrantSchema },
      },
    },
    async (request) => {
      const user = requireUser(request);
      return withTransaction(db, txScope(request), async (tx) => {
        const g = await loadGrant(tx, request.params.id, true);
        const canRevokeAny = hasPermission(user, 'users.manage');
        if (
          !g ||
          (g.user_id !== user.userId && !canRevokeAny && !hasPermission(user, 'break_glass.review'))
        ) {
          throw notFound();
        }
        if (g.user_id !== user.userId && !canRevokeAny)
          throw forbidden(undefined, 'missing_permission');
        if (!g.active) throw conflict('The activation has already ended', 'break_glass_ended');
        await tx.query(
          `UPDATE break_glass_grant SET ended_at = now(), ended_by = $2 WHERE grant_id = $1`,
          [g.grant_id, user.userId],
        );
        const updated = (await loadGrant(tx, g.grant_id))!;
        await writeAudit(tx, {
          ...requestActor(request),
          action: 'break_glass.revoked',
          objectType: 'break_glass_grant',
          objectId: g.grant_id,
          centerId: g.center_id,
          after: {
            ended_at: updated.ended_at?.toISOString() ?? null,
            by_owner: g.user_id === user.userId,
          },
          reason: request.body?.reason ?? null,
        });
        return toGrant(updated);
      });
    },
  );
}
