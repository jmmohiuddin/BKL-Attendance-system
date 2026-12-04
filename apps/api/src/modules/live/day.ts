import type { Tx } from '../../core/db/tx.ts';
import { notFound } from '../../core/errors/problem.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import { addDays, localDate, zonedLocalToInstant } from '../../core/time/index.ts';

/** The attendance day of a center as instants (center-local midnight to midnight, IMP-015). */
export interface CenterDay {
  centerId: string;
  timeZone: string;
  date: string;
  start: Date;
  end: Date;
  longStayMin: number;
  /** BR-ATT-006: center closing time on this day (presence uncertain after it); null = not set. */
  closingAt: Date | null;
}

export async function centerDay(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
  now: Date,
  date?: string,
): Promise<CenterDay> {
  const { rows } = await tx.query<{ time_zone: string }>(
    'SELECT time_zone FROM center WHERE center_id = $1',
    [centerId],
  );
  if (!rows[0]) throw notFound();
  const timeZone = rows[0].time_zone;
  const resolved = await settings.resolve(tx, centerId);
  const day = date ?? localDate(now, timeZone);
  return {
    centerId,
    timeZone,
    date: day,
    start: zonedLocalToInstant(day, '00:00', timeZone),
    end: zonedLocalToInstant(addDays(day, 1), '00:00', timeZone),
    longStayMin: resolved.values.long_stay_min,
    closingAt:
      resolved.values.closing_time_local === null
        ? null
        : zonedLocalToInstant(day, resolved.values.closing_time_local, timeZone),
  };
}
