import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// The first render of a lazily loaded staff route can exceed the 1 s default while the whole suite
// runs in parallel (seen intermittently on the first test of devices, privacy, users and Today).
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  cleanup();
  try {
    localStorage.clear();
  } catch {
    // ignore
  }
  document.documentElement.removeAttribute('lang');
  document.getElementById('root')?.removeAttribute('inert');
});
