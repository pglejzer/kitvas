// The wait between a change and what the page that asked for it measured. The page posts it to
// `measured` once it drew the change; a page that is gone never does, so the wait runs out.

import type { ChangeFinding } from '../../api/requests/change-schemas.ts';

export const MEASURE_MS = 4_000;

/** Who waits, by request id: a later change of the same message takes the place. */
const waits = new Map<string, (findings: ChangeFinding[]) => void>();

/** What the page measures for message `id`, or none after `MEASURE_MS`. */
export function waitMeasured(id: string): Promise<ChangeFinding[]> {
  return new Promise((resolve) => {
    const end = (findings: ChangeFinding[]): void => {
      clearTimeout(timer);
      if (waits.get(id) === end) waits.delete(id);
      resolve(findings);
    };
    const timer = setTimeout(() => end([]), MEASURE_MS);
    waits.set(id, end);
  });
}

/** The page's measure; nothing when no change of `id` waits for one. */
export function measured(id: string, findings: ChangeFinding[]): void {
  waits.get(id)?.(findings);
}
