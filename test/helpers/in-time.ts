// A time limit for code that runs without a break: a pattern that runs away is stopped and the test
// fails, where a test's own timeout would wait for it to end.

import { runInNewContext } from 'node:vm';

const LIMIT_MS = 2_000;

/** What `run` returns; throws when it takes longer than the limit. */
export function inTime<T>(run: () => T): T {
  return runInNewContext('run()', { run }, { timeout: LIMIT_MS }) as T;
}
