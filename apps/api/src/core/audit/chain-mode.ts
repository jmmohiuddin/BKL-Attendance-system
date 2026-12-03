import type { Db } from '../db/pool.ts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../db/tx.ts';
import { writeAudit } from './writer.ts';

/**
 * Audit chain mode (migration 0160, finding F-3).
 *
 *  - 'global'     one hash chain for every row (the behaviour before 0160). An installation upgraded
 *                 with audit rows starts here so that an older release can still run beside this one
 *                 during a rolling release, or after a rollback (OPS-003).
 *  - 'per_center' one chain per center plus the global chain; appends of different centers no longer
 *                 wait for each other. Older releases can no longer append (the trigger refuses rows
 *                 without chain_seq), so switch only once every instance runs this release.
 *
 * The switch is one-way and is recorded in the audit log in the same transaction (DOC-013 §14).
 */

export type AuditChainMode = 'global' | 'per_center';

export interface ChainModeStatus {
  mode: AuditChainMode;
  changedAt: string | null;
  /** Position of the newest row of the global chain. */
  globalHeadPosition: number;
  centerChains: number;
}

export async function chainModeStatus(tx: Tx): Promise<ChainModeStatus> {
  const { rows } = await tx.query<{
    chain_mode: AuditChainMode;
    chain_mode_changed_at: Date | null;
    last_seq: string;
    centers: number;
  }>(
    `SELECT h.chain_mode, h.chain_mode_changed_at, h.last_seq,
            (SELECT count(*)::int FROM audit_center_chain_head) AS centers
       FROM audit_chain_head h WHERE h.id = 1`,
  );
  const r = rows[0];
  if (!r) throw new Error('audit_chain_head is missing');
  return {
    mode: r.chain_mode,
    changedAt: r.chain_mode_changed_at ? r.chain_mode_changed_at.toISOString() : null,
    globalHeadPosition: Number(r.last_seq),
    centerChains: r.centers,
  };
}

export interface EnableCenterChainsResult {
  /** Mode before the call; 'per_center' means nothing changed. */
  previousMode: AuditChainMode;
  status: ChainModeStatus;
}

/**
 * Switch to per-center chains. Needs the schema OWNER connection (DATABASE_MIGRATION_URL): the function
 * is not executable by the application role. Idempotent; only an actual switch is audited.
 */
export async function enableCenterChains(db: Db, actor: string): Promise<EnableCenterChainsResult> {
  return withTransaction(db, { ...SYSTEM_SCOPE, actor }, async (tx) => {
    const { rows } = await tx.query<{ previous: AuditChainMode }>(
      'SELECT bkl_audit_enable_center_chains() AS previous',
    );
    const previousMode = rows[0]!.previous;
    const status = await chainModeStatus(tx);
    if (previousMode === 'global') {
      await writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 'audit.chain_mode_changed',
        objectType: 'audit_chain',
        objectRef: 'chain_mode',
        before: { chain_mode: 'global' },
        after: { chain_mode: 'per_center', global_head_position: status.globalHeadPosition },
        reason: actor,
      });
    }
    return { previousMode, status };
  });
}
