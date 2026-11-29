import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  drawLabels,
  type LabelItem,
  labelled,
  labelName,
  labelPlace,
  labelText,
} from '../../../../client/frame/edit/label.ts';
import { Part, runs, type Step, withPage } from '../fake-page.ts';

test('the name is the JSX tag of the id', () => {
  assert.equal(labelName('sections/Hero:section/Stack/Button.2'), 'Button');
  assert.equal(labelName('sections/Hero:section'), 'section');
  assert.equal(labelName('sections/Hero:section/Card.Header'), 'Card.Header');
  assert.equal(labelName('sections/Hero:section/Card.Header.3'), 'Card.Header');
  assert.equal(labelName('index:Page'), 'Page');
});

test('hover says the name and select adds the rounded size', () => {
  const box = { width: 320.4, height: 47.6 };
  assert.equal(labelText('a:section/Stack', 'hover', box), 'Stack');
  assert.equal(labelText('a:section/Stack', 'select', box), 'Stack · 320 × 48');
});

test('a label sits above the box, flush left', () => {
  const box = { left: 40, top: 100, width: 200, height: 50 };
  assert.deepEqual(labelPlace(box, 1000, 60, 16), { left: 40, top: 84 });
});

test('a label goes inside the top edge when there is no room above', () => {
  const box = { left: 40, top: 10, width: 200, height: 50 };
  assert.deepEqual(labelPlace(box, 1000, 60, 16), { left: 40, top: 10 });
  assert.deepEqual(labelPlace({ ...box, top: 16 }, 1000, 60, 16), { left: 40, top: 0 });
});

test('a label goes under a box it would cover when there is no room above', () => {
  // Zoomed out, a label keeps its size on screen, so in page pixels it is larger than a button.
  const button = { left: 1400, top: 20, width: 93, height: 37 };
  assert.deepEqual(labelPlace(button, 1885, 320, 45), { left: 1400, top: 57 });
  // A box under twice the label's height would lose most of itself to a label inside it.
  assert.deepEqual(labelPlace({ left: 40, top: 10, width: 200, height: 31 }, 1000, 60, 16), {
    left: 40,
    top: 41,
  });
});

test('a label stays inside the page and never goes below zero on the left', () => {
  const box = { left: 950, top: 100, width: 100, height: 50 };
  assert.deepEqual(labelPlace(box, 1000, 80, 16), { left: 920, top: 84 });
  assert.equal(labelPlace(box, 50, 80, 16).left, 0);
});

test('the hovered and the selected element get a label, one with no id or no box none', () => {
  const box = { left: 0, top: 0, width: 10, height: 10 };
  const shown = labelled([
    { id: 'x:B', kind: 'hover', box },
    { id: 'x:A', kind: 'select', box },
    { id: null, kind: 'hover', box },
    { id: 'x:C', kind: 'hover', box: undefined },
  ]);
  assert.deepEqual(
    shown.map((item) => `${item.id}:${item.kind}`),
    ['x:B:hover', 'x:A:select'],
  );
});

test('a selection of several elements gets no label; a hovered one outside it keeps its own', () => {
  const box = { left: 0, top: 0, width: 10, height: 10 };
  const shown = labelled([
    { id: 'x:C', kind: 'hover', box },
    { id: 'x:A', kind: 'select', box },
    { id: 'x:B', kind: 'select', box },
  ]);
  assert.deepEqual(
    shown.map((item) => `${item.id}:${item.kind}`),
    ['x:C:hover'],
  );
  // Copies of one id are several elements too.
  const rows = labelled([
    { id: 'x:Row', kind: 'select', box },
    { id: 'x:Row', kind: 'select', box },
    { id: 'x:Row', kind: 'select', box },
  ]);
  assert.deepEqual(rows, []);
});

test('the names are written, then measured, then placed', () => {
  const log: Step[] = [];
  const labels: Part[] = [];
  // `Part` has the parts of an element the labels use, and no more.
  const layer = { root: new Part(log), labels } as unknown as Parameters<typeof drawLabels>[0];
  const box = { left: 40, top: 100, width: 200, height: 50 };
  const items: LabelItem[] = [
    { id: 'x:A', kind: 'hover', box },
    { id: 'x:B', kind: 'hover', box: { ...box, top: 300 } },
    { id: 'x:C', kind: 'hover', box: { ...box, left: 990 } },
  ];
  const view = { host: { left: 5, top: 10 }, pageWidth: 1000, scale: 2 };
  withPage(log, [], () => {
    drawLabels(layer, items, view);
    // One layout for all the names: no name is measured between two writes.
    assert.deepEqual(runs(log), ['write', 'size', 'write']);
    // What is drawn is what was: each name above its box, twice its own 40 by 16, in the page.
    assert.deepEqual(
      labels.map(({ text, style }) => [text, style.left, style.top, style.transform]),
      [
        ['A', '35px', '58px', 'scale(2)'],
        ['B', '35px', '258px', 'scale(2)'],
        ['C', '915px', '58px', 'scale(2)'],
      ],
    );
    log.length = 0;
    drawLabels(layer, items.slice(0, 1), view);
    assert.deepEqual(runs(log), ['write', 'size', 'write']);
    assert.deepEqual(
      labels.map((label) => label.classes.has('off')),
      [false, true, true],
    );
  });
});
