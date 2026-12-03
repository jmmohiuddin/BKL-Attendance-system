import { TOTP_STEP_SECONDS, totpCode, totpStep } from '../../apps/api/src/modules/access/totp.ts';

/**
 * TOTP for synthetic staff accounts (SEC-0xx MFA). The API refuses a code whose time step was
 * already used by the same account (replay protection), so each sign-in takes a code from a step
 * this process has not used for that account yet, waiting for the next step when needed.
 */
const lastStep = new Map<string, number>();

export async function freshTotp(login: string, secretBase32: string): Promise<string> {
  for (;;) {
    const step = totpStep();
    if ((lastStep.get(login) ?? -1) < step) {
      lastStep.set(login, step);
      return totpCode(secretBase32);
    }
    const msToNext = (step + 1) * TOTP_STEP_SECONDS * 1000 - Date.now() + 50;
    await new Promise((r) => setTimeout(r, Math.max(msToNext, 50)));
  }
}
