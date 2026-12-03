import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { PresentItem } from '@bkl/contracts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import { Badge, Button, Table, TextField, type TableColumn } from '../../../shared/ui/index.ts';
import { filterPresent } from './model.ts';

/**
 * Zone 3, In the center now (FR-037, W11, NFR-073): count and list with display name, arrival time,
 * elapsed "so far", source and flags; "Presence not certain" for long open visits (BR-ATT-014,
 * FR-026). A search box answers "is this student here?" without leaving Today (F1, 2 steps).
 * Row actions: add the departure (FR-055 close-the-day path) and open the student profile.
 */
export interface InCenterNowProps {
  items: readonly PresentItem[];
  count: number;
  now: number;
  timeZone: string;
  canCheckOut: boolean;
  canOpenStudent: boolean;
  onCheckOut: (item: PresentItem) => void;
}

export function InCenterNow({
  items,
  count,
  now,
  timeZone,
  canCheckOut,
  canOpenStudent,
  onCheckOut,
}: InCenterNowProps) {
  const t = useT();
  const f = useFormat(timeZone);
  const [query, setQuery] = useState('');
  const shown = useMemo(() => filterPresent(items, query), [items, query]);
  const resultId = useId();

  const columns: TableColumn<PresentItem>[] = [
    {
      key: 'name',
      header: t('tdy.col.name'),
      isRowHeader: true,
      cell: (p) =>
        canOpenStudent ? (
          <Link to={`/staff/students/${p.student_id}`}>{p.display_name}</Link>
        ) : (
          p.display_name
        ),
    },
    { key: 'arrived', header: t('tdy.col.arrived'), cell: (p) => f.time(p.arrived_at) },
    {
      key: 'so_far',
      header: t('tdy.col.so_far'),
      // Recomputed from the arrival every 30 s; the server's so_far_min is the floor at fetch time.
      cell: (p) => f.elapsed(p.arrived_at, Math.max(now, Date.parse(p.arrived_at))),
    },
    { key: 'source', header: t('tdy.col.source'), cell: (p) => t(`stf.source.${p.source}`) },
    {
      key: 'flags',
      header: t('tdy.col.flags'),
      cell: (p) => {
        const flags = p.flags.filter((fl) => fl !== 'presence_uncertain');
        if (!p.presence_uncertain && flags.length === 0) return null;
        return (
          <span className="tdy-flags">
            {p.presence_uncertain ? (
              <Badge tone="attention">{t('stf.flag.presence_uncertain')}</Badge>
            ) : null}
            {flags.map((fl) => (
              <Badge key={fl} tone="neutral" icon={null}>
                {t(`stf.flag.${fl}`)}
              </Badge>
            ))}
          </span>
        );
      },
    },
    ...(canCheckOut
      ? [
          {
            key: 'actions',
            header: t('common.actions'),
            hideHeader: true,
            align: 'end' as const,
            cell: (p: PresentItem) => (
              <Button
                variant="row"
                onClick={() => onCheckOut(p)}
                aria-label={`${t('tdy.action.check_out')}: ${p.display_name}`}
              >
                {t('tdy.action.check_out')}
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <section className="tdy-zone tdy-present" aria-labelledby="tdy-present-title">
      <div className="tdy-zone__head">
        <h2 id="tdy-present-title" className="tdy-zone__title">
          {t('tdy.zone.present')}
        </h2>
        <span className="tdy-count">{t('tdy.strip.present', { n: f.number(count) })}</span>
      </div>
      {items.length > 0 ? (
        <div className="tdy-present__search">
          <TextField
            type="search"
            label={t('tdy.present.search')}
            hint={t('tdy.present.search_hint')}
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            aria-controls={resultId}
            autoComplete="off"
          />
          {query.trim() ? (
            <p id={resultId} className="tdy-muted" role="status">
              {shown.length === 0
                ? t('tdy.present.no_match', { q: query.trim() })
                : t('tdy.present.matches', {
                    n: f.number(shown.length),
                    total: f.number(items.length),
                  })}
            </p>
          ) : (
            <span id={resultId} hidden />
          )}
        </div>
      ) : null}
      <Table
        caption={t('tdy.zone.present')}
        columns={columns}
        rows={shown}
        rowKey={(p) => p.session_id}
        emptyText={
          items.length === 0
            ? t('tdy.present.none')
            : t('tdy.present.no_match', { q: query.trim() })
        }
        rowState={(p) => (p.presence_uncertain ? 'stale' : undefined)}
      />
    </section>
  );
}
