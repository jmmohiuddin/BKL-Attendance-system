import { useRef, type KeyboardEvent } from 'react';
import { useT } from '../../../shared/i18n/index.ts';
import { RadioGroup, TextField } from '../../../shared/ui/index.ts';

/**
 * Worksheet code entry for staff (FR-064, DOC-016 keyboard-wedge baseline): the field accepts a
 * scan from a keyboard-wedge scanner (fast keystrokes ending in Enter) or typing. The server strips
 * the configured scanner prefix/suffix only for scanned values, so the entry mode is sent with the
 * value. The mode is detected from keystroke timing and can always be corrected by the user.
 */

export type CodeInputMode = 'scanned' | 'typed';

/** Keystrokes closer than this are machine-generated (scanners send a frame in < 50 ms per key). */
export const SCAN_KEY_INTERVAL_MS = 35;
const MIN_SCAN_CHARS = 4;

/** Decide scanned vs typed from key timestamps (ms). Exported for tests. */
export function detectMode(timestamps: readonly number[]): CodeInputMode {
  if (timestamps.length < MIN_SCAN_CHARS) return 'typed';
  const gaps: number[] = [];
  for (let i = 1; i < timestamps.length; i += 1) {
    gaps.push((timestamps[i] ?? 0) - (timestamps[i - 1] ?? 0));
  }
  gaps.sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)] ?? Number.POSITIVE_INFINITY;
  return median <= SCAN_KEY_INTERVAL_MS ? 'scanned' : 'typed';
}

export interface CodeInputProps {
  value: string;
  mode: CodeInputMode;
  onChange: (value: string, mode: CodeInputMode) => void;
  label?: string;
  error?: string | undefined;
  autoFocus?: boolean;
  id?: string;
}

export function CodeInput({ value, mode, onChange, label, error, autoFocus, id }: CodeInputProps) {
  const t = useT();
  const stamps = useRef<number[]>([]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key.length === 1) {
      if (e.currentTarget.value.length === 0) stamps.current = [];
      stamps.current.push(e.timeStamp || performance.now());
    } else if (e.key === 'Enter') {
      const detected = detectMode(stamps.current);
      if (detected !== mode) onChange(e.currentTarget.value, detected);
    }
  };

  return (
    <div className="adm-stack adm-stack--tight">
      <TextField
        id={id}
        label={label ?? t('cred.value_label')}
        hint={t('cred.value_hint')}
        value={value}
        error={error}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={256}
        autoFocus={autoFocus}
        onKeyDown={onKeyDown}
        onPaste={() => {
          stamps.current = [];
          if (mode !== 'typed') onChange(value, 'typed');
        }}
        onChange={(e) => {
          const next = e.currentTarget.value;
          if (next.length === 0) stamps.current = [];
          const detected = detectMode(stamps.current);
          onChange(next, stamps.current.length >= MIN_SCAN_CHARS ? detected : mode);
        }}
      />
      <RadioGroup
        legend={t('cred.input_mode')}
        name={`${id ?? 'code'}-mode`}
        inline
        value={mode}
        onChange={(v) => onChange(value, v === 'scanned' ? 'scanned' : 'typed')}
        options={[
          { value: 'scanned', label: t('cred.input_scanned') },
          { value: 'typed', label: t('cred.input_typed') },
        ]}
      />
    </div>
  );
}
