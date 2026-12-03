import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { SESSION_FLAGS, SESSION_STATES, SOURCE_MARKS, type MessageKey } from '@bkl/contracts';
import type { useFormat, TFunction } from '../../../shared/i18n/index.ts';
import { Badge } from '../../../shared/ui/index.ts';
import { flagKey, flagTone, SOURCE_KEY, STATE_KEY, STATE_TONE } from './labels.ts';

/**
 * Small presentational parts shared by the report screens and the print view: status and source
 * chips, mark lists, the totals list, student links and the legend (DOC-010 §5: colour never
 * carries meaning alone; every chip has an icon and words).
 */

export type Formatters = ReturnType<typeof useFormat>;

export interface CellContext {
  t: TFunction;
  f: Formatters;
  /** Student names link to the student profile (needs students.read; never in print). */
  linkStudents: boolean;
}

export function StudentName({
  ctx,
  studentId,
  name,
  number,
}: {
  ctx: CellContext;
  studentId: string | null;
  name: string | null;
  number?: string | null;
}) {
  const label = name ?? ctx.t('rpt.unknown_student');
  return (
    <span className="rpt-student">
      {ctx.linkStudents && studentId ? (
        <Link to={`/staff/students/${studentId}`} className="rpt-student__name">
          {label}
        </Link>
      ) : (
        <span className="rpt-student__name">{label}</span>
      )}
      {number ? <span className="rpt-student__number">{number}</span> : null}
    </span>
  );
}

export function StateChip({ ctx, state }: { ctx: CellContext; state: string }) {
  const key = STATE_KEY[state as keyof typeof STATE_KEY] as MessageKey | undefined;
  return (
    <Badge tone={STATE_TONE[state as keyof typeof STATE_TONE] ?? 'neutral'}>
      {key ? ctx.t(key) : state}
    </Badge>
  );
}

export function SourceChip({
  ctx,
  mark,
  assisted = false,
}: {
  ctx: CellContext;
  mark: string;
  /** UX-024: a staff member helped with the scan or entered it with the student. */
  assisted?: boolean;
}) {
  const key = SOURCE_KEY[mark as keyof typeof SOURCE_KEY] as MessageKey | undefined;
  return (
    <span className="rpt-source">
      <Badge tone="neutral" icon={null}>
        {key ? ctx.t(key) : mark}
      </Badge>
      {assisted ? (
        <Badge tone="neutral" icon={null}>
          {ctx.t('stf.flag.assisted')}
        </Badge>
      ) : null}
    </span>
  );
}

/** Marks (flags or review reasons) as a list of chips; nothing when there are none. */
export function MarkList({ ctx, marks }: { ctx: CellContext; marks: readonly string[] }) {
  if (marks.length === 0) return null;
  return (
    <ul className="rpt-marks">
      {marks.map((m) => {
        const key = flagKey(m);
        return (
          <li key={m}>
            <Badge tone={flagTone(m)}>{key ? ctx.t(key) : m}</Badge>
          </li>
        );
      })}
    </ul>
  );
}

export interface TotalItem {
  label: string;
  value: ReactNode;
}

/** Totals as a description list (label then value) - read in order by screen readers. */
export function Totals({ title, items }: { title: string; items: readonly TotalItem[] }) {
  return (
    <section className="rpt-totals" aria-label={title}>
      <h2 className="rpt-totals__title">{title}</h2>
      <dl className="rpt-totals__list">
        {items.map((it) => (
          <div key={it.label} className="rpt-totals__item">
            <dt>{it.label}</dt>
            <dd>{it.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Legend of the words used for visits (states, sources, marks) and how durations are shown. */
export function Legend({ ctx, marks }: { ctx: CellContext; marks?: readonly string[] }) {
  const { t } = ctx;
  const shownMarks = marks && marks.length > 0 ? marks : SESSION_FLAGS;
  return (
    <details className="rpt-legend">
      <summary>{t('rpt.legend.title')}</summary>
      <div className="rpt-legend__body">
        <section>
          <h2>{t('rpt.legend.status')}</h2>
          <ul className="rpt-marks">
            {SESSION_STATES.map((s) => (
              <li key={s}>
                <StateChip ctx={ctx} state={s} />
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>{t('rpt.legend.source')}</h2>
          <ul className="rpt-marks">
            {SOURCE_MARKS.map((s) => (
              <li key={s}>
                <SourceChip ctx={ctx} mark={s} />
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>{t('rpt.legend.marks')}</h2>
          <MarkList ctx={ctx} marks={[...new Set(shownMarks)]} />
        </section>
        <p>{t('rpt.legend.duration')}</p>
      </div>
    </details>
  );
}
