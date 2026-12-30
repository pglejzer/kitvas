// A stand-in page for the tests of what the frame draws over a draft (`edit/edit.ts`,
// `edit/label.ts`, `edit/claude-marks.ts`) and of a state's motion (`drag/motion/motion.ts`).
// A marked element answers the box the test gave it, and a node an overlay makes keeps what was
// set on it. Every box read, every write to an overlay node and every read of a node's size goes
// into one log, in order, so a test can say which came first. Nothing is laid out.

export type Box = { left: number; top: number; width: number; height: number };

/** One step of a draw: a marked element's box read, an overlay node written, its size read. */
export type Step = 'box' | 'write' | 'size';

/** The log with each run of one step said once: `box box write` is `box write`. */
export const runs = (log: readonly Step[]): Step[] =>
  log.filter((step, index) => step !== log[index - 1]);

/** The page's width without its scroll bar, and its height. */
const PAGE = { width: 1000, height: 2000 };

/** The size every overlay node answers: a name's, a tag's. */
const NODE = { width: 40, height: 16 };

/** Runs `run` with `globals` in place of the browser's, and takes them away again. */
export function standing<T>(globals: Readonly<Record<string, unknown>>, run: () => T): T {
  const names = Object.keys(globals);
  const saved = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  for (const name of names) {
    Object.defineProperty(globalThis, name, { value: globals[name], configurable: true });
  }
  try {
    return run();
  } finally {
    for (const [index, name] of names.entries()) {
      const descriptor = saved[index];
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
}

/** A direct node of an element: a text (3), or an element (1) with nodes of its own. */
export type Child = {
  nodeType: number;
  nodeValue?: string;
  childNodes?: Child[];
  getAttribute?: (name: string) => string | null;
};

/** A marked element of the page: its id, and the box the test gave it. */
export class Marked {
  nodeType = 1;
  /** Its picture, unless a test gives it one. */
  src: string | null = null;
  id: string;
  box: Box;
  log: Step[];
  /** How many times its box was read. */
  reads = 0;
  /** Its direct nodes: none, unless a test gives it some. */
  childNodes: Child[] = [];

  constructor(id: string, box: Box, log: Step[]) {
    this.id = id;
    this.box = box;
    this.log = log;
  }

  getAttribute(name: string): string | null {
    if (name === 'src') return this.src;
    return name === 'data-ks' ? this.id : null;
  }

  getBoundingClientRect(): Box {
    this.reads += 1;
    this.log.push('box');
    return this.box;
  }
}

/** The values set on a node's `style` or `dataset`; `log` hears each one as a write. */
const written = (log: Step[]): Record<string, string> =>
  new Proxy<Record<string, string>>(
    {},
    {
      set(values, name, value: string) {
        log.push('write');
        return Reflect.set(values, name, value);
      },
    },
  );

/** A node an overlay makes: it keeps what was set on it, and each change is a logged write. */
export class Part {
  log: Step[];
  classes = new Set<string>();
  attributes = new Map<string, string>();
  text = '';
  style: Record<string, string>;
  dataset: Record<string, string>;
  classList = {
    add: (name: string): void => {
      this.setClass(name, true);
    },
    remove: (name: string): void => {
      this.setClass(name, false);
    },
    toggle: (name: string, on: boolean): void => {
      this.setClass(name, on);
    },
  };

  constructor(log: Step[]) {
    this.log = log;
    this.style = written(log);
    this.dataset = written(log);
  }

  setClass(name: string, on: boolean): void {
    this.log.push('write');
    if (on) this.classes.add(name);
    else this.classes.delete(name);
  }

  get className(): string {
    return [...this.classes].join(' ');
  }

  set className(value: string) {
    this.log.push('write');
    this.classes = new Set(value.split(' '));
  }

  get textContent(): string {
    return this.text;
  }

  set textContent(value: string) {
    this.log.push('write');
    this.text = value;
  }

  get offsetWidth(): number {
    this.log.push('size');
    return NODE.width;
  }

  get offsetHeight(): number {
    this.log.push('size');
    return NODE.height;
  }

  setAttribute(name: string, value: string): void {
    this.log.push('write');
    if (name === 'class') this.classes = new Set(value.split(' '));
    else this.attributes.set(name, value);
  }

  toggleAttribute(name: string, on: boolean): void {
    this.log.push('write');
    if (on) this.attributes.set(name, '');
    else this.attributes.delete(name);
  }

  append(): void {
    this.log.push('write');
  }

  replaceChildren(): void {
    this.log.push('write');
  }

  /** The shadow root is the host itself here. */
  attachShadow(): Part {
    return this;
  }

  /** A host sits at the page's corner. */
  getBoundingClientRect(): Box {
    return { left: 0, top: 0, width: 0, height: 0 };
  }
}

export type Page = {
  /** Every node the overlays made, in the order they were made. */
  parts: Part[];
  /** The page scrolled and the next frame came: what follows the page draws again. */
  scrolled(): void;
};

/**
 * Runs `run` on a page that holds `marked` (a test may add to them: another render), with
 * stand-ins for the browser's globals the overlays read.
 */
export function withPage(log: Step[], marked: readonly Marked[], run: (page: Page) => void): void {
  const parts: Part[] = [];
  const onScroll: (() => void)[] = [];
  let due: (() => void)[] = [];
  const make = (): Part => {
    const part = new Part(log);
    parts.push(part);
    return part;
  };
  const listen = (type: string, listener: () => void): void => {
    if (type === 'scroll') onScroll.push(listener);
  };
  const globals = {
    document: {
      createElement: make,
      createElementNS: make,
      querySelectorAll: () => marked,
      documentElement: { clientWidth: PAGE.width, scrollHeight: PAGE.height },
      head: { append: () => undefined },
      body: { append: () => undefined, scrollHeight: PAGE.height },
      addEventListener: listen,
      removeEventListener: () => undefined,
    },
    window: { addEventListener: listen, removeEventListener: () => undefined },
    scrollX: 0,
    scrollY: 0,
    requestAnimationFrame: (callback: () => void): number => due.push(callback),
    cancelAnimationFrame: () => undefined,
  };
  standing(globals, () => {
    run({
      parts,
      scrolled() {
        for (const listener of onScroll) listener();
        const callbacks = due;
        due = [];
        for (const callback of callbacks) callback();
      },
    });
  });
}
