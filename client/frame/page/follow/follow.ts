// How an overlay stays on the page it draws over: it is drawn again, once per animation frame, on
// scroll, resize, load, size changes and late web fonts, and every frame while a state moves.

export type Follow = {
  /** Listens, if it does not yet, and watches the page's size: the elements watched before go. */
  watch(): void;
  /** Draws again when `element` changes its size. */
  observe(element: Element): void;
  /** The overlay left the page: nothing listens. */
  stop(): void;
  /** Draws every frame until `settled` does (a state's motion). */
  until(settled: Promise<unknown>): void;
};

export function createFollow(update: () => void): Follow {
  let frame = 0;
  let listening = false;
  const observer =
    typeof ResizeObserver === 'function' ? new ResizeObserver(() => schedule()) : undefined;

  function schedule(): void {
    if (frame !== 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  }

  function listen(): void {
    // Capture: scrolling inside any scroll box of the prototype moves its elements too.
    document.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
  }

  function unlisten(): void {
    document.removeEventListener('scroll', schedule, { capture: true });
    window.removeEventListener('resize', schedule);
    window.removeEventListener('load', schedule);
  }

  return {
    watch() {
      if (!listening) {
        listening = true;
        listen();
        // Web fonts that arrive later change the boxes.
        document.fonts?.ready.then(schedule, () => undefined);
      }
      observer?.disconnect();
      observer?.observe(document.documentElement);
      observer?.observe(document.body);
    },
    observe(element) {
      observer?.observe(element);
    },
    stop() {
      observer?.disconnect();
      if (listening) unlisten();
      listening = false;
    },
    until(settled) {
      let active = true;
      const tick = (): void => {
        if (!active) return;
        update();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      const end = (): void => {
        active = false;
        schedule();
      };
      settled.then(end, end);
    },
  };
}
