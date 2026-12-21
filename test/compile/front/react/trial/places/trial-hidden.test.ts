// A mark counts only with a box: one on an element the page does not lay out (kept mounted with
// `display: none`, or `hidden`) lands nothing, so the component stays open for the next variants.
// Every name is invented; the rule is held by two shapes.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Variant } from '../../../../../../src/compile/domain/front/react/trial/trial.ts';
import { nextRound } from '../../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  landed,
  openOf,
} from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import { type Draw, drawing, drawn, ex, unit } from '../../../../fixtures/react-trial.ts';

const shown = { shown: true, clean: true };

test('landed: a mark with no box does not land; one with a box does, and a class under the probe needs none', () => {
  // A part kept mounted inside its closed holder: both marks are on the page, one has a box.
  const closed = drawing({
    ...shown,
    tags: { Popup: 'div', PopupList: 'ul' },
    drawn: ['Popup'],
  });
  assert.equal(landed(closed, 'Popup'), true);
  assert.equal(landed(closed, 'PopupList'), false);
  // A root that hides itself.
  const hidden = drawing({ ...shown, tags: { Sheet: 'aside' }, drawn: [] });
  assert.equal(landed(hidden, 'Sheet'), false);
  assert.equal(landed(drawing({ ...shown, classed: ['Chip'] }), 'Chip'), true);
});

test('landed: a mark with a box lands though its element is a silent live region', () => {
  const live = drawing({
    ...shown,
    tags: { Herald: 'div' },
    drawn: ['Herald'],
    silent: ['Herald'],
  });
  assert.equal(landed(live, 'Herald'), true);
});

const POPUP = ex('<Popup>Popup</Popup>', ['Popup']);
const POPUP_LIST = ex('<Popup><PopupList>Popup list</PopupList></Popup>', ['Popup', 'PopupList']);
const SHEET = ex('<Sheet>Sheet</Sheet>', ['Sheet']);
const CARD = ex('<Card>Card</Card>', ['Card']);
const kit = [unit('Popup'), unit('PopupList'), unit('Sheet'), unit('Card')];

const start = new Map<string, Variant[]>([
  ['Popup', [{ example: POPUP, chain: [] }]],
  ['PopupList', [{ example: POPUP_LIST, chain: ['Popup'] }]],
  ['Sheet', [{ example: SHEET, chain: [] }]],
  ['Card', [{ example: CARD, chain: [] }]],
]);

/** The popup's list is kept mounted with no box; the sheet's own element has none; the card has one. */
const draw: Draw = (name) => {
  if (name === 'Sheet') return drawing({ ...shown, tags: { Sheet: 'aside' }, drawn: [] });
  if (name === 'Card') return drawing({ ...shown, tags: { Card: 'div' }, drawn: ['Card'] });
  return drawing({
    ...shown,
    tags: name === 'Popup' ? { Popup: 'div' } : { Popup: 'div', PopupList: 'ul' },
    drawn: ['Popup'],
  });
};

test('a component whose mark has no box is not chosen and is tried again: a part in its closed holder, a root that hides itself; one with a box is chosen', () => {
  const trial = drawn(new Map(), start, draw);
  assert.deepEqual(openOf(kit, trial, new Set()), ['PopupList', 'Sheet']);
  // Open, each keeps its first variant that showed clean.
  const chosen = chosenExamples(kit, trial, new Set());
  assert.equal(chosen.get('PopupList')?.code, POPUP_LIST.code);
  assert.equal(chosen.get('Card')?.code, CARD.code);
  const next = nextRound(kit, trial, new Set());
  assert.equal(next.has('PopupList'), true);
  assert.equal(next.has('Sheet'), true);
  assert.equal(next.has('Popup'), false);
  assert.equal(next.has('Card'), false);
});
