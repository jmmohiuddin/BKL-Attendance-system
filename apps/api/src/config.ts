import { z } from 'zod';
import { registerKeyRing } from './core/crypto/index.ts';

/**
 * Environment configuration (secrets only from the environment, SEC-022). Parsed once at start-up;
 * invalid configuration stops the process with a message that names the variable, never its value.
 */

const base64Secret = (minBytes: number, exactBytes?: number) =>
  z
    .string()
    .min(1)
    .superRefine((value, ctx) => {
      if (/replace|change-?me|example/i.test(value)) {
        ctx.addIssue({ code: 'custom', message: 'placeholder value; generate a real secret' });
        return;
      }
      let buf: Buffer;
      try {
        buf = Buffer.from(value, 'base64');
      } catch {
        ctx.addIssue({ code: 'custom', message: 'must be base64' });
        return;
      }
      if (exactBytes !== undefined && buf.length !== exactBytes) {
        ctx.addIssue({ code: 'custom', message: `must decode to exactly ${exactBytes} bytes` });
      } else if (buf.length < minBytes) {
        ctx.addIssue({ code: 'custom', message: `must decode to at least ${minBytes} bytes` });
      }
    })
    .transform((value) => Buffer.from(value, 'base64'));

const booleanString = z
  .enum(['true', 'false', '1', '0', ''])
  .optional()
  .transform((v) => v === 'true' || v === '1');

const trustProxy = z
  .string()
  .optional()
  .transform((v): boolean | number | string => {
    if (v === undefined || v === '' || v === 'false' || v === '0') return false;
    if (v === 'true') return true;
    if (/^\d+$/.test(v)) return Number(v);
    return v; // comma-separated addresses / CIDRs
  });

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  BASE_URL: z.url(),
  TRUST_PROXY: trustProxy,
  DATABASE_URL: z.string().min(1),
  DATABASE_APP_ROLE: z
    .string()
    .regex(/^[a-z_][a-z0-9_]*$/)
    .or(z.literal(''))
    .default('bkl_app'),
  DATABASE_MIGRATION_URL: z.string().min(1).optional(),
  DATABASE_APP_LOGIN_USER: z
    .string()
    .regex(/^[a-z_][a-z0-9_]*$/)
    .optional()
    .or(z.literal('').transform(() => undefined)),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(20),
  // Wait for a pooled connection before answering 503 + Retry-After (R-2, F-2): writes and scans,
  // and the shorter one for interactive GET/HEAD reads (capped at the write value).
  DATABASE_POOL_ACQUIRE_TIMEOUT_MS: z.coerce.number().int().min(100).max(60_000).default(10_000),
  DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(60_000)
    .default(3_000),
  DATABASE_URL_TEST: z.string().optional(),
  SESSION_SECRET: base64Secret(32),
  CREDENTIAL_PEPPER: base64Secret(32),
  DATA_ENCRYPTION_KEY: base64Secret(32, 32),
  // Key rotation window (OPS-012, runbook "Key and pepper rotation"): the key or pepper being
  // replaced. Set only while `rotate-keys` re-keys the stored data, then removed.
  CREDENTIAL_PEPPER_PREVIOUS: z
    .literal('')
    .transform(() => undefined)
    .or(base64Secret(32))
    .optional(),
  DATA_ENCRYPTION_KEY_PREVIOUS: z
    .literal('')
    .transform(() => undefined)
    .or(base64Secret(32, 32))
    .optional(),
  API_DOCS_IN_PRODUCTION: booleanString,
  JOBS_ENABLED: z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((v) => v === undefined || v === 'true' || v === '1'),
  BACKUP_S3_BUCKET: z.string().optional(),
  BACKUP_S3_REGION: z.string().optional(),
  BACKUP_ENCRYPTION_RECIPIENT: z.string().optional(),
  BACKUP_RETENTION_DAILY: z.coerce.number().int().min(1).optional(),
});

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  isProduction: boolean;
  port: number;
  host: string;
  logLevel: string;
  baseUrl: string;
  /** True when cookies must carry the Secure attribute (https base URL or production). */
  secureCookies: boolean;
  trustProxy: boolean | number | string;
  database: {
    url: string;
    appRole: string | null;
    migrationUrl: string;
    appLoginUser: string | undefined;
    poolMax: number;
    /** Longest wait for a pooled connection (writes, scans, sync, jobs). */
    acquireTimeoutMs: number;
    /** Wait for a pooled connection on GET/HEAD requests (never above acquireTimeoutMs). */
    readAcquireTimeoutMs: number;
  };
  secrets: {
    sessionSecret: Buffer;
    credentialPepper: Buffer;
    dataEncryptionKey: Buffer;
    /** Previous pepper, only during a rotation window (lookups also try it). */
    credentialPepperPrevious?: Buffer | undefined;
    /** Previous data key, only during a rotation window (decrypt also accepts it). */
    dataEncryptionKeyPrevious?: Buffer | undefined;
  };
  apiDocsInProduction: boolean;
  jobsEnabled: boolean;
  version: string;
  commit: string | null;
}

