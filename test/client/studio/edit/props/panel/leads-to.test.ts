import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EditorContext } from '../../../../../../client/studio/edit/context.ts';
import type { Env } from '../../../../../../client/studio/edit/props/groups/rows.ts';
import {
  leadsToView,
  openHref,
  PROBLEMS,
  shownLink,
  stateChoices,
} from '../../../../../../client/studio/edit/props/panel/leads-to.ts';
import type { DraftLinks } from '../../../../../../src/studio/api/flows/flow-schemas.ts';
import { EDIT_TEXT_KEYS } from '../../../../../../src/studio/pages/editor/edit-texts.ts';

const BUTTON = 'sections/Cart:section/Button';
const LINK = 'sections/Cart:section/Link';
const TEXT = 'sections/Cart:section/Text';

const checkout = {
  slug: 'checkout',
  title: 'Checkout',
  states: [
    { id: 'empty', label: 'Empty' },
    { id: 'filled', label: 'Filled' },
    { id: 'paid', label: 'Paid' },
  ],
  default: 'filled',
};

const data: DraftLinks = {
  links: [
    { element: BUTTON, to: { draft: 'checkout', state: 'paid' }, problem: null },
    { element: LINK, to: { draft: 'checkout' }, problem: null },
    { element: TEXT, to: { draft: 'receipt', state: 'sent' }, problem: 'draft' },
  ],
  targets: [checkout, { slug: 'plain', title: null, states: [], default: 'default' }],
};

test('the row shows the title and the state of the target', () => {
  assert.deepEqual(shownLink(data, BUTTON), {
    draft: 'checkout',
    title: 'Checkout',
    state: 'paid',
    problem: null,
  });
});

test('a link with no state shows the default state of its target', () => {
  assert.equal(shownLink(data, LINK)?.state, 'filled');
});

test('a broken link keeps its mark, and a target that is gone is named by its slug', () => {
  assert.deepEqual(shownLink(data, TEXT), {
    draft: 'receipt',
    title: 'receipt',
    state: 'sent',
    problem: 'draft',
  });
});

test('an element with no link shows none', () => {
  assert.equal(shownLink(data, 'sections/Cart:section/Stack'), null);
});

test('the states of a target come with its default first', () => {
  assert.deepEqual(stateChoices(checkout), [
    { value: 'filled', label: 'Filled' },
    { value: 'empty', label: 'Empty' },
    { value: 'paid', label: 'Paid' },
  ]);
});

test('Open goes to the target draft in its state, and nowhere when the draft is gone', () => {
  const paid = shownLink(data, BUTTON);
  const gone = shownLink(data, TEXT);
  assert.ok(paid && gone);
  assert.equal(openHref(paid), '/drafts/checkout?state=paid');
  assert.equal(openHref(gone), null);
});

test('two selected elements have no row', () => {
  const env = { views: [{}, {}] } as unknown as Env;
  assert.equal(leadsToView(env, {} as unknown as EditorContext), null);
});

test('every problem of a link has its text', () => {
  for (const problem of PROBLEMS) {
    assert.ok(EDIT_TEXT_KEYS.includes(`leadsTo.problem.${problem}`), problem);
  }
  // The pane's two read states are asked for by a built key.
  for (const state of ['loading', 'failed']) {
    assert.ok(EDIT_TEXT_KEYS.includes(`screens.${state}`), state);
  }
});
