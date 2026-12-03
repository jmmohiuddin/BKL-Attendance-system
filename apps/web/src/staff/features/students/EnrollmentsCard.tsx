import { useState, type FormEvent } from 'react';
import type { Enrollment, Program, StudentDetail } from '@bkl/contracts';
import { todayBusinessDate } from '../../../shared/format/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Button,
  Card,
  DateInput,
  Dialog,
  Select,
  Table,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { ConflictDialog, fieldErrorsOf, FormError, isVersionConflict } from '../admin/common.tsx';
import { studentsApi } from './api.ts';

/**
 * Program enrollments (FR-061): concurrent Math and English enrollments with start and end dates.
 * Ending an enrollment keeps it in history; enrollments start at the student's home center.
 */
export function EnrollmentsCard({
  student,
  programs,
  centerName,
  timeZone,
  canWrite,
  onChanged,
}: {
  student: StudentDetail;
  programs: readonly Program[];
  centerName: (id: string) => string;
  timeZone: string;
  canWrite: boolean;
  onChanged: () => void;
}) {
  const t = useT();
  const f = useFormat(timeZone);
  const [adding, setAdding] = useState(false);
  const [ending, setEnding] = useState<Enrollment | null>(null);
  const writable = canWrite && student.status !== 'merged' && student.home_center_id !== null;

  const programName = (e: Enrollment) =>
    programs.find((p) => p.program_id === e.program_id)?.name ?? e.program_code;

  const columns: TableColumn<Enrollment>[] = [
    { key: 'program', header: t('stu.enr.program'), cell: programName, isRowHeader: true },
    { key: 'center', header: t('stu.center'), cell: (e) => centerName(e.center_id) },
    { key: 'start', header: t('stu.enr.start'), cell: (e) => f.date(e.start_date) },
    {
      key: 'end',
      header: t('stu.enr.end'),
      cell: (e) => (e.end_date ? f.date(e.end_date) : t('stu.enr.open')),
    },
    {
      key: 'status',
      header: t('stu.status'),
      cell: (e) =>
        e.status === 'active' ? (
          <Badge tone="arrival" icon="check">
            {t('stu.enr.active')}
          </Badge>
        ) : (
          <Badge tone="neutral">{t('stu.enr.ended')}</Badge>
        ),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      hideHeader: true,
      align: 'end',
      cell: (e) =>
        writable && e.status === 'active' && e.end_date === null ? (
          <Button variant="row" onClick={() => setEnding(e)}>
            {t('stu.enr.end_action')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Card
      title={t('stu.enr.title')}
      action={
        writable ? (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            {t('stu.enr.add')}
          </Button>
        ) : undefined
      }
    >
      <Table
        caption={t('stu.enr.title')}
        columns={columns}
        rows={student.enrollments}
        rowKey={(e) => e.enrollment_id}
        emptyText={t('stu.enr.none')}
      />
      {adding ? (
        <AddEnrollmentDialog
          student={student}
          programs={programs}
          timeZone={timeZone}
          onClose={() => setAdding(false)}
          onDone={() => {
            setAdding(false);
            onChanged();
          }}
        />
      ) : null}
      {ending ? (
        <EndEnrollmentDialog
          studentId={student.student_id}
          enrollment={ending}
          label={programName(ending)}
          timeZone={timeZone}
          onClose={() => setEnding(null)}
          onDone={() => {
            setEnding(null);
            onChanged();
          }}
        />
      ) : null}
    </Card>
  );
}

function AddEnrollmentDialog({
  student,
  programs,
  timeZone,
  onClose,
  onDone,
}: {
  student: StudentDetail;
  programs: readonly Program[];
  timeZone: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const today = todayBusinessDate(new Date(), timeZone);
  const open = new Set(
    student.enrollments.filter((e) => e.status === 'active').map((e) => e.program_id),
  );
  const choices = programs.filter((p) => !open.has(p.program_id));
  const [programId, setProgramId] = useState(choices[0]?.program_id ?? '');
  const [start, setStart] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const fields = fieldErrorsOf(t, error);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!programId || !start || busy) return;
    setBusy(true);
    setError(null);
    studentsApi
      .addEnrollment(student.student_id, { program_id: programId, start_date: start })
      .then(onDone)
      .catch((err: unknown) => {
        setBusy(false);
        setError(err);
      });
  };

  return (
    <Dialog
      open
      title={t('stu.enr.add')}
      onClose={onClose}
      dismissible={!busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" busy={busy} disabled={!programId} onClick={() => submit()}>
            {t('stu.enr.add_submit')}
          </Button>
        </>
      }
    >
      <form className="adm-stack" onSubmit={submit} noValidate>
        <FormError error={error} />
        {choices.length === 0 ? (
          <p>{t('stu.enr.all_enrolled')}</p>
        ) : (
          <>
            <Select
              label={t('stu.enr.program')}
              required
              value={programId}
              error={fields['program_id']}
              onChange={(e) => setProgramId(e.currentTarget.value)}
              options={choices.map((p) => ({ value: p.program_id, label: p.name }))}
            />
            <DateInput
              label={t('stu.enr.start')}
              required
              value={start}
              max={today}
              error={fields['start_date']}
              onChange={setStart}
            />
          </>
        )}
        <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
      </form>
    </Dialog>
  );
}

function EndEnrollmentDialog({
  studentId,
  enrollment,
  label,
  timeZone,
  onClose,
  onDone,
}: {
  studentId: string;
  enrollment: Enrollment;
  label: string;
  timeZone: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const [end, setEnd] = useState(todayBusinessDate(new Date(), timeZone));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [conflict, setConflict] = useState(false);
  const fields = fieldErrorsOf(t, error);

  const submit = () => {
    if (!end || busy) return;
    setBusy(true);
    setError(null);
    studentsApi
      .endEnrollment(studentId, enrollment.enrollment_id, {
        version: enrollment.version,
        end_date: end,
      })
      .then(onDone)
      .catch((err: unknown) => {
        setBusy(false);
        if (isVersionConflict(err)) setConflict(true);
        else setError(err);
      });
  };

  return (
    <>
      <Dialog
        open={!conflict}
        role="alertdialog"
        title={t('stu.enr.end_title', { program: label })}
        onClose={onClose}
        dismissible={!busy}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" busy={busy} onClick={submit}>
              {t('stu.enr.end_action')}
            </Button>
          </>
        }
      >
        <div className="adm-stack">
          <p>{t('stu.enr.end_body')}</p>
          <FormError error={error} />
          <DateInput
            label={t('stu.enr.end')}
            required
            value={end}
            min={enrollment.start_date}
            error={fields['end_date']}
            onChange={setEnd}
          />
        </div>
      </Dialog>
      <ConflictDialog open={conflict} onReload={onDone} onClose={() => setConflict(false)} />
    </>
  );
}
