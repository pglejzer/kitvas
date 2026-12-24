// One browser session that shoots live pages under the scan policy: what `craft new --url` and
// `draft reference` both need. A page the policy refuses or that does not load is an outcome, and
// the caller decides whether it stops the run.

import { KitvasError } from '../../../shared/index.ts';
import { scanPolicy } from '../../domain/scan/addresses.ts';
import { SCAN_HEIGHT } from '../../domain/scan/scan-facts.ts';
import type { Browser } from '../../ports/browser.ts';

export type ShotOutcome =
  | { state: 'shot' }
  | { state: 'blocked'; url: string }
  | { state: 'failed'; error: string };

export type ShooterDeps = {
  browser: Browser;
  /** All addresses of a host name; rejects when it does not resolve. */
  lookup(host: string): Promise<string[]>;
};

export type Shoot = (url: string, width: number, file: string) => Promise<ShotOutcome>;

/** Opens a session, hands `use` a function that shoots one page, and closes the session. */
export async function withShooter<T>(
  deps: ShooterDeps,
  allowPrivate: boolean,
  use: (shoot: Shoot) => Promise<T>,
): Promise<T> {
  const policy = scanPolicy(deps.lookup, allowPrivate);
  const session = await deps.browser.open('web');
  try {
    const { survey } = session;
    if (!survey) throw new KitvasError('BROWSER_MISSING');
    return await use(async (url, width, file) => {
      const report = await survey.call(session, {
        url,
        width,
        height: SCAN_HEIGHT,
        shot: file,
        policy,
      });
      if (report.state === 'surveyed') return { state: 'shot' };
      return report.state === 'blocked'
        ? { state: 'blocked', url: report.url }
        : { state: 'failed', error: report.error };
    });
  } finally {
    await session.close();
  }
}

/** The error a page that was not shot stands for. */
export function shotError(
  url: string,
  outcome: Exclude<ShotOutcome, { state: 'shot' }>,
): KitvasError {
  return outcome.state === 'blocked'
    ? new KitvasError('SCAN_BLOCKED', { url: outcome.url })
    : new KitvasError('SCAN_FAILED', { url, detail: outcome.error });
}
