import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClaudeMarks, placeTag } from '../../../../client/frame/edit/claude-marks.ts';
import { Marked, type Part, runs, type Step, withPage } from '../fake-page.ts';

const view = { width: 1000, height: 800 };
const tag = { width: 60, height: 18 };

test('the tag sits under the bottom right corner', () => {
  const box = { left: 100, top: 100, width: 300, height: 200 };
  assert.deepEqual(placeTag(box, tag, view), { left: 340, top: 304 });
});

test('the tag goes inside the box when there is no room under it', () => {
  const box = { left: 100, top: 590, width: 300, height: 200 };
  assert.deepEqual(placeTag(box, tag, view), { left: 340, top: 790 - 18 - 4 });
});

test('the tag stays inside the window on the left', () => {
  const box = { left: 0, top: 100, width: 30, height: 20 };
  assert.equal(placeTag(box, tag, view).left, 0);
});

test('the tag stays inside the window on the right', () => {
  const box = { left: 900, top: 100, width: 400, height: 20 };
  assert.equal(placeTag(box, tag, view).left, 1000 - 60);
});

// The marks, drawn over a stand-in page (`../fake-page.ts`): its nodes are 40 by 16.

/** A copy of the list row `x:Row`: 300 by 40, 100 from the page's left edge. */
const row = (top: number, log: Step[]): Marked =>
  new Marked('x:Row', { left: 100, top, width: 300, height: 40 }, log);

const sizeReads = (log: readonly Step[]): number => log.filter((step) => step === 'size').length;

const withClass = (parts: readonly Part[], name: string): Part[] =>
  parts.filter((part) => part.classes.has(name));

/** Where a ring is, how large it is, and whether it moves. */
const drawnRing = ({ style, attributes }: Part): (string | boolean | undefined)[] => [
  style.left,
  style.top,
  attributes.get('width'),
  attributes.get('height'),
  attributes.has('data-motion'),
];

test('the tag of a mark is measured once, when it is built', () => {
  const log: Step[] = [];
  const rows = [row(100, log), row(150, log), row(200, log)];
  withPage(log, rows, (page) => {
    createClaudeMarks().set('Claude', [{ id: 'x:Row', motion: false }]);
    // Every tag holds the same word: one width and one height are read for all three.
    assert.equal(sizeReads(log), 2);
    page.scrolled();
    page.scrolled();
    assert.equal(sizeReads(log), 2, 'an update measures no tag');
    // What is drawn is what was: each tag under its row's bottom right corner.
    assert.deepEqual(
      withClass(page.parts, 'tag').map((part) => [part.style.left, part.style.top]),
      [
        ['360px', '144px'],
        ['360px', '194px'],
        ['360px', '244px'],
      ],
    );
  });
});

test('an update of the marks reads every box before its first write', () => {
  const log: Step[] = [];
  const rows = [row(100, log), row(150, log), row(200, log)];
  withPage(log, rows, (page) => {
    createClaudeMarks().set('Claude', [{ id: 'x:Row', motion: true }]);
    for (const copy of rows) copy.reads = 0;
    log.length = 0;
    page.scrolled();
    assert.deepEqual(
      rows.map((copy) => copy.reads),
      [1, 1, 1],
    );
    assert.deepEqual(runs(log), ['box', 'write']);
    // What is drawn is what was: a moving ring 4 px outside each row.
    assert.deepEqual(withClass(page.parts, 'ring').map(drawnRing), [
      ['96px', '96px', '308', '48', true],
      ['96px', '146px', '308', '48', true],
      ['96px', '196px', '308', '48', true],
    ]);
    // The page renders one more copy: the marks are built again, after every box was read.
    rows.push(row(250, log));
    log.length = 0;
    page.scrolled();
    assert.deepEqual(runs(log), ['box', 'write', 'size', 'write']);
    assert.equal(withClass(page.parts, 'tag').at(-1)?.style.top, '294px');
  });
});
