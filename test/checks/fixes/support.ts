// A log of fixes for the tests that record them: it keeps what it is given.

import type { Fix } from '../../../src/checks/domain/fixes/fix.ts';
import type { FixLog } from '../../../src/checks/ports/fix-log.ts';

export type KeptLog = FixLog & { fixes: Fix[] };

/** Every fix appended, in order. */
export function keptLog(): KeptLog {
  const fixes: Fix[] = [];
  return {
    fixes,
    append(more) {
      fixes.push(...more);
    },
  };
}
