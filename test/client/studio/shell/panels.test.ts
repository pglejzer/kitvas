// The side panels on the page: a hidden rail button names no pane, the pane picked last comes back
// when its button shows, and "Show" clears the way to what it shows.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { mountPanels } from '../../../../client/studio/shell/panels.ts';

const observers: { node: Fake; heard: () => void }[] = [];

/** Just enough of an element for the panels to draw on. */
class Fake {
  private off = false;
  textContent = '';
  readonly dataset: Record<string, string> = {};
  readonly attrs = new Map<string, string>();
  readonly one = new Map<string, Fake>();
  readonly all = new Map<string, Fake[]>();
  readonly style = { setProperty: (): void => {} };
  private readonly heard: [string, (event: object) => void][] = [];
  get hidden(): boolean {
    return this.off;
  }
  set hidden(value: boolean) {
    this.off = value;
    for (const observer of observers) if (observer.node === this) observer.heard();
  }
  querySelector(selector: string): Fake | null {
    return this.one.get(selector) ?? null;
  }
  querySelectorAll(selector: string): Fake[] {
    return this.all.get(selector) ?? [];
  }
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
  removeAttribute(): void {}
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.attrs.set(name, '');
    else this.attrs.delete(name);
  }
  addEventListener(type: string, listener: (event: object) => void): void {
    this.heard.push([type, listener]);
  }
  fire(type: string, target?: Fake): void {
    for (const [name, listener] of this.heard) if (name === type) listener({ target });
  }
  contains(): boolean {
    return false;
  }
  closest(selector: string): Fake | null {
    return selector === '[data-show-on-canvas]' && 'showOnCanvas' in this.dataset ? this : null;
  }
  focus(): void {}
}

/** The window of the case at hand: the person's left panel as kept, and its width. */
let kept = { folded: false, tab: 'comments' };
let narrow = false;

const names = ['window', 'document', 'MutationObserver', 'getComputedStyle', 'Element'] as const;
const had = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
before(() => {
  const nothing = { addEventListener: (): void => {} };
  const values = {
    window: {
      ...nothing,
      innerWidth: 1600,
      localStorage: {
        getItem: () => JSON.stringify({ left: kept, right: {} }),
        setItem: () => {},
      },
      matchMedia: () => ({ matches: narrow, ...nothing }),
    },
    document: { ...nothing, activeElement: null, getElementById: () => null },
    // No motion token: a fold moves for the default time.
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    MutationObserver: class {
      private readonly heard: () => void;
      constructor(heard: () => void) {
        this.heard = heard;
      }
      observe(node: Fake): void {
        observers.push({ node, heard: this.heard });
      }
    },
    Element: Fake,
  };
  for (const name of names) {
    Object.defineProperty(globalThis, name, { configurable: true, value: values[name] });
  }
});
after(() => {
  names.forEach((name, index) => {
    const was = had[index];
    if (was) Object.defineProperty(globalThis, name, was);
    else Reflect.deleteProperty(globalThis, name);
  });
});

function setup(options: { folded?: boolean; tab?: string; narrow?: boolean } = {}) {
  observers.length = 0;
  // By default the person's last pane was Comments, in an open panel of a wide window.
  kept = { folded: options.folded ?? false, tab: options.tab ?? 'comments' };
  narrow = options.narrow ?? false;
  const main = new Fake();
  const pane = (id: string): Fake => {
    const node = new Fake();
    node.dataset.pane = id;
    return node;
  };
  const button = (id: string): Fake => {
    const node = new Fake();
    node.dataset.railTab = id;
    return node;
  };
  const layers = button('layers');
  const comments = button('comments');
  const panes = [pane('layers'), pane('comments')];
  const aside = new Fake();
  aside.all.set(':scope > [data-pane]', panes);
  main.one.set('aside[data-side="left"]', aside);
  main.one.set('aside[data-side="right"]', new Fake());
  main.all.set('button[data-rail-tab]', [layers, comments]);
  const shown = (): (string | undefined)[] =>
    panes.filter((one) => !one.hidden).map((one) => one.dataset.pane);
  const show = new Fake();
  show.dataset.showOnCanvas = '';
  return {
    main,
    aside,
    comments,
    show,
    shown,
    mount: () => mountPanels(main as unknown as HTMLElement),
  };
}

test('a remembered pane whose button is hidden is passed over', () => {
  const page = setup();
  page.comments.hidden = true;
  page.mount();
  assert.deepEqual(page.shown(), ['layers']);
});

test('a shown pane whose button is hidden meanwhile gives way at the next draw', () => {
  const page = setup();
  const panels = page.mount();
  assert.deepEqual(page.shown(), ['comments']);
  page.comments.hidden = true;
  panels.toggle('left');
  assert.deepEqual(page.shown(), ['layers']);
});

test('a remembered pane whose button shows later is shown again, and a folded panel stays folded', () => {
  const page = setup({ folded: true });
  page.comments.hidden = true;
  page.mount();
  page.comments.hidden = false;
  assert.deepEqual(page.shown(), ['comments']);
  assert.equal(page.aside.attrs.has('data-folded'), true);
});

test('a button that shows and is not the remembered pane changes nothing', () => {
  const page = setup({ tab: 'layers' });
  page.comments.hidden = true;
  page.mount();
  page.comments.hidden = false;
  assert.deepEqual(page.shown(), ['layers']);
});

test('in a narrow window a click on "Show" closes the panel over the canvas', () => {
  const page = setup({ narrow: true });
  page.mount().toggle('left');
  assert.equal(page.aside.attrs.has('data-overlay'), true);
  page.main.fire('click', page.show);
  assert.equal(page.aside.attrs.has('data-overlay'), false);
});

test('in a wide window a click on "Show" leaves the panel as it is', () => {
  const page = setup();
  page.mount();
  page.main.fire('click', page.show);
  assert.equal(page.aside.attrs.has('data-folded'), false);
  assert.deepEqual(page.shown(), ['comments']);
});
