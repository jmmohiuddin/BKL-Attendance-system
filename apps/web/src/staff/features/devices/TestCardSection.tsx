import { useCallback, useEffect, useState } from 'react';
import type { TestCard } from '@bkl/contracts';
import { AbortedError, isProblem } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  Card,
  ConfirmDialog,
  Spinner,
  useToast,
} from '../../../shared/ui/index.ts';
import { devicesApi } from './api.ts';

/**
 * Reserved test card of the center (FR-010, FR-081, HW-016): the masked current card, the full
 * value only on request for printing (hidden again on demand), and issuing a new card (the old one
 * stops working; confirmed). Scanning it at a station is recorded as a self-test, never attendance.
 * Needs `devices.manage` at the center (the server enforces it).
 */
export function TestCardSection({ centerId, timeZone }: { centerId: string; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  const toast = useToast();
  const [card, setCard] = useState<TestCard | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'none' | 'error'>('loading');
  const [reveal, setReveal] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setCard(await devicesApi.testCard(centerId, signal));
        setState('ready');
      } catch (e: unknown) {
        if (e instanceof AbortedError) return;
        setState(isProblem(e, 'not-found') ? 'none' : 'error');
      }
    },
    [centerId],
  );

  useEffect(() => {
    setReveal(false);
    setState('loading');
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  return (
    <Card
      title={t('dev.tc.title')}
      className="dev-testcard"
      action={
        state === 'ready' || state === 'none' ? (
          <Button
            variant="secondary"
            onClick={() => {
              setIssueError(null);
              setConfirm(true);
            }}
          >
            {t('dev.tc.issue')}
          </Button>
        ) : null
      }
    >
      <p>{t('dev.tc.intro')}</p>
      {state === 'loading' ? <Spinner label={t('common.loading')} /> : null}
      {state === 'error' ? (
        <Banner
          tone="danger"
          icon="alert-circle"
          action={
            <Button variant="secondary" onClick={() => void load()}>
              {t('common.retry')}
            </Button>
          }
        >
          {t('adm.load_failed')}
        </Banner>
      ) : null}
      {state === 'none' ? <p className="dev-muted">{t('dev.tc.none')}</p> : null}
      {state === 'ready' && card ? (
        <>
          <p>
            {t('dev.tc.current', { code: card.value_masked, time: f.dateTime(card.created_at) })}
          </p>
          {reveal ? (
            <div className="dev-testcard__print">
              <p className="dev-code__label" id="dev-tc-label">
                {t('dev.tc.value_label')}
              </p>
              <output className="dev-code__value" aria-labelledby="dev-tc-label">
                {card.value}
              </output>
              <div className="dev-actions">
                <Button variant="secondary" onClick={() => window.print()}>
                  {t('dev.tc.print')}
                </Button>
                <Button variant="ghost" onClick={() => setReveal(false)}>
                  {t('dev.tc.hide')}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" icon="eye" onClick={() => setReveal(true)}>
              {t('dev.tc.show')}
            </Button>
          )}
        </>
      ) : null}
      <ConfirmDialog
        open={confirm}
        title={t('dev.tc.issue_title')}
        tone="danger"
        confirmLabel={t('dev.tc.issue_confirm')}
        onCancel={() => setConfirm(false)}
        errorText={issueError}
        onConfirm={async () => {
          try {
            const next = await devicesApi.issueTestCard(centerId);
            setCard(next);
            setState('ready');
            setReveal(true);
            setConfirm(false);
            toast.show({ message: t('dev.tc.issued_toast') });
          } catch (e: unknown) {
            setIssueError(isProblem(e) ? t(e.messageKey) : t('err.unknown'));
          }
        }}
      >
        {t('dev.tc.issue_body')}
      </ConfirmDialog>
    </Card>
  );
}
