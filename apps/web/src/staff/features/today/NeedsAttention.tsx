import { useState } from 'react';
import type { AttentionItem, MessageKey, Permission } from '@bkl/contracts';
import { isProblem } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import { Badge, Button, Icon, useToast } from '../../../shared/ui/index.ts';
import { todayApi } from './api.ts';
import { FIX_ACTION, FIX_PERMISSIONS, fixAvailable, type FixAction } from './model.ts';

/**
 * Zone 2, Needs attention (FR-040, DOC-008 §3 level 2): one queue, oldest first, each item with a
 * one-click route to its fix, "I am on it" (acknowledge) and Dismiss where the server allows it
 * (station conditions clear by themselves; unresolved visits are resolved on the visit).
 * Items arrive with live events but never open a dialog (UX-015).
 */

export interface NeedsAttentionProps {
  centerId: string;
  items: readonly AttentionItem[];
  count: number;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  timeZone: string;
  hasAnyPermission: (ps: readonly Permission[]) => boolean;
  /** Label of a station of the center, for station items. */
  stationLabel: (id: string) => string | null;
  /** Run the item's fix (open the panel, navigate…). */
  onFix: (item: AttentionItem, action: FixAction) => void;
  /** Refetch after acknowledge / dismiss. */
  onChanged: () => void;
}

function subjectText(
  item: AttentionItem,
  t: ReturnType<typeof useT>,
  stationLabel: (id: string) => string | null,
): string | null {
  if (item.display_name) return item.display_name;
  if (item.value_masked) return t('tdy.attn.code', { code: item.value_masked });
  if (item.device_id) {
    const label = stationLabel(item.device_id);
    if (label) return t('tdy.attn.station', { label });
  }
  return null;
}

export function NeedsAttention({
  centerId,
  items,
  count,
  hasMore,
  loadingMore,
  onLoadMore,
  timeZone,
  hasAnyPermission,
  onFix,
  onChanged,
  stationLabel,
}: NeedsAttentionProps) {
  const t = useT();
  const f = useFormat(timeZone);
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  async function act(item: AttentionItem, what: 'acknowledge' | 'dismiss') {
    setBusy(`${what}:${item.item_key}`);
    try {
      if (what === 'acknowledge') await todayApi.acknowledge(centerId, item);
      else await todayApi.dismiss(centerId, item);
      toast.show({
        message: t(what === 'acknowledge' ? 'tdy.attn.ack_done' : 'tdy.attn.dismissed'),
      });
    } catch (e: unknown) {
      const message = isProblem(e, 'conflict')
        ? t('tdy.attn.already_resolved')
        : isProblem(e)
          ? t(e.messageKey)
          : t('err.unknown');
      toast.show({ message, tone: 'danger' });
    } finally {
      setBusy(null);
      onChanged();
    }
  }

  return (
    <section className="tdy-zone tdy-attention" aria-labelledby="tdy-attn-title">
      <div className="tdy-zone__head">
        <h2 id="tdy-attn-title" className="tdy-zone__title">
          {t('tdy.zone.attention')}
        </h2>
        {count > 0 ? (
          <span className="tdy-muted">{t('tdy.attn.count', { n: f.number(count) })}</span>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="tdy-empty">
          <Icon name="check" size={16} />
          {t('tdy.attn.none')}
        </p>
      ) : (
        <ol className="tdy-attn__list">
          {items.map((item) => {
            const action = FIX_ACTION[item.fix];
            const canFix = fixAvailable(item) && hasAnyPermission(FIX_PERMISSIONS[action]);
            const subject = subjectText(item, t, stationLabel);
            const unsent =
              item.kind === 'unsent' && typeof item.detail['queue_depth'] === 'number'
                ? item.detail['queue_depth']
                : null;
            const kindKey = `tdy.attn.kind.${item.kind}` as MessageKey;
            const fixKey = `tdy.attn.fix.${item.fix}` as MessageKey;
            return (
              <li key={item.item_key} className="tdy-attn__item">
                <div className="tdy-attn__main">
                  <p className="tdy-attn__kind">
                    <Icon name="warning" size={16} />
                    <strong>{t(kindKey)}</strong>
                    {subject ? <span> · {subject}</span> : null}
                  </p>
                  <p className="tdy-attn__meta tdy-muted">
                    {t('tdy.attn.since', { time: f.time(item.raised_at) })}
                    {unsent !== null
                      ? ` · ${t('tdy.attn.unsent_detail', { n: f.number(unsent) })}`
                      : null}
                    {item.outcome ? ` · ${t(`stf.outcome.${item.outcome}`)}` : null}
                  </p>
                  {item.status === 'acknowledged' ? (
                    <Badge tone="info" icon="user-shield">
                      {t('tdy.attn.acknowledged')}
                    </Badge>
                  ) : null}
                </div>
                <div className="tdy-attn__actions">
                  {canFix && action !== 'acknowledge' ? (
                    <Button variant="row" onClick={() => onFix(item, action)}>
                      {t(fixKey)}
                    </Button>
                  ) : null}
                  {item.status === 'open' ? (
                    <Button
                      variant="row"
                      busy={busy === `acknowledge:${item.item_key}`}
                      onClick={() => void act(item, 'acknowledge')}
                    >
                      {action === 'acknowledge' ? t(fixKey) : t('tdy.attn.acknowledge')}
                    </Button>
                  ) : null}
                  {item.can_dismiss ? (
                    <Button
                      variant="row"
                      busy={busy === `dismiss:${item.item_key}`}
                      onClick={() => void act(item, 'dismiss')}
                    >
                      {t('tdy.attn.dismiss')}
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {hasMore ? (
        <Button variant="ghost" busy={loadingMore} onClick={onLoadMore}>
          {t('tdy.attn.more')}
        </Button>
      ) : null}
    </section>
  );
}