export class ConfigError extends Error {
  override readonly name = 'ConfigError';
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new ConfigError(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  const e = parsed.data;
  if (e.CREDENTIAL_PEPPER_PREVIOUS?.equals(e.CREDENTIAL_PEPPER)) {
    throw new ConfigError(
      'Invalid environment configuration:\n  CREDENTIAL_PEPPER_PREVIOUS: must differ from CREDENTIAL_PEPPER',
    );
  }
  if (e.DATA_ENCRYPTION_KEY_PREVIOUS?.equals(e.DATA_ENCRYPTION_KEY)) {
    throw new ConfigError(
      'Invalid environment configuration:\n  DATA_ENCRYPTION_KEY_PREVIOUS: must differ from DATA_ENCRYPTION_KEY',
    );
  }
  registerKeyRing(
    e.CREDENTIAL_PEPPER,
    e.CREDENTIAL_PEPPER_PREVIOUS ? [e.CREDENTIAL_PEPPER_PREVIOUS] : [],
  );
  registerKeyRing(
    e.DATA_ENCRYPTION_KEY,
    e.DATA_ENCRYPTION_KEY_PREVIOUS ? [e.DATA_ENCRYPTION_KEY_PREVIOUS] : [],
  );
  const isProduction = e.NODE_ENV === 'production';
  if (isProduction && !e.BASE_URL.startsWith('https://')) {
    throw new ConfigError(
      'Invalid environment configuration:\n  BASE_URL: must be https in production',
    );
  }
  return {
    nodeEnv: e.NODE_ENV,
    isProduction,
    port: e.PORT,
    host: e.HOST,
    logLevel: e.LOG_LEVEL,
    baseUrl: e.BASE_URL.replace(/\/+$/, ''),
    secureCookies: isProduction || e.BASE_URL.startsWith('https://'),
    trustProxy: e.TRUST_PROXY,
    database: {
      url: e.DATABASE_URL,
      appRole: e.DATABASE_APP_ROLE === '' ? null : e.DATABASE_APP_ROLE,
      migrationUrl: e.DATABASE_MIGRATION_URL ?? e.DATABASE_URL,
      appLoginUser: e.DATABASE_APP_LOGIN_USER,
      poolMax: e.DATABASE_POOL_MAX,
      acquireTimeoutMs: e.DATABASE_POOL_ACQUIRE_TIMEOUT_MS,
      readAcquireTimeoutMs: Math.min(
        e.DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS,
        e.DATABASE_POOL_ACQUIRE_TIMEOUT_MS,
      ),
    },
    secrets: {
      sessionSecret: e.SESSION_SECRET,
      credentialPepper: e.CREDENTIAL_PEPPER,
      dataEncryptionKey: e.DATA_ENCRYPTION_KEY,
      credentialPepperPrevious: e.CREDENTIAL_PEPPER_PREVIOUS,
      dataEncryptionKeyPrevious: e.DATA_ENCRYPTION_KEY_PREVIOUS,
    },
    apiDocsInProduction: e.API_DOCS_IN_PRODUCTION,
    jobsEnabled: e.JOBS_ENABLED,
    version: env.npm_package_version ?? env.APP_VERSION ?? '0.1.0',
    commit: env.GIT_COMMIT ?? null,
  };
}
