import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { DuplicateCandidate } from '@bkl/contracts';
import { AbortedError } from '../../../shared/api/index.ts';
import { useT } from '../../../shared/i18n/index.ts';
import { Banner, Checkbox } from '../../../shared/ui/index.ts';
import { studentsApi } from './api.ts';
import { StudentStatusBadge } from './labels.tsx';

/**
 * Duplicate check while a name is typed (FR-058): possible duplicates at the same center and, for
 * permitted users, other centers (the server decides). Records are never merged automatically; staff
 * confirm "different student" to save.
 */

export const DUPLICATE_CHECK_DELAY_MS = 400;

export function useDuplicateCheck(input: {
  name: string;
  nameAlt: string;
  studentNumber: string;
  centerId: string;
  excludeStudentId?: string;
}): DuplicateCandidate[] {
  const [items, setItems] = useState<DuplicateCandidate[]>([]);
  const name = input.name.trim();
  const nameAlt = input.nameAlt.trim();
  const number = input.studentNumber.trim();
  const { centerId, excludeStudentId } = input;

  useEffect(() => {
    if (!centerId || name.length < 2) {
      setItems([]);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      studentsApi
        .duplicates(
          {
            name,
            center_id: centerId,
            ...(nameAlt.length >= 2 ? { name_alt: nameAlt } : {}),
            ...(number ? { student_number: number } : {}),
            ...(excludeStudentId ? { exclude_student_id: excludeStudentId } : {}),
          },
          controller.signal,
        )
        .then((r) => setItems(r.items))
        .catch((e: unknown) => {
          // The check is advisory; the save itself still refuses unconfirmed duplicates (409).
          if (!(e instanceof AbortedError)) setItems([]);
        });
    }, DUPLICATE_CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [name, nameAlt, number, centerId, excludeStudentId]);

  return items;
}

export function DuplicateWarning({
  candidates,
  centerName,
  confirmed,
  onConfirmedChange,
  required,
}: {
  candidates: readonly DuplicateCandidate[];
  centerName: (id: string) => string;
  confirmed: boolean;
  onConfirmedChange: (v: boolean) => void;
  /** The server refused the save: confirmation is now required. */
  required: boolean;
}) {
  const t = useT();
  if (candidates.length === 0 && !required) return null;
  return (
    <Banner tone="attention" icon="warning" title={t('stu.dup.title')}>
      <div className="adm-stack adm-stack--tight">
        <p>{t('stu.dup.body')}</p>
        {candidates.length > 0 ? (
          <ul className="adm-list">
            {candidates.map((c) => (
              <li key={c.student_id}>
                <div className="adm-list__head">
                  <Link to={`/staff/students/${c.student_id}`} target="_blank" rel="noopener">
                    {c.display_name}
                    {c.display_name_alt ? ` (${c.display_name_alt})` : ''}
                    <span className="bkl-visually-hidden"> {t('stu.dup.opens_new')}</span>
                  </Link>
                  <StudentStatusBadge status={c.status} />
                </div>
                <span className="adm-muted">
                  {c.same_center
                    ? t('stu.dup.same_center')
                    : c.home_center_id
                      ? t('stu.dup.other_center', { center: centerName(c.home_center_id) })
                      : t('stu.dup.no_center')}
                  {' · '}
                  {c.matched_on.includes('student_number')
                    ? t('stu.dup.matched_number')
                    : t('stu.dup.matched_name')}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <Checkbox
          label={t('stu.dup.confirm')}
          checked={confirmed}
          error={required && !confirmed ? t('stu.dup.confirm_required') : undefined}
          onChange={(e) => onConfirmedChange(e.currentTarget.checked)}
        />
      </div>
    </Banner>
  );
}
