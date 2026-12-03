import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
} from 'fastify-type-provider-zod';
import {
  PROBLEM_CATALOGUE,
  PROBLEM_CONTENT_TYPE,
  type Problem,
  type ProblemSlug,
} from '@bkl/contracts';
import { AppError, isAppError } from './problem.ts';

/**
 * Global problem+json rendering (API-002, DOC-015 §14). No stack traces or internal messages are ever
 * returned to the client (SEC-030); 5xx details are logged with the request id only.
 */

export function problemTypeUri(baseUrl: string, slug: ProblemSlug): string {
  return `${baseUrl}/problems/${slug}`;
}

export function buildProblem(baseUrl: string, request: FastifyRequest, err: AppError): Problem {
  const body: Problem = {
    type: problemTypeUri(baseUrl, err.slug),
    title: PROBLEM_CATALOGUE[err.slug].title,
    status: err.status,
    request_id: String(request.id),
    instance: request.url.split('?')[0] ?? request.url,
  };
  if (err.detail) body.detail = err.detail;
  if (err.code) body.code = err.code;
  if (err.errors?.length) body.errors = err.errors;
  if (err.display) body.display = err.display;
  return body;
}

export function sendProblem(
  baseUrl: string,
  request: FastifyRequest,
  reply: FastifyReply,
  err: AppError,
) {
  if (err.headers) for (const [k, v] of Object.entries(err.headers)) void reply.header(k, v);
  return reply
    .code(err.status)
    .header('content-type', `${PROBLEM_CONTENT_TYPE}; charset=utf-8`)
    .header('cache-control', 'no-store')
    .serializer((payload: unknown) => JSON.stringify(payload))
    .send(buildProblem(baseUrl, request, err));
}

interface PgLikeError {
  code?: string;
  constraint?: string;
  routine?: string;
  severity?: string;
}

function isPgError(err: unknown): err is PgLikeError & Error {
  return (
    err instanceof Error &&
    typeof (err as PgLikeError).code === 'string' &&
    /^[0-9A-Z]{5}$/.test((err as PgLikeError).code ?? '') &&
    typeof (err as PgLikeError).severity === 'string'
  );
}

/** Translate known failures into problems; unknown errors become 500 server-error. */
export function toAppError(err: unknown): AppError {
  if (isAppError(err)) return err;

  if (hasZodFastifySchemaValidationErrors(err)) {
    return new AppError('validation-error', {
      status: 400,
      detail: 'Request validation failed',
      errors: err.validation.map((v) => ({
        path: [
          err.validationContext,
          ...(v.instancePath ? v.instancePath.split('/').filter(Boolean) : []),
        ]
          .filter(Boolean)
          .join('.'),
        message: v.message ?? 'Invalid value',
      })),
      cause: err,
    });
  }

  if (isPgError(err)) {
    switch (err.code) {
      case '23505': // unique_violation
      case '23P01': // exclusion_violation
        return new AppError('conflict', {
          detail: 'The change conflicts with an existing record',
          code: err.constraint ?? 'unique',
          cause: err,
        });
      case '23514': // check_violation
      case '23502': // not_null_violation
      case '22P02': // invalid_text_representation
      case '22001': // string_data_right_truncation
      case '22007': // invalid_datetime_format
      case '22008': // datetime_field_overflow
        return new AppError('validation-error', {
          status: 422,
          detail: 'The change violates a data rule',
          code: err.constraint ?? err.code,
          cause: err,
        });
      case '23503': // foreign_key_violation
        return new AppError('validation-error', {
          status: 422,
          detail: 'A referenced record does not exist',
          code: err.constraint ?? 'foreign_key',
          cause: err,
        });
      case '42501': // insufficient_privilege (ledger immutability, RLS)
        return new AppError('forbidden', { detail: 'Operation not permitted', cause: err });
      case '40001':
      case '40P01':
      case '57014': // query_canceled (statement timeout)
      case '53300': // too_many_connections
      case '57P01': // admin_shutdown
        return new AppError('service-unavailable', { headers: { 'retry-after': '1' }, cause: err });
      default:
        return new AppError('server-error', { cause: err });
    }
  }

  const fe = err as Partial<FastifyError> & { statusCode?: number };
  if (fe && typeof fe === 'object') {
    switch (fe.code) {
      case 'FST_ERR_CTP_INVALID_MEDIA_TYPE':
        return new AppError('unsupported-media-type', { cause: err });
      case 'FST_ERR_CTP_BODY_TOO_LARGE':
        return new AppError('payload-too-large', { cause: err });
      case 'FST_ERR_CTP_INVALID_JSON_BODY':
      case 'FST_ERR_CTP_EMPTY_JSON_BODY':
      case 'FST_ERR_CTP_INVALID_CONTENT_LENGTH':
        return new AppError('validation-error', {
          status: 400,
          detail: 'Malformed request body',
          cause: err,
        });
      case 'FST_ERR_VALIDATION':
        return new AppError('validation-error', {
          status: 400,
          detail: 'Request validation failed',
          cause: err,
        });
      default:
        break;
    }
    if (fe.statusCode === 429) {
      return new AppError('rate-limited', { cause: err });
    }
    if (typeof fe.statusCode === 'number' && fe.statusCode >= 400 && fe.statusCode < 500) {
      const status = fe.statusCode;
      const slug: ProblemSlug =
        status === 401
          ? 'unauthenticated'
          : status === 403
            ? 'forbidden'
            : status === 404
              ? 'not-found'
              : status === 405
                ? 'method-not-allowed'
                : status === 409
                  ? 'conflict'
                  : status === 413
                    ? 'payload-too-large'
                    : status === 415
                      ? 'unsupported-media-type'
                      : 'validation-error';
      return new AppError(slug, { status, cause: err });
    }
  }
  return new AppError('server-error', { cause: err });
}

