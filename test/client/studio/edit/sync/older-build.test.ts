// The mark in the version menu's button while the studio refuses the draft's builds: shown with
// the refusal's words from a refused build and from an edit state that says why, hidden once a
// build succeeds or a state says nothing.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStore } from '../../../../../client/studio/edit/store.ts';
import { createOlderBuild } from '../../../../../client/studio/edit/sync/older-build.ts';
import type { EditState } from '../../../../../src/studio/api/edit/edit-schemas.ts';

const WORDS = 'An older build shows. {reason}';
const REFUSED = 'Kit "acme" failed types in its last check.';
const AGAIN = 'Kit "acme" failed imports in its last check.';

const STATE: EditState = {
  slug: 'shop',
  version: 2,
  session: null,
  format: 'scss',
  etags: {},
  tokens: [],
  things: [],
};

/** The mark as the page draws it: hidden, with no words. */
type Mark = {
  hidden: boolean;
  title: string;
  label: string;
  setAttribute(name: string, value: string): void;
};

/** A page with the editor's texts and a `main` that holds the mark; the globals come back after. */
function onPage(body: (main: HTMLElement, mark: Mark) => void): void {
  const saved = globalThis.document;
  Object.assign(globalThis, {
    document: {
      getElementById: (id: string) =>
        id === 'edit-texts' ? { textContent: JSON.stringify({ olderBuild: WORDS }) } : null,
    },
  });
  const mark: Mark = {
    hidden: true,
    title: '',
    label: '',
    setAttribute(name, value) {
      if (name === 'aria-label') this.label = value;
    },
  };
  const main = {
    querySelector: (selector: string) => (selector === '[data-older-build]' ? mark : null),
  };
  try {
    body(main as unknown as HTMLElement, mark);
  } finally {
    Object.assign(globalThis, { document: saved });
  }
}

const build = (data: Record<string, unknown>) => ({
  event: 'build',
  data: JSON.stringify({ slug: 'shop', version: 2, ms: 0, ...data }),
});

/** The words the mark says, `null` while it is hidden; its tooltip and its name are the same. */
const said = (mark: Mark): string | null => {
  if (mark.hidden) return null;
  assert.equal(mark.title, mark.label);
  return mark.title;
};

test('a refused build shows the mark with why, until a build succeeds', () => {
  onPage((main, mark) => {
    const store = createStore('shop');
    const hear = createOlderBuild({ slug: 'shop', store, main });
    assert.equal(said(mark), null);
    hear(build({ state: 'failed', reason: REFUSED }));
    assert.equal(said(mark), `An older build shows. ${REFUSED}`);
    // A failure with no words of its own leaves the mark, and another draft's build is not this one.
    hear(build({ state: 'failed' }));
    hear(build({ slug: 'cart', state: 'succeeded' }));
    assert.equal(said(mark), `An older build shows. ${REFUSED}`);
    hear(build({ state: 'failed', reason: AGAIN }));
    assert.equal(said(mark), `An older build shows. ${AGAIN}`);
    hear(build({ state: 'succeeded' }));
    assert.equal(said(mark), null);
  });
});

test('a page that opens after the refusal reads it from the edit state, and a state without one hides it', () => {
  onPage((main, mark) => {
    const store = createStore('shop');
    createOlderBuild({ slug: 'shop', store, main });
    store.set({ edit: { ...STATE, reason: REFUSED } });
    assert.equal(said(mark), `An older build shows. ${REFUSED}`);
    // An edit's answer keeps the state's other fields: the mark stays as it is.
    const session = { version: 2, startedAt: 'now' };
    store.set({ edit: { ...STATE, reason: REFUSED, session } });
    assert.equal(said(mark), `An older build shows. ${REFUSED}`);
    store.set({ edit: STATE });
    assert.equal(said(mark), null);
  });
});

test('a build that succeeded is not undone by a later state that still holds the old words', () => {
  onPage((main, mark) => {
    const store = createStore('shop');
    const hear = createOlderBuild({ slug: 'shop', store, main });
    store.set({ edit: { ...STATE, reason: REFUSED } });
    hear(build({ state: 'succeeded' }));
    assert.equal(said(mark), null);
    // The history writes the session into the state it holds, with the words it read before.
    const session = { version: 2, startedAt: 'now' };
    store.set({ edit: { ...STATE, reason: REFUSED, session } });
    assert.equal(said(mark), null);
  });
});
