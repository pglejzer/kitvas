// The wait every Playwright pass makes after it changed the page. Playwright sends the function's
// source into the page (`page.evaluate(settle)`), so it uses nothing from this module.

/**
 * Runs in the page, once after a load: every animation and transition that ends is put at its end,
 * so the page is read as it stands once it has come in, not halfway through an entrance. One that
 * never ends keeps running: the motion rules read it.
 */
export function finishEntrances(): void {
  for (const animation of document.getAnimations()) {
    const end = animation.effect?.getComputedTiming().endTime;
    if (typeof end === 'number' && Number.isFinite(end)) animation.finish();
  }
}

/**
 * Runs in the page: every lazy image is made eager and waited for (at most 3 s), so one below the
 * first screen is drawn in the shot and has its size in the facts. No scroll: a scroll fires
 * observers and moves sticky bars.
 */
export async function loadLazy(): Promise<void> {
  const lazy = document.querySelectorAll<HTMLImageElement>('img[loading="lazy" i]');
  for (const image of lazy) image.loading = 'eager';
  const loaded = Promise.all(
    [...lazy].filter((image) => !image.complete).map((image) => image.decode().catch(() => null)),
  );
  await Promise.race([loaded, new Promise((done) => window.setTimeout(done, 3000))]);
}

/**
 * Runs in the page: two frames, so the page has laid out and painted what changed, then until the
 * body has had no change for 50 ms, at most 500 ms: a framework applies what an event sets over
 * several turns (its checks, its hooks, the timers they start).
 */
export function settle(): Promise<null> {
  return new Promise((done) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const end = (): void => {
          watch.disconnect();
          window.clearTimeout(idle);
          window.clearTimeout(cap);
          done(null);
        };
        const watch = new MutationObserver(() => {
          window.clearTimeout(idle);
          idle = window.setTimeout(end, 50);
        });
        let idle = window.setTimeout(end, 50);
        const cap = window.setTimeout(end, 500);
        watch.observe(document.body, {
          attributes: true,
          characterData: true,
          childList: true,
          subtree: true,
        });
      }),
    ),
  );
}
