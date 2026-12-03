import { buildWeb } from './stack.ts';

/** Build the web app once for the station journeys (served by the stack's edge). */
export default async function globalSetup(): Promise<void> {
  await buildWeb();
}
