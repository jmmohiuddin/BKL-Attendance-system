import { translate } from '@bkl/contracts';

/**
 * Minimal routed placeholder for /station/* (WP-F3). The station agent owns src/station/** and
 * replaces this component with the kiosk PWA (scanner capture, IndexedDB outbox, result families).
 * It shows the S0 "Please wait" resting state, Bangla first with English (FR-107), and no data.
 */
export default function StationApp() {
  return (
    <main
      lang="bn"
      style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', textAlign: 'center' }}
    >
      <div>
        <p style={{ fontSize: '3rem', margin: 0 }}>{translate('bn', 'stn.s0.wait')}</p>
        <p lang="en" style={{ fontSize: '2.5rem', margin: 0 }}>
          {translate('en', 'stn.s0.wait')}
        </p>
      </div>
    </main>
  );
}
