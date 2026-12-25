// What every context of a check gets before its pages open. Playwright sends each function's source
// into the page, so they use nothing from this module.

type Context = import('playwright-core').BrowserContext;

/**
 * Runs in the page before its own code: counts the DOM changes and knows the timers still to run,
 * so `settle(true)` can tell a page where only the look changes from one that is still working.
 * A timer of 300 ms or more set while `hold` is on runs once it is off (`holdTimers`), and so does
 * one of 200 ms or more another such timer sets: a button that repeats what it does.
 */
export function watchWaits(): void {
  /** Each timer still to run, with when it is due; `held`: one `hold` keeps back while it is on. */
  const timers = new Map<number, { at: number; held: boolean }>();
  /** What came due while they are held; null while they are not. */
  let late: (() => void)[] | null = null;
  /** While a timer set under `hold` runs. */
  let inStep = false;
  /** The frames asked for, still to come: code may draw something over many of them. */
  const frames = new Set<number>();
  const set = window.setTimeout.bind(window);
  const clear = window.clearTimeout.bind(window);
  const ask = window.requestAnimationFrame.bind(window);
  const cancel = window.cancelAnimationFrame.bind(window);
  const waits = {
    changed: 0,
    // A page that has just come in (1000) is waited for while it draws, as a chart does.
    due: (ms: number): boolean => {
      if (ms >= 1000 && frames.size > 0) return true;
      const by = performance.now() + ms;
      for (const { at, held } of timers.values()) {
        if (at <= by && !(held && late !== null)) return true;
      }
      return false;
    },
    hold: (on: boolean): void => {
      for (const run of late ?? []) set(run, 0);
      late = on ? [] : null;
    },
  };
  window.setTimeout = ((work: TimerHandler, ms?: number, ...rest: unknown[]) => {
    const inHold = late !== null;
    const isHeld = inHold && Number(ms) >= (inStep ? 200 : 300);
    const run = (): void => {
      if (!timers.has(id)) return;
      if (isHeld && late !== null) {
        late.push(run);
        return;
      }
      timers.delete(id);
      inStep = inHold;
      if (typeof work === 'function') work(...rest);
      inStep = false;
    };
    const id: number = set(run, ms);
    timers.set(id, { at: performance.now() + (Number(ms) || 0), held: isHeld });
    return id;
  }) as typeof window.setTimeout;
  window.clearTimeout = (id) => {
    if (id !== undefined) timers.delete(Number(id));
    clear(id);
  };
  window.requestAnimationFrame = (work) => {
    const id = ask((now) => {
      frames.delete(id);
      work(now);
    });
    frames.add(id);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    frames.delete(id);
    cancel(id);
  };
  new MutationObserver(() => {
    waits.changed += 1;
  }).observe(document, { attributes: true, characterData: true, childList: true, subtree: true });
  Object.defineProperty(window, '__KITVAS_WAITS__', { value: waits, enumerable: false });
}

/**
 * Runs in the page before its own code: no error keeps a stack until the page is loaded. React's
 * development build makes one for each of its first 10 000 elements, and a driven browser looks its
 * place up at once, which took six seconds of eight on a page of one huge bundle.
 */
export function quietErrors(): void {
  Object.defineProperty(Error, 'stackTraceLimit', {
    configurable: true,
    get: () => 0,
    set: () => undefined,
  });
  addEventListener(
    'load',
    () => {
      Object.defineProperty(Error, 'stackTraceLimit', {
        configurable: true,
        writable: true,
        value: 10,
      });
    },
    { once: true },
  );
}

/**
 * Runs in the page before its own code, on the pages of an original and of its copy: their clock
 * begins at one fixed moment, 15 January 2026, 10:30 local time, and runs on at its true pace, so
 * the time of day and today are the same on both, whenever each is read. The proxy is also what
 * `constructor` of every date names: code asks both that and `instanceof`.
 */
export function fixedClock(): void {
  const RealDate = Date;
  const moved = new RealDate(2026, 0, 15, 10, 30).getTime() - RealDate.now();
  const now = (): number => RealDate.now() + moved;
  const clock = new Proxy(RealDate, {
    construct: (target, given: unknown[], made): object =>
      Reflect.construct(target, given.length === 0 ? [now()] : given, made),
    apply: () => new RealDate(now()).toString(),
    get: (target, key, receiver): unknown =>
      key === 'now' ? now : Reflect.get(target, key, receiver),
  });
  RealDate.prototype.constructor = clock;
  globalThis.Date = clock;
}

/**
 * Runs in the page before its own code: a press let go outside the window, as a check lets go of
 * each, is heard on the body. The browser tells the root element alone, and code that listens on
 * the body would go on as if the button were still held.
 */
export function releaseOnBody(): void {
  const hear = (event: MouseEvent): void => {
    if (event.target !== document.documentElement) return;
    event.stopImmediatePropagation();
    document.body.dispatchEvent(new MouseEvent(event.type, event));
  };
  addEventListener('mouseup', hear, true);
}

/**
 * Runs in the page before its own code: the page's animations count those of elements in a tree of
 * their own, which the browser leaves out. Whoever waits for motion or ends it asks for them all.
 */
export function knowAllMotion(): void {
  const { getAnimations } = Document.prototype;
  const ofTrees = (within: Document | ShadowRoot): Animation[] =>
    [...within.querySelectorAll('*')].flatMap(({ shadowRoot }) =>
      shadowRoot === null ? [] : [...shadowRoot.getAnimations(), ...ofTrees(shadowRoot)],
    );
  Document.prototype.getAnimations = function () {
    return [...getAnimations.call(this), ...ofTrees(this)];
  };
}

/** Before any page opens in the context. */
export async function prepare(context: Context): Promise<void> {
  await context.addInitScript(watchWaits);
  await context.addInitScript(quietErrors);
  await context.addInitScript(releaseOnBody);
  await context.addInitScript(knowAllMotion);
}
