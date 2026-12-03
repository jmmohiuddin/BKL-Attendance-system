import { useEffect, useId, useRef, useState } from 'react';
import type { Student } from '@bkl/contracts';
import { AbortedError } from '../../../shared/api/index.ts';
import { useT } from '../../../shared/i18n/index.ts';
import { Button, FieldError, TextField } from '../../../shared/ui/index.ts';
import { studentsLookupApi } from './api.ts';
import { correctionProblemText } from './common.tsx';

export interface PickedStudent {
  student_id: string;
  display_name: string;
}

/**
 * Find a student by name (either script), student number or worksheet code (UX-013) and pick one.
 * A plain search box with a results list of radio buttons: keyboard and screen-reader friendly,
 * no custom combobox. The server limits results to the center in scope.
 */
export function StudentPicker({
  centerId,
  label,
  value,
  onChange,
  excludeId,
  error,
}: {
  centerId: string;
  label: string;
  value: PickedStudent | null;
  onChange: (student: PickedStudent | null) => void;
  excludeId?: string | undefined;
  error?: string | undefined;
}) {
  const t = useT();
  const groupId = useId();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Student[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const search = () => {
    const term = q.trim();
    if (!term) return;
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setBusy(true);
    setFailure(null);
    studentsLookupApi
      .search(centerId, term, c.signal)
      .then((res) => {
        setResults(res.items.filter((s) => s.student_id !== excludeId && s.status !== 'merged'));
      })
      .catch((e: unknown) => {
        if (e instanceof AbortedError) return;
        setFailure(correctionProblemText(t, e));
      })
      .finally(() => {
        if (controller.current === c) setBusy(false);
      });
  };

  return (
    <div className="cor-stack cor-stack--tight">
      {value ? (
        <div className="cor-row cor-row--between">
          <p>
            <span className="cor-muted">{label}: </span>
            <strong>{value.display_name}</strong>
          </p>
          <Button variant="row" onClick={() => onChange(null)}>
            {t('cor.picker.change')}
          </Button>
        </div>
      ) : (
        <>
          <div className="cor-row">
            <TextField
              label={label}
              hint={t('cor.picker.hint')}
              value={q}
              required
              maxLength={120}
              error={error}
              onChange={(e) => setQ(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  search();
                }
              }}
            />
            <Button variant="secondary" icon="search" busy={busy} onClick={search}>
              {t('cor.picker.find')}
            </Button>
          </div>
          {failure ? <FieldError id={`${groupId}-failure`}>{failure}</FieldError> : null}
          {results !== null ? (
            results.length === 0 ? (
              <p className="cor-muted" role="status">
                {t('cor.picker.none')}
              </p>
            ) : (
              <fieldset className="bkl-radio-group">
                <legend className="bkl-field__label">{t('cor.picker.results')}</legend>
                <ul className="cor-picker__results">
                  {results.map((s) => (
                    <li key={s.student_id} className="bkl-check__row">
                      <input
                        id={`${groupId}-${s.student_id}`}
                        type="radio"
                        className="bkl-check__input"
                        name={`${groupId}-student`}
                        onChange={() =>
                          onChange({ student_id: s.student_id, display_name: s.display_name })
                        }
                      />
                      <label htmlFor={`${groupId}-${s.student_id}`} className="bkl-check__label">
                        {s.display_name}
                        {s.student_number ? ` (${s.student_number})` : ''}
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )
          ) : null}
        </>
      )}
    </div>
  );
}
