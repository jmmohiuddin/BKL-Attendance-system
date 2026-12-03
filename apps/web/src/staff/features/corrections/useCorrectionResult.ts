import { useCallback } from 'react';
import type { Correction } from '@bkl/contracts';
import { useT } from '../../../shared/i18n/index.ts';
import { useToast } from '../../../shared/ui/index.ts';
import { correctionsApi } from './api.ts';
import { correctionProblemText } from './common.tsx';

/** Longest undo window the server allows (setting correction_undo_s, max 60 s). */
const MAX_UNDO_MS = 60_000;

/**
 * Undo time of a just-saved correction (FR-052, UX-022). The server's `undo_until` decides; it is
 * measured from the server's own application time so a wrong clock on this computer cannot stretch
 * or shorten the window (a late click would be refused with undo_expired anyway).
 */
export function undoRemainingMs(c: Correction): number {
  if (!c.undo_until) return 0;
  const from = Date.parse(c.application?.applied_at ?? c.created_at);
  const left = Date.parse(c.undo_until) - from;
  return Number.isFinite(left) ? Math.max(0, Math.min(left, MAX_UNDO_MS)) : 0;
}

/**
 * After a correction request: a toast that says what happened in plain words. Routine corrections
 * that applied at once get the 10-second Undo (DOC-010 §14); corrections waiting for approval say
 * so (four-eyes, BR-ATT-026). `onChanged` refreshes the screen after the save and after an undo.
 */
export function useCorrectionResult(onChanged: () => void) {
  const t = useT();
  const { show } = useToast();
  return useCallback(
    (c: Correction) => {
      onChanged();
      if (c.approval_status === 'pending') {
        show({ message: t('cor.sent_for_approval'), tone: 'info' });
        return;
      }
      const remaining = undoRemainingMs(c);
      if (remaining < 1000) {
        show({ message: t('cor.saved') });
        return;
      }
      show({
        message: t('cor.saved'),
        durationMs: remaining,
        undo: async () => {
          try {
            await correctionsApi.undo(c.correction_id);
          } catch (e) {
            show({ message: correctionProblemText(t, e), tone: 'danger' });
            onChanged();
            throw e;
          }
          onChanged();
        },
      });
    },
    [onChanged, show, t],
  );
}
