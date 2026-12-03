import type { FastifyRequest } from 'fastify';
import type { AuditEntry } from './writer.ts';

/** Actor fields of an audit entry for the current request (user, device or anonymous system). */
export function requestActor(
  request: FastifyRequest,
): Pick<AuditEntry, 'actorType' | 'actorId' | 'ipOrDevice' | 'requestId'> {
  const p = request.principal;
  if (p?.kind === 'user') {
    return {
      actorType: 'user',
      actorId: p.userId,
      ipOrDevice: request.ip,
      requestId: String(request.id),
    };
  }
  if (p?.kind === 'device') {
    return {
      actorType: 'device',
      actorId: p.deviceId,
      ipOrDevice: `device:${p.deviceId}`.slice(0, 64),
      requestId: String(request.id),
    };
  }
  return {
    actorType: 'system',
    actorId: null,
    ipOrDevice: request.ip,
    requestId: String(request.id),
  };
}