/**
 * Fastify `frameworkErrors` option: errors raised by the router before a route is matched (a
 * malformed percent-encoded URL, a path parameter over maxParamLength). Without it Fastify writes a
 * raw JSON body that echoes the requested path, carries an internal error code and skips the
 * security headers (SEC-030, SEC-008). Here they become ordinary problem documents; the path is not
 * echoed (instance omitted).
 */
export function frameworkErrorHandler(baseUrl: string) {
  return (err: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    const status = err.code === 'FST_ERR_MAX_PARAM_LENGTH' ? 414 : 400;
    const body: Problem = {
      type: problemTypeUri(baseUrl, 'validation-error'),
      title: PROBLEM_CATALOGUE['validation-error'].title,
      status,
      request_id: String(request.id),
      detail: status === 414 ? 'A path parameter is too long' : 'Malformed request URL',
    };
    const text = JSON.stringify(body);
    // Written directly: no route context exists yet, so route hooks (and helmet) cannot run.
    reply.raw.writeHead(status, {
      'content-type': `${PROBLEM_CONTENT_TYPE}; charset=utf-8`,
      'content-length': Buffer.byteLength(text),
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      'strict-transport-security': 'max-age=31536000; includeSubDomains',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
      'cross-origin-opener-policy': 'same-origin',
      'x-request-id': String(request.id),
    });
    reply.raw.end(text);
  };
}

/**
 * PostgreSQL echoes the offending input in some messages (e.g. `invalid input syntax for type uuid:
 * "<value>"`, `invalid input value for enum x: "<value>"`, `Key (login)=(<value>)`). That value can
 * be a name or a full code, so it is masked before the message reaches the technical log (SEC-030,
 * NFR-059). Constraint and relation names are kept for diagnosis.
 */
export function redactErrorMessage(message: string): string {
  return message
    .replace(
      /(invalid input (?:syntax|value) for [^:\n]{1,80}: )"[^\n]*?"(?=\s|$)/g,
      '$1"[redacted]"',
    )
    .replace(
      /(\bKey \([^)\n]{1,200}\)=)\([^\n]*?\)(?= already exists| is not present| conflicts|\s|$)/g,
      '$1([redacted])',
    )
    .replace(/(\bFailing row contains )\([^\n]*\)/g, '$1([redacted])');
}

export function registerErrorHandling(app: FastifyInstance, baseUrl: string): void {
  app.setErrorHandler((err, request, reply) => {
    const appErr = toAppError(err);
    if (appErr.status >= 500) {
      const cause = appErr.cause ?? err;
      request.log.error(
        {
          err:
            cause instanceof Error
              ? {
                  type: cause.name,
                  message: redactErrorMessage(cause.message),
                  stack: redactErrorMessage(cause.stack ?? ''),
                  code: (cause as PgLikeError).code,
                }
              : cause,
          serialization: isResponseSerializationError(err),
        },
        'request failed',
      );
    } else if (appErr.status !== 401 && appErr.status !== 404) {
      request.log.info(
        { problem: appErr.slug, code: appErr.code, status: appErr.status },
        'request rejected',
      );
    }
    return sendProblem(baseUrl, request, reply, appErr);
  });

  app.setNotFoundHandler((request, reply) =>
    sendProblem(baseUrl, request, reply, new AppError('not-found')),
  );
}
