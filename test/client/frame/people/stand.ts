// A stand-in page for the people's overlay: nodes keep their children, classes, styles and text,
// and any use of `innerHTML` throws. Nothing is laid out: every node is 40 by 16.

import { standing } from '../fake-page.ts';

export type Box = { left: number; top: number; width: number; height: number };

/** A marked element of the draft. */
export class Marked {
  id: string;
  box: Box;
  constructor(id: string, box: Box) {
    this.id = id;
    this.box = box;
  }
  getAttribute(name: string): string | null {
    return name === 'data-ks' ? this.id : null;
  }
  getBoundingClientRect(): Box {
    return this.box;
  }
}

export class Node {
  tag: string;
  parent: Node | null = null;
  children: Node[] = [];
  classes = new Set<string>();
  attributes = new Map<string, string>();
  textContent = '';
  style: Record<string, string> & { setProperty(name: string, value: string): void };
  classList = {
    toggle: (name: string, on: boolean): void => {
      if (on) this.classes.add(name);
      else this.classes.delete(name);
    },
  };
  offsetWidth = 40;
  offsetHeight = 16;
  /** Where the node lies in the view, as a test says it. */
  box: Box = { left: 0, top: 0, width: 0, height: 0 };
  listeners: [string, (event: unknown) => void][] = [];

  constructor(tag: string) {
    this.tag = tag;
    const values: Record<string, string> = {};
    this.style = Object.assign(values, {
      setProperty(name: string, value: string): void {
        values[name] = value;
      },
    });
  }

  get innerHTML(): string {
    throw new Error('innerHTML');
  }
  set innerHTML(_value: string) {
    throw new Error('innerHTML');
  }

  get className(): string {
    return [...this.classes].join(' ');
  }
  set className(value: string) {
    this.classes = new Set(value.split(' '));
  }

  get lastElementChild(): Node | null {
    return this.children.at(-1) ?? null;
  }
  get isConnected(): boolean {
    return this.tag === 'body' || (this.parent?.isConnected ?? false);
  }

  setAttribute(name: string, value: string): void {
    if (name === 'class') this.className = value;
    else this.attributes.set(name, value);
  }
  append(...nodes: Node[]): void {
    for (const node of nodes) {
      node.remove();
      node.parent = this;
      this.children.push(node);
    }
  }
  remove(): void {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }
  attachShadow(): Node {
    return this;
  }
  getBoundingClientRect(): Box {
    return this.box;
  }
  addEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.push([type, listener]);
  }
  emit(type: string, event: Record<string, unknown>): void {
    for (const [at, listener] of this.listeners) if (at === type) listener(event);
  }
}

/** What became of an event a test fired at the window. */
export type Fired = { stopped: boolean; prevented: boolean };

export type Stage = {
  /** The nodes on the page now that have this class. */
  all(name: string): Node[];
  /** The page scrolled and the next frame came. */
  scrolled(): void;
  /** What listens to the page's scroll. */
  listening(): number;
  /** The first node on the page with this tag. */
  tag(name: string): Node | undefined;
  /** An event at the window, heard in the order the listeners were added. */
  fire(type: string, event: Record<string, unknown>): Fired;
};

/** Runs `run` on a page 1000 by 2000 that holds `marked`. */
export function onStage(marked: Marked[], run: (stage: Stage) => void): void {
  const body = new Node('body');
  const onScroll = new Set<() => void>();
  let due: (() => void)[] = [];
  const heard: [string, (event: unknown) => void][] = [];
  const all = (from: Node): Node[] => [from, ...from.children.flatMap(all)];
  const globals = {
    document: {
      createElement: (tag: string) => new Node(tag),
      createElementNS: (_space: string, tag: string) => new Node(tag),
      querySelectorAll: () => marked,
      documentElement: { clientWidth: 1000, scrollHeight: 2000 },
      body: Object.assign(body, { scrollHeight: 2000 }),
      addEventListener: (type: string, listener: () => void) => {
        if (type === 'scroll') onScroll.add(listener);
      },
      removeEventListener: (type: string, listener: () => void) => {
        if (type === 'scroll') onScroll.delete(listener);
      },
    },
    window: {
      addEventListener: (type: string, listener: (event: unknown) => void) => {
        heard.push([type, listener]);
      },
      removeEventListener: () => undefined,
    },
    scrollX: 0,
    scrollY: 0,
    requestAnimationFrame: (callback: () => void): number => due.push(callback),
  };
  standing(globals, () => {
    run({
      all: (name) => all(body).filter((node) => node.classes.has(name)),
      scrolled() {
        for (const listener of onScroll) listener();
        const callbacks = due;
        due = [];
        for (const callback of callbacks) callback();
      },
      listening: () => onScroll.size,
      tag: (name) => all(body).find((node) => node.tag === name),
      fire(type, event) {
        const sent = { type, stopped: false, prevented: false };
        let ended = false;
        const full = {
          ...event,
          type,
          stopImmediatePropagation() {
            ended = true;
            sent.stopped = true;
          },
          preventDefault() {
            sent.prevented = true;
          },
        };
        for (const [at, listener] of heard) if (at === type && !ended) listener(full);
        return sent;
      },
    });
  });
}
