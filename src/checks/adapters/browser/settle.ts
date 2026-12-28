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
 * Runs in the page, once the style that turns motion off is in: every animation without an end in
 * time (one that repeats for ever, one the scroll drives) is cancelled. The style took the ones of CSS, so what is left was started by a script; an original
 * is markup alone and holds none. A drawing with one written in its own markup, or with some that
 * begin one another, stands at its start.
 * Only where a copy is held to its original: the motion rules of a draft's check read such an
 * animation after its states pass.
 */
export function cancelEndless(): void {
  for (const animation of document.getAnimations()) {
    if (!Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.cancel();
  }
  const endless = 'svg [repeatCount="indefinite"], svg [begin*=".end"]';
  for (const moved of document.querySelectorAll<SVGElement>(endless)) {
    moved.ownerSVGElement?.pauseAnimations();
    moved.ownerSVGElement?.setCurrentTime(0);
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
 * Runs in the page once the pointer came to a control, or focus was given or taken back: until no
 * timer the page set is due within `ahead` ms (300), at most 1 s, and on a slow computer as many
 * frames as a second has: what moves frame by frame needs those. What it started comes and ends by
 * timers (a menu that opens, a ripple that goes out, a field that learns it was left), and a state
 * is read after them. Of a pointer held down, none of the timers `holdTimers` keeps back: the button
 * may repeat what it does. A page that has just come in is given the whole second (`ahead` 1000): it
 * may have asked for the data it shows, or draw it frame by frame, as a chart does. A click is
 * given 600: what it draws for a moment (a wave) has left, and what it moves frame by frame has
 * arrived, in the copy as in its original.
 */
export async function timersOver(ahead?: unknown): Promise<void> {
  const ms = typeof ahead === 'number' ? ahead : 300;
  const waits = (window as unknown as { __KITVAS_WAITS__?: { due(ms: number): boolean } })
    .__KITVAS_WAITS__;
  const until = performance.now() + 1000;
  for (let frame = 0; waits?.due(ms) === true; frame += 1) {
    if (frame >= 60 && performance.now() >= until) return;
    await new Promise((done) => window.requestAnimationFrame(done));
  }
}

/**
 * Runs in the page right before the pointer goes down (`on`) and once it is up: a long timer the
 * press sets waits until then. A button that repeats what it does while it is held down would else
 * tell how long the read of its pressed state took.
 */
export function holdTimers(on: boolean): void {
  (window as unknown as { __KITVAS_WAITS__?: { hold(on: boolean): void } }).__KITVAS_WAITS__?.hold(
    on,
  );
}

/**
 * Runs in the page: two frames, so the page has laid out and painted what changed, then until the
 * body has had no change for 50 ms and no animation that ends still runs, at most 500 ms: a
 * framework applies what an event sets over several turns (its checks, its hooks, the timers they
 * start, the end of an entrance, which the page hears of at the next frame). With `early` true, on a page `prepare`
 * watched, it ends after the two frames when nothing changed since the call, no timer is due within
 * 50 ms and nothing moves: only the look changes there, and what an event starts is not waited for.
 */
export function settle(early?: unknown): Promise<null> {
  const waits = (
    window as unknown as { __KITVAS_WAITS__?: { changed: number; due(ms: number): boolean } }
  ).__KITVAS_WAITS__;
  const before = waits?.changed;
  return new Promise((done) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const moving = document.getAnimations().some(({ playState }) => playState === 'running');
        const quiet = waits !== undefined && waits.changed === before && !waits.due(50);
        if (early === true && quiet && !moving) {
          done(null);
          return;
        }
        const end = (): void => {
          watch.disconnect();
          window.clearTimeout(idle);
          window.clearTimeout(cap);
          done(null);
        };
        const coming = (): boolean =>
          document.getAnimations().some(({ playState, effect }) => {
            const last = effect?.getComputedTiming().endTime;
            return playState === 'running' && typeof last === 'number' && Number.isFinite(last);
          });
        let came = coming();
        const later = (): void => {
          window.clearTimeout(idle);
          idle = window.setTimeout(rest, 50);
        };
        const rest = (): void => {
          const ended = came;
          came = coming();
          if (came) later();
          else if (ended) window.requestAnimationFrame(later);
          else end();
        };
        const watch = new MutationObserver(later);
        let idle = window.setTimeout(rest, 50);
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
