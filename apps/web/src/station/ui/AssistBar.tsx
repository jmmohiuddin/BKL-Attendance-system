import { translate, type Locale } from '@bkl/contracts';
import type { StationController } from '../core/controller.ts';

/**
 * Staff bar shown over the child screen while staff help a student scan (UX-024, FR-045). The
 * child sees the normal result; the scans are sent as normal scans marked "Helped by staff".
 *
 * The button never takes keyboard focus (tabIndex -1, focus prevented on press): a scanner's Enter
 * must not press it.
 */
export function AssistBar({
  locale,
  controller,
}: {
  locale: Locale;
  controller: Pick<StationController, 'stopAssisting' | 'staffTouch'>;
}) {
  return (
    <aside
      className="stn-assist-bar"
      lang={locale}
      aria-label={translate(locale, 'stf.flag.assisted')}
    >
      <p>{translate(locale, 'stn.assist.active')}</p>
      <button
        type="button"
        className="stn-button"
        tabIndex={-1}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => controller.stopAssisting()}
      >
        {translate(locale, 'stn.assist.stop')}
      </button>
    </aside>
  );
}
