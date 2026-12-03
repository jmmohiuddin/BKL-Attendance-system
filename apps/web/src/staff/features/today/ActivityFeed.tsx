import { Link } from 'react-router';
import type { ActivityItem, ActivityKind, SourceMark } from '@bkl/contracts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Button,
  Checkbox,
  cx,
  Icon,
  type BadgeTone,
  type IconName,
} from '../../../shared/ui/index.ts';

/**
 * Zone 4, Recent activity (FR-039, DOC-019): newest first; time, student (or the masked code of a
 * rejected scan), what happened, the stay of a departure (whole minutes rounded down,
 * BR-ATT-012) and the source mark (scanned, added by staff, corrected, synced late), with a
 * "helped by staff" mark on assisted scans (UX-024). A corrected row links to the visit and its
 * correction history (TC-FR-005). Voided rows stay visible, struck through and labelled. New rows
 * are announced politely by the page (UX-015).
 */

const KIND_TONE: Record<ActivityKind, BadgeTone> = {
  arrival: 'arrival',
  departure: 'departure',
  rejected: 'danger',
  ignored_repeat: 'neutral',
};
const KIND_ICON: Record<ActivityKind, IconName> = {
  arrival: 'arrow-in',
  departure: 'wave',
  rejected: 'alert-circle',
  ignored_repeat: 'dot',
};
const MARK_TONE: Record<SourceMark, BadgeTone> = {
  scanned: 'neutral',
  manual: 'info',
  corrected: 'attention',
  synced_late: 'info',
};

export interface ActivityFeedProps {
  items: readonly ActivityItem[];
  showRejected: boolean;
  onShowRejectedChange: (value: boolean) => void;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  timeZone: string;
  /** Corrected rows link to the visit detail (needs attendance.read; TC-FR-005). */
  canOpenVisit?: boolean;
}

export function ActivityFeed({
  items,
  showRejected,
  onShowRejectedChange,
  hasMore,
  loadingMore,
  onLoadMore,
  timeZone,
  canOpenVisit = false,
}: ActivityFeedProps) {
  const t = useT();
  const f = useFormat(timeZone);
  const shown = showRejected
    ? items
    : items.filter((a) => a.kind === 'arrival' || a.kind === 'departure');

  return (
    <section className="tdy-zone tdy-activity" aria-labelledby="tdy-activity-title">
      <div className="tdy-zone__head">
        <h2 id="tdy-activity-title" className="tdy-zone__title">
          {t('tdy.zone.activity')}
        </h2>
        <Checkbox
          label={t('tdy.activity.show_rejected')}
          checked={showRejected}
          onChange={(e) => onShowRejectedChange(e.currentTarget.checked)}
        />
      </div>
      {shown.length === 0 ? (
        <p className="tdy-empty">
          <Icon name="info" size={16} />
          {t('tdy.activity.none')}
        </p>
      ) : (
        <ol className="tdy-feed" aria-labelledby="tdy-activity-title">
          {shown.map((a) => {
            const voided = a.event_status === 'voided';
            const who =
              a.display_name ??
              (a.value_masked
                ? t('tdy.attn.code', { code: a.value_masked })
                : t('tdy.activity.unknown_student'));
            return (
              <li key={a.activity_id} className={cx('tdy-feed__row', voided && 'is-voided')}>
                <time className="tdy-feed__time" dateTime={a.at}>
                  {f.time(a.at)}
                </time>
                <span className="tdy-feed__who">{who}</span>
                <span className="tdy-feed__what">
                  <Badge tone={KIND_TONE[a.kind]} icon={KIND_ICON[a.kind]}>
                    {t(`tdy.kind.${a.kind}`)}
                  </Badge>
                  {a.kind === 'rejected' && a.outcome ? (
                    <span className="tdy-muted">{t(`stf.outcome.${a.outcome}`)}</span>
                  ) : null}
                  {a.kind === 'departure' && a.duration_min !== null ? (
                    <span className="tdy-muted">
                      {t('tdy.activity.stayed', { duration: f.duration(a.duration_min * 60) })}
                    </span>
                  ) : null}
                </span>
                <span className="tdy-feed__mark">
                  <span className="bkl-visually-hidden">{t('tdy.col.mark')}: </span>
                  <Badge tone={MARK_TONE[a.source_mark]} icon={null}>
                    {t(`tdy.mark.${a.source_mark}`)}
                  </Badge>
                  {a.assisted ? (
                    <Badge tone="info" icon={null}>
                      {t('stf.flag.assisted')}
                    </Badge>
                  ) : null}
                  {canOpenVisit && a.source_mark === 'corrected' && a.session_id ? (
                    <Link className="tdy-link" to={`/staff/history/sessions/${a.session_id}`}>
                      {t('tdy.activity.view_correction')}
                      <span className="bkl-visually-hidden">: {who}</span>
                    </Link>
                  ) : null}
                  {voided ? (
                    <Badge tone="danger" icon="close">
                      {t('tdy.activity.voided')}
                    </Badge>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {hasMore ? (
        <Button variant="ghost" busy={loadingMore} onClick={onLoadMore}>
          {t('tdy.activity.more')}
        </Button>
      ) : null}
    </section>
  );
}
