// When a page a starter drew has settled: the framework's stable signal, then the page unchanged and
// no animation that ends still running. A framework with no zone is stable before the timers its
// package's code set while drawing have run (a cell it focuses once drawn), and a class a package
// holds while a panel moves in goes only once the move ends.

import { timersOver } from '../../src/checks/adapters/browser/settle.ts';

/** How long the stable signal and the settling are waited for, in all. */
const STABLE_MS = 5000;
/** How long the page must stay unchanged, once stable, to count as settled. */
const QUIET_MS = 50;

/** Whether an animation or a transition that ends is running: not one that repeats, nor one the scroll drives. */
const moving = (): boolean =>
  document
    .getAnimations()
    .some(
      (one) =>
        one.playState === 'running' && Number.isFinite(one.effect?.getComputedTiming().endTime),
    );

/** Waits for `stable`, then until the page has settled, at most STABLE_MS in all, then a frame. */
export async function settle(stable: Promise<unknown>): Promise<void> {
  const until = Date.now() + STABLE_MS;
  await Promise.race([stable, new Promise((resolve) => setTimeout(resolve, STABLE_MS))]);
  let changes = 0;
  const watch = new MutationObserver(() => {
    changes += 1;
  });
  watch.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  for (let seen = -1; (seen !== changes || moving()) && Date.now() < until; ) {
    seen = changes;
    await new Promise((resolve) => setTimeout(resolve, QUIET_MS));
  }
  watch.disconnect();
  await new Promise((resolve) => requestAnimationFrame(resolve));
}

/**
 * `settle` once the examples came into the page: the data one asked for as it opened is there too,
 * as on the judge's page. Not after an opening: what opened may close itself.
 */
export async function settleIn(stable: Promise<unknown>): Promise<void> {
  await settle(stable);
  await timersOver(1000);
  await settle(stable);
}
