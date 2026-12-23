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
  style.width,
  style.height,
  attributes.has('data-motion'),
];

const mark = (motion: boolean, label = 'Claude', tone = 0) => ({
  id: 'x:Row',
  motion,
  label,
  tone,
});

test('the tag of a mark is measured once, when it is built', () => {
  const log: Step[] = [];
  const rows = [row(100, log), row(150, log), row(200, log)];
  withPage(log, rows, (page) => {
    createClaudeMarks().set([mark(false)]);
    // One width and one height for each of the three tags.
    assert.equal(sizeReads(log), 6);
    page.scrolled();
    page.scrolled();
    assert.equal(sizeReads(log), 6, 'an update measures no tag');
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
    createClaudeMarks().set([mark(true)]);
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
      ['96px', '96px', '308px', '48px', true],
      ['96px', '146px', '308px', '48px', true],
      ['96px', '196px', '308px', '48px', true],
    ]);
    // The page renders one more copy: the marks are built again, after every box was read.
    rows.push(row(250, log));
    log.length = 0;
    page.scrolled();
    assert.deepEqual(runs(log), ['box', 'write', 'size', 'write']);
    assert.equal(withClass(page.parts, 'tag').at(-1)?.style.top, '294px');
  });
});

test('each mark has its own words and its turning colours cover the ring', () => {
  const log: Step[] = [];
  const title = new Marked('x:Title', { left: 100, top: 150, width: 300, height: 40 }, log);
  const rows = [row(100, log), title];
  withPage(log, rows, (page) => {
    const marks = createClaudeMarks();
    marks.set([
      mark(true, 'Claude is working'),
      { ...mark(true, 'Claude is checking'), id: 'x:Title' },
    ]);
    // The sheet is a node with text too: only the words of the marks count.
    const words = (): string[] =>
      page.parts.map((part) => part.text).filter((text) => text.includes('Claude'));
    assert.deepEqual(words(), ['Claude is working', 'Claude is checking']);
    // A square of 200 px, stretched so that it covers 308 by 48 at every angle of its turn.
    const [wide = 0, high = 0] = (withClass(page.parts, 'turn')[0]?.style.scale ?? '')
      .split(' ')
      .map((scale) => Math.round((Number(scale) * 200) / Math.SQRT2));
    assert.deepEqual([wide, high], [308, 48]);
    // New words on the same elements: the tags are drawn again.
    marks.set([mark(true, 'Claude is reading')]);
    assert.equal(words().at(-1), 'Claude is reading');
  });
});

test('a mark at work is lit and moves only where motion is wanted; a still one is a dashed line', () => {
  withPage([], [], (page) => {
    createClaudeMarks().set([mark(true)]);
    const sheet = page.parts.find((part) => part.text.includes('.ring'))?.text ?? '';
    const [still = '', moving = ''] = sheet.split('@media (prefers-reduced-motion: no-preference)');
    assert.match(still, /\.ring \{[^}]*border: 2px dashed var\(--kv-select, Highlight\)/);
    assert.match(still, /\.ring > \* \{ display: none;/);
    assert.match(still, /\.ring\[data-motion\] > \* \{ display: block;/);
    // Without motion the sheen waits outside the element, and the line and the light stand still.
    assert.match(still, /\.sheen::before \{[^}]*transform: translateX\(-100%\)/);
    assert.doesNotMatch(still, /animation/);
    for (const part of ['.light', '.turn::before', '.sheen::before']) {
      assert.ok(moving.includes(`${part} { animation: `), part);
    }
  });
});

test("an agent's mark has its colour, and a changed one is drawn again", () => {
  const log: Step[] = [];
  withPage(log, [row(100, log)], (page) => {
    const marks = createClaudeMarks();
    const last = (name: string): string => withClass(page.parts, name).at(-1)?.style.cssText ?? '';
    marks.set([mark(true, 'Prices', 1)]);
    for (const name of ['ring', 'tag']) {
      assert.match(last(name), /--kv-team: #ea580c; --kv-team-ground: #c2410c;/, name);
    }
    // The same words, another agent.
    marks.set([mark(true, 'Prices', 2)]);
    assert.match(last('ring'), /--kv-team: #8b5cf6;/);
    marks.set([mark(true, 'Prices')]);
    assert.equal(last('ring'), '');
  });
});

test('a mark without words is a ring alone', () => {
  const log: Step[] = [];
  withPage(log, [row(100, log)], (page) => {
    createClaudeMarks().set([mark(false, '')]);
    assert.equal(withClass(page.parts, 'ring').length, 1);
    assert.equal(withClass(page.parts, 'tag').length, 0);
    assert.equal(sizeReads(log), 0);
  });
});
