// The part of a recording's stage that runs in the page: a pointer that glides, a line of words under
// the picture and a card for the first picture. Every part is made with DOM calls and style
// properties, so the studio's content policy stays as it is.

export type StageSetup = { logo: string; unit: number };

type InPage = {
  /** `points` is the way as x and y in turn, spread evenly over `ms`. */
  glide(points: number[], ms: number): Promise<void>;
  /** Draws the pointer at a place at once: a new page has none yet. */
  put(x: number, y: number): void;
  press(): void;
  /** Where the camera looks: the words stand at its foot, at their usual size in the film. */
  look(x: number, y: number, width: number): void;
  say(text: string, code: string): void;
  card(label: string | null): Promise<void>;
  write(text: string, perLetter: number): Promise<void>;
};

declare global {
  interface Window {
    kitvasStage?: InPage;
  }
}

/** Runs in the page. It names nothing outside itself: the browser gets its text alone. */
export function install(setup: StageSetup): void {
  if (window.top !== window || window.kitvasStage) return;
  const u = (value: number): string => `${value * setup.unit}px`;
  const tip = { x: (5.5 * 26 * setup.unit) / 24, y: (3.2 * 26 * setup.unit) / 24 };
  const copper = '#d9773a';
  const mono = "ui-monospace, 'Cascadia Code', 'SF Mono', Menlo, Consolas, monospace";
  let root: HTMLDivElement | null = null;
  let pointer: SVGSVGElement | null = null;
  let line: HTMLDivElement | null = null;
  let cover: HTMLDivElement | null = null;
  let typed: HTMLSpanElement | null = null;
  let layers = 0;
  let lineTimer = 0;
  const place = { x: -80, y: -80 };
  const view = { x: 0, y: 0, width: window.innerWidth };

  const paint = (el: HTMLElement | SVGElement, values: Record<string, string>): void => {
    for (const [name, value] of Object.entries(values)) el.style.setProperty(name, value);
  };
  const make = (values: Record<string, string>, text = ''): HTMLDivElement => {
    const el = document.createElement('div');
    paint(el, values);
    el.textContent = text;
    return el;
  };

  const stage = (): HTMLDivElement => {
    if (!root?.isConnected) {
      const font = getComputedStyle(document.body).fontFamily;
      root = make({
        position: 'fixed',
        inset: '0',
        width: '100vw',
        height: '100vh',
        margin: '0',
        padding: '0',
      });
      paint(root, {
        border: '0',
        background: 'transparent',
        overflow: 'visible',
        'pointer-events': 'none',
      });
      paint(root, { 'font-family': font, color: '#ffffff' });
      root.popover = 'manual';
      document.body.append(root);
      root.showPopover();
      line = make({
        position: 'absolute',
        opacity: '0',
        'text-align': 'center',
        'transform-origin': '50% 100%',
        transition: 'opacity 220ms ease, transform 220ms ease',
      });
      // Light on the dark studio, so nobody takes the words for a part of the product.
      paint(line, { background: '#ffffff', color: '#16181c' });
      paint(line, {
        'border-radius': u(12),
        padding: `${u(13)} ${u(26)}`,
        'font-size': u(25),
        'font-weight': '550',
      });
      paint(line, { 'box-shadow': '0 10px 30px rgba(0, 0, 0, 0.45)', 'white-space': 'nowrap' });
      pointer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      pointer.setAttribute('viewBox', '0 0 24 24');
      pointer.setAttribute('width', String(26 * setup.unit));
      pointer.setAttribute('height', String(26 * setup.unit));
      const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      arrow.setAttribute('d', 'M5.5 3.2v16.6l4.4-4.1 2.9 6.6 2.7-1.2-2.9-6.5h6.1z');
      arrow.setAttribute('fill', '#16181c');
      arrow.setAttribute('stroke', '#ffffff');
      arrow.setAttribute('stroke-width', '1.4');
      arrow.setAttribute('stroke-linejoin', 'round');
      pointer.append(arrow);
      paint(pointer, {
        position: 'absolute',
        left: '0',
        top: '0',
        'transform-origin': `${tip.x}px ${tip.y}px`,
      });
      paint(pointer, { filter: 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45))' });
      root.append(line, pointer);
      put(place.x, place.y);
    }
    // A menu or a dialog opened after the stage would cover the pointer: go back on top of it.
    const open = document.querySelectorAll(':popover-open, dialog[open]').length;
    if (open !== layers) {
      root.hidePopover();
      root.showPopover();
      layers = open;
    }
    return root;
  };

  const put = (x: number, y: number): void => {
    place.x = x;
    place.y = y;
    // Never in `transform`: the press scales the pointer, and `scale` would scale its place too.
    if (pointer) paint(pointer, { translate: `${x - tip.x}px ${y - tip.y}px` });
  };

  /** The words' place: at the foot of what the camera shows, above the editor's ask bar. */
  const words = (raised: boolean): Record<string, string> => {
    const size = view.width / window.innerWidth;
    const foot = view.y + size * (window.innerHeight - 74);
    return {
      left: `${view.x + view.width / 2}px`,
      bottom: `${window.innerHeight - foot}px`,
      transform: `translate(-50%, ${raised ? 0 : 8}px) scale(${size})`,
    };
  };

  const fadeOut = (el: HTMLElement, ms: number): Promise<void> =>
    new Promise((done) => {
      paint(el, { transition: `opacity ${ms}ms ease`, opacity: '0' });
      setTimeout(() => {
        el.remove();
        done();
      }, ms + 40);
    });

  window.kitvasStage = {
    glide(points, ms) {
      stage();
      const way = [place.x, place.y, ...points];
      const last = way.length / 2 - 1;
      const at = (index: number): number => way[index] ?? 0;
      return new Promise((done) => {
        const start = performance.now();
        const step = (now: number): void => {
          const t = Math.min((now - start) / ms, 1);
          const from = Math.min(Math.floor(t * last), last - 1);
          const part = t * last - from;
          put(
            at(from * 2) + (at(from * 2 + 2) - at(from * 2)) * part,
            at(from * 2 + 1) + (at(from * 2 + 3) - at(from * 2 + 1)) * part,
          );
          if (t < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });
    },
    put(x, y) {
      stage();
      put(x, y);
    },
    look(x, y, width) {
      Object.assign(view, { x, y, width });
    },
    press() {
      const ring = make({
        position: 'absolute',
        left: `${place.x}px`,
        top: `${place.y}px`,
        width: u(38),
        height: u(38),
      });
      paint(ring, {
        'border-radius': '50%',
        border: `${u(2)} solid ${copper}`,
        'box-sizing': 'border-box',
      });
      stage().append(ring);
      const grow = [
        { transform: 'translate(-50%, -50%) scale(0.25)', opacity: 0.95 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 },
      ];
      void ring
        .animate(grow, { duration: 440, easing: 'ease-out' })
        .finished.then(() => ring.remove());
      pointer?.animate([{ scale: 1 }, { scale: 0.86 }, { scale: 1 }], { duration: 200 });
    },
    say(text, code) {
      stage();
      const el = line;
      if (!el) return;
      clearTimeout(lineTimer);
      const show = (): void => {
        el.replaceChildren(make({}, text));
        if (code)
          el.append(
            make(
              { 'font-family': mono, 'font-size': u(19), 'font-weight': '500', color: '#a04a12' },
              code,
            ),
          );
        if (code) paint(el.lastElementChild as HTMLElement, { 'margin-top': u(5) });
        paint(el, { opacity: '1', ...words(true) });
      };
      const shown = el.style.opacity === '1';
      paint(el, { opacity: '0', ...(shown ? {} : words(false)) });
      if (text !== '') lineTimer = window.setTimeout(show, shown ? 240 : 0);
    },
    async card(label) {
      const before = cover;
      cover = null;
      typed = null;
      if (label === null) {
        if (before) await fadeOut(before, 520);
        return;
      }
      const grounds = [document.body, document.documentElement].map(
        (el) => getComputedStyle(el).backgroundColor,
      );
      const ground = grounds.find((colour) => colour !== 'rgba(0, 0, 0, 0)') ?? '#0e0f11';
      const next = make({
        position: 'absolute',
        inset: '0',
        background: ground,
        display: 'flex',
        gap: u(24),
      });
      paint(next, {
        'flex-direction': 'column',
        'align-items': 'center',
        'justify-content': 'center',
      });
      const logo = document.createElement('img');
      logo.src = setup.logo;
      logo.alt = 'kitvas';
      paint(logo, { height: u(84), 'margin-bottom': u(8) });
      const title = make({ 'font-size': u(26), color: '#a9afb8', 'font-weight': '500' }, label);
      const box = make({
        'font-family': mono,
        'font-size': u(29),
        'line-height': '1.75',
        'white-space': 'pre',
      });
      paint(box, {
        background: '#1d2025',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        color: '#f2f3f5',
      });
      paint(box, {
        'border-radius': u(14),
        padding: `${u(20)} ${u(28)}`,
        'box-sizing': 'border-box',
      });
      paint(box, { 'min-width': u(1120) });
      const row = make({ display: 'flex', 'align-items': 'center' });
      typed = document.createElement('span');
      typed.textContent = '> ';
      // A caret after the prompt, for `write` to type behind.
      const caret = document.createElement('span');
      paint(caret, {
        display: 'inline-block',
        width: '0.55em',
        height: '1.15em',
        background: copper,
      });
      paint(caret, { 'margin-left': '2px', 'border-radius': '2px' });
      const blink = [
        { opacity: 1 },
        { opacity: 1, offset: 0.5 },
        { opacity: 0, offset: 0.51 },
        { opacity: 0 },
      ];
      caret.animate(blink, { duration: 1060, iterations: Number.POSITIVE_INFINITY });
      row.append(typed, caret);
      box.append(row);
      next.append(logo, title, box);
      stage().prepend(next);
      cover = next;
      before?.remove();
    },
    write(text, perLetter) {
      const target = typed;
      return new Promise((done) => {
        let index = 0;
        const next = (): void => {
          if (!target || index >= text.length) {
            done();
            return;
          }
          const letter = text[index] ?? '';
          target.textContent += letter;
          index += 1;
          // A hand slows down between words.
          const pause = letter === ' ' ? 1.7 : 1;
          setTimeout(next, perLetter * pause * (0.55 + Math.random() * 0.9));
        };
        next();
      });
    },
  };
}
