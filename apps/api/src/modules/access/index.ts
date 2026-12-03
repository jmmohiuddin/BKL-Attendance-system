import type { FastifyPluginAsync } from 'fastify';
import type { ModuleDefinition } from '../registry.ts';
import { authRoutes } from './auth-routes.ts';
import { breakGlassRoutes } from './break-glass.ts';
import { usersRoutes } from './users-routes.ts';

/**
 * Module 'access': staff sign-in, MFA, sessions, password policy, users and role assignments,
 * break-glass (FR-071..FR-077). Authorization helpers for other modules live in core/rbac.
 */
const plugin: FastifyPluginAsync = (app) => {
  authRoutes(app);
  usersRoutes(app);
  breakGlassRoutes(app);
  return Promise.resolve();
};

export const accessModule: ModuleDefinition = { name: 'access', plugin };

export { checkPassword, commonPasswords } from './password-policy.ts';
export { hashPassword, verifyPassword } from './password-hash.ts';
export { totpCode, verifyTotp } from './totp.ts';
