import { useEffect, useState } from 'react';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import { Banner, Button, Dialog, Icon } from '../../../shared/ui/index.ts';
import { copyText } from './api.ts';

/**
 * One-time pairing code (FR-078, IMP-007, WP-D8 acceptance "device enrolment shows pairing code
 * once"): shown in large digits with Copy and a countdown to its expiry. The code lives only in
 * this component's props; closing the dialog drops it and nothing stores it (no storage, no log).
 */
export interface PairingCodeDialogProps {
  label: string;
  code: string;
  expiresAt: string;
  onClose: () => void;
  /** Injectable clock (tests). */
  now?: () => number;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function PairingCodeDialog({
  label,
  code,
  expiresAt,
  onClose,
  now = Date.now,
}: PairingCodeDialogProps) {
  const t = useT();
  const f = useFormat();
  const [left, setLeft] = useState(() => Date.parse(expiresAt) - now());
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setLeft(Date.parse(expiresAt) - now()), 1000);
    return () => clearInterval(timer);
  }, [expiresAt, now]);

  const expired = left <= 0;
  return (
    <Dialog
      open
      title={t('dev.code_title', { label })}
      onClose={onClose}
      size="sm"
      footer={
        <Button variant="primary" onClick={onClose}>
          {t('dev.code_done')}
        </Button>
      }
    >
      <div className="dev-code">
        <Banner tone="attention" icon="lock" live="off">
          {t('dev.code_once')}
        </Banner>
        <p>{t('dev.code_where')}</p>
        <p className="dev-code__label" id="dev-code-label">
          {t('dev.code_label')}
        </p>
        <output
          className={expired ? 'dev-code__value is-expired' : 'dev-code__value'}
          aria-labelledby="dev-code-label"
          data-testid="pairing-code"
        >
          {code}
        </output>
        <p className="dev-code__expiry">
          <Icon name="clock" size={16} />
          {/* The countdown is readable (not a live region, so it is not announced every second);
              only the change to "expired" is announced, through the status region below, so the
              visible text is hidden from assistive technology once expired to avoid a double read. */}
          <span aria-hidden={expired ? true : undefined}>
            {expired
              ? t('dev.code_expired')
              : t('dev.code_expires', { time: f.digits(formatCountdown(left)) })}
          </span>
          <span className="bkl-visually-hidden" role="status">
            {expired ? t('dev.code_expired') : ''}
          </span>
        </p>
        {!expired ? (
          <Button
            variant="secondary"
            onClick={() => {
              void copyText(code).then((ok) => setCopied(ok ? 'yes' : 'no'));
            }}
          >
            {t('dev.copy')}
          </Button>
        ) : null}
        <p role="status" className="dev-muted">
          {copied === 'yes' ? t('dev.copied') : copied === 'no' ? t('dev.copy_failed') : ''}
        </p>
      </div>
    </Dialog>
  );
}
