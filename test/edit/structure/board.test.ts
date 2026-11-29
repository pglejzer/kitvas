import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseBoard } from '../../../src/drafts/index.ts';
import { applyBoardOp, type BoardOp } from '../../../src/edit/app/structure/board.ts';
import type { SectionResult } from '../../../src/edit/app/structure/sections.ts';
import { KitvasError, MAX_THINGS } from '../../../src/shared/index.ts';
import { GOOD_LAYOUT, shopDraft, writeVersionFiles } from '../../helpers/draft/drafts.ts';

const BOARD = 'board/things.json';
const QUOTE_TSX = 'src/tsx/board/Quote.tsx';
const QUOTE_SCSS = 'src/scss/board/quote.scss';

const add = (name: string, x = 10, y = 20): Extract<BoardOp, { op: 'addThing' }> => ({
  op: 'addThing',
  name,
  x,
  y,
  box: 320,
  card: 1280,
});

function setup() {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, { 'md/layout.md': GOOD_LAYOUT });
  const apply = (op: BoardOp, version = 1): SectionResult =>
    applyBoardOp({ drafts: store }, 'shop', version, op, (file) =>
      store.readText('shop', `v1/${file}`),
    );
  /** Writes an applied op's files, as the request does. */
  const write = (result: SectionResult): void => {
    assert.ok('files' in result, JSON.stringify(result));
    store.replaceAll(
      'shop',
      result.files.map(({ file, text }) => ({ relPath: `v1/${file}`, text })),
    );
  };
  return { store, apply, write };
}

function filesOf(result: SectionResult): Record<string, string | null> {
  assert.ok('files' in result, JSON.stringify(result));
  return Object.fromEntries(result.files.map(({ file, text }) => [file, text]));
}

test('addThing writes the two files and the board file, and its inverse removes all three', () => {
  const { apply, write } = setup();
  const files = filesOf(apply(add('Quote')));
  assert.deepEqual(Object.keys(files).sort(), [BOARD, QUOTE_SCSS, QUOTE_TSX].sort());
  assert.equal(
    files[QUOTE_TSX],
    'export function Quote() {\n  return <div className="quote"></div>;\n}\n',
  );
  assert.equal(files[QUOTE_SCSS], '.quote {\n}\n');
  assert.deepEqual(parseBoard(files[BOARD] ?? '').things, [
    { name: 'Quote', x: 10, y: 20, box: 320, card: 1280 },
  ]);
  write(apply(add('Quote')));
  // Removing it is the inverse: all three files go back to what they were before.
  const removed = filesOf(apply({ op: 'removeThing', name: 'Quote' }));
  assert.equal(removed[QUOTE_TSX], null);
  assert.equal(removed[QUOTE_SCSS], null);
  assert.deepEqual(parseBoard(removed[BOARD] ?? '').things, []);
});

test('addThing refuses the 31st thing with board-full and a taken name with invalid', () => {
  const { store, apply, write } = setup();
  write(apply(add('Quote')));
  assert.deepEqual(apply(add('Quote')), { refused: 'invalid' });
  assert.deepEqual(apply(add('quote')), { refused: 'invalid' });
  // A section's component name would be imported twice.
  assert.deepEqual(apply(add('Hero')), { refused: 'invalid' });
  assert.deepEqual(apply({ ...add('Quote'), x: 0 }), { refused: 'invalid' });
  const things = Array.from({ length: MAX_THINGS - 1 }, (_, at) => ({
    name: `Thing${at}`,
    x: 0,
    y: 0,
    box: 100,
    card: 1280,
  }));
  store.writeText(
    'shop',
    `v1/${BOARD}`,
    JSON.stringify({ schemaVersion: 1, things: [...things, { ...things[0], name: 'Last' }] }),
  );
  assert.deepEqual(apply(add('Fresh')), { refused: 'board-full' });
});

test('placeThing changes only board/things.json', () => {
  const { apply, write } = setup();
  write(apply(add('Quote')));
  const placed = apply({ op: 'placeThing', name: 'Quote', x: -300, y: 40 });
  assert.deepEqual(Object.keys(filesOf(placed)), [BOARD]);
  assert.deepEqual(parseBoard(filesOf(placed)[BOARD] ?? '').things[0], {
    name: 'Quote',
    x: -300,
    y: 40,
    box: 320,
    card: 1280,
  });
  // The same place changes nothing; a name the board lacks is not found.
  assert.deepEqual(apply({ op: 'placeThing', name: 'Quote', x: 10, y: 20 }), { files: [] });
  assert.deepEqual(apply({ op: 'placeThing', name: 'Other', x: 1, y: 1 }), {
    refused: 'not-found',
  });
  assert.deepEqual(apply({ op: 'removeThing', name: 'Other' }), { refused: 'not-found' });
});

test('addThing keeps home, variant and fit; unmarkThing drops the mark and writes only the board file', () => {
  const { store, apply, write } = setup();
  const home = { anchor: 'sections/Hero:section/h1', place: 'after' } as const;
  const variant = { request: 'r1', index: 1 };
  write(apply({ ...add('Quote'), home, variant, fit: true }));
  assert.deepEqual(parseBoard(store.readText('shop', `v1/${BOARD}`)).things, [
    { name: 'Quote', x: 10, y: 20, box: 320, card: 1280, home, variant, fit: true },
  ]);
  const unmarked = apply({ op: 'unmarkThing', name: 'Quote' });
  assert.deepEqual(Object.keys(filesOf(unmarked)), [BOARD]);
  assert.deepEqual(parseBoard(filesOf(unmarked)[BOARD] ?? '').things, [
    { name: 'Quote', x: 10, y: 20, box: 320, card: 1280, home, fit: true },
  ]);
  assert.deepEqual(apply({ op: 'unmarkThing', name: 'Other' }), { refused: 'not-found' });
});

test('unmarkThing on a thing with no mark changes nothing', () => {
  const { apply, write } = setup();
  write(apply(add('Quote')));
  assert.deepEqual(apply({ op: 'unmarkThing', name: 'Quote' }), { files: [] });
});

test('an op for a version that is not the latest is stale', () => {
  const { apply } = setup();
  assert.throws(
    () => apply(add('Quote'), 2),
    (error) => error instanceof KitvasError && error.code === 'EDIT_STALE_VERSION',
  );
});
