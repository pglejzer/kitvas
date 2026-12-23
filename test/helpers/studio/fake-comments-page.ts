// Just enough of a page for the comments panel: elements that hold text and children, keep the focus
// as a browser does (a node that is moved or removed loses it), and refuse markup. And invented
// comments to show in it.

import type { CommentView, ReplyView } from '../../../src/shared/values/share.ts';

type Listener = (event: object) => void;

/**
 * The texts that have a place to fill in, and the one a name is compared with; every other word reads
 * as its key.
 */
const TEXTS = { 'comments.place': '{element} in {section}', 'comments.host': 'Host' };

export class Fake {
  textContent = '';
  className = '';
  title = '';
  type = '';
  value = '';
  id = '';
  popover = '';
  hidden = false;
  disabled = false;
  readOnly = false;
  maxLength = -1;
  rows = 0;
  tabIndex = -1;
  scrollTop = 0;
  offsetHeight = 0;
  offsetWidth = 0;
  /** Where the node lies, as `getBoundingClientRect` says it. */
  at = { top: 0, bottom: 0, right: 0 };
  /** The node everything on the page is under. */
  top = false;
  open = false;
  parent: Fake | null = null;
  children: Fake[] = [];
  readonly tag: string;
  readonly dataset: Record<string, string> = {};
  readonly attributes = new Map<string, string>();
  readonly properties = new Map<string, string>();
  readonly style = {
    setProperty: (name: string, value: string): void => void this.properties.set(name, value),
  };
  private readonly heard: [string, Listener][] = [];
  private readonly page: { activeElement: Fake | null };

  constructor(tag: string, page: { activeElement: Fake | null }) {
    this.tag = tag;
    this.page = page;
  }

  set innerHTML(_value: string) {
    throw new Error('markup');
  }
  setAttribute(name: string, value: string): void {
    if (name === 'class') this.className = value;
    else this.attributes.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  addEventListener(type: string, listener: Listener): void {
    this.heard.push([type, listener]);
  }
  /** Runs what listens to `type`. */
  fire(type: string, event: object = {}): void {
    const whole = { preventDefault: () => {}, stopPropagation: () => {}, ...event };
    for (const [name, listener] of this.heard) if (name === type) listener(whole);
  }
  contains(node: Fake | null): boolean {
    for (let one = node; one; one = one.parent) if (one === this) return true;
    return false;
  }
  get isConnected(): boolean {
    return this.top || (this.parent?.isConnected ?? false);
  }
  remove(): void {
    if (this.contains(this.page.activeElement)) this.page.activeElement = null;
    const siblings = this.parent?.children;
    siblings?.splice(siblings.indexOf(this), 1);
    this.parent = null;
  }
  insertBefore(node: Fake, before: Fake | null): void {
    node.remove();
    node.parent = this;
    this.children.splice(before ? this.children.indexOf(before) : this.children.length, 0, node);
  }
  append(...nodes: Fake[]): void {
    for (const node of nodes) this.insertBefore(node, null);
  }
  get parentElement(): Fake | null {
    return this.parent;
  }
  matches(selector: string): boolean {
    return selector === ':popover-open' && this.open;
  }
  prepend(node: Fake): void {
    this.insertBefore(node, this.children[0] ?? null);
  }
  replaceChildren(...nodes: Fake[]): void {
    for (const child of [...this.children]) child.remove();
    this.append(...nodes);
  }
  get lastElementChild(): Fake | null {
    return this.children.at(-1) ?? null;
  }
  focus(): void {
    this.page.activeElement = this;
  }
  getBoundingClientRect(): { top: number; bottom: number; right: number } {
    return this.at;
  }
  showPopover(): void {
    this.open = true;
  }
  hidePopover(): void {
    this.open = false;
  }
  requestSubmit(): void {
    this.fire('submit');
  }
}

/** Puts `document` and `window` in place; `restore` takes them away. */
export function fakePage(): {
  document: { activeElement: Fake | null };
  window: Fake;
  restore(): void;
} {
  const page: { activeElement: Fake | null } = { activeElement: null };
  const create = (tag: string): Fake => new Fake(tag, page);
  const document = Object.assign(page, {
    createElement: create,
    createElementNS: (_space: string, tag: string) => create(tag),
    getElementById: () => ({ textContent: JSON.stringify(TEXTS) }),
  });
  const names = ['document', 'window'] as const;
  const had = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  Object.defineProperty(globalThis, 'document', { configurable: true, value: document });
  const window = Object.assign(create('window'), { innerWidth: 1280, innerHeight: 800 });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: window });
  return {
    document,
    window,
    restore() {
      for (const [index, name] of names.entries()) {
        const before = had[index];
        if (before) Object.defineProperty(globalThis, name, before);
        else Reflect.deleteProperty(globalThis, name);
      }
    },
  };
}

/** Every node under `node`, itself first. */
export const all = (node: Fake): Fake[] => [node, ...node.children.flatMap(all)];

/** The nodes under `node` that have the class `name`. */
export const byClass = (node: Fake, name: string): Fake[] =>
  all(node).filter((one) => one.className.split(' ').includes(name));

export const reply = (id: string, over: Partial<ReplyView> = {}): ReplyView => ({
  id,
  by: 'Tom',
  tone: 2,
  mine: false,
  at: '2026-12-23T10:00:00.000Z',
  text: `words of ${id}`,
  edited: false,
  ...over,
});

export const comment = (id: string, over: Partial<CommentView> = {}): CommentView => ({
  ...reply(id),
  element: null,
  gone: false,
  done: false,
  thumbs: { count: 0, mine: false },
  replies: [],
  ...over,
});
