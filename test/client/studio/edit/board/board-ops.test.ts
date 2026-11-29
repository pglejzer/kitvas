import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  allThingRoots,
  boardKey,
  copyOps,
  dropOnStage,
  freeName,
  newThing,
  oneThingOf,
  overEmptyStage,
  placeOp,
  rootOf,
  stageSource,
  thingOfId,
  thingOfRoot,
} from '../../../../../client/studio/edit/board/board-ops.ts';
import type { Item } from '../../../../../client/studio/edit/insert/rules.ts';

test('only roots of things are a selection the board arranges', () => {
  assert.equal(allThingRoots(['board/A1:div', 'board/B1:div']), true);
  assert.equal(allThingRoots([]), false);
  assert.equal(allThingRoots(['board/A1:div', 'board/A1:div/Button']), false);
  assert.equal(allThingRoots(['board/A1:div', 'sections/Hero:section']), false);
});

test('a free name counts up from the component name and is never the name itself', () => {
  // A thing named Button would hide the kit's Button in its own file.
  assert.equal(freeName('Button', []), 'Button1');
  assert.equal(freeName('Button', ['Button1']), 'Button2');
  assert.equal(freeName('Button', ['Button1', 'Button2', 'Button3']), 'Button4');
  assert.equal(freeName('price card', []), 'Pricecard1');
  assert.equal(freeName('3d', []), 'Thing3d1');
});

test('a drop on the empty stage gives addThing then insertElement with the same name', () => {
  const made = newThing('Button', ['Button1'], { x: 120.4, y: -30 }, 1280);
  assert.deepEqual(made, { name: 'Button2', x: 120, y: -30, box: 320, card: 1280 });
  // A component from the palette hugs what it holds: its box is only the most it may take.
  const thing = { ...made, fit: true as const };
  const ops = dropOnStage(thing, '<Button>Save</Button>');
  assert.deepEqual(ops, [
    { op: 'addThing', name: 'Button2', x: 120, y: -30, box: 320, card: 1280, fit: true },
    {
      op: 'insertElement',
      anchor: 'board/Button2:div',
      place: 'first',
      source: '<Button>Save</Button>',
    },
  ]);
});

test('a place past the range is kept in it, and the box never passes the card', () => {
  const far = newThing('Card', [], { x: 90_000, y: -90_000 }, 390);
  assert.equal(far.x, 20_000);
  assert.equal(far.y, -20_000);
  assert.equal(far.box, 320);
  assert.equal(newThing('Card', [], { x: 0, y: 0 }, 200).box, 200);
  assert.deepEqual(placeOp('Card', 1.6, 3), { op: 'placeThing', name: 'Card', x: 2, y: 3 });
});

test('a drop over a card gives what it gave before', () => {
  const card = { left: 0, top: 0, right: 400, bottom: 800 };
  assert.equal(overEmptyStage([card], { x: 200, y: 200 }), false);
  assert.equal(overEmptyStage([card], { x: 600, y: 200 }), true);
  const section: Item = { kind: 'section', slug: 'a', section: 'hero', purpose: 'x' };
  assert.equal(stageSource(section), null);
  const icon: Item = { kind: 'icon', component: 'Icon', name: 'star' };
  assert.deepEqual(stageSource(icon), { base: 'Icon', source: '<Icon name="star" />' });
});

test("Delete on a thing's root gives removeThing, on an element inside it removeElement", () => {
  assert.deepEqual(boardKey('delete', [rootOf('Quote')]), {
    kind: 'remove',
    ops: [{ op: 'removeThing', name: 'Quote' }],
  });
  const hashes = new Map([['board/Quote:div/button', 'h1']]);
  assert.deepEqual(boardKey('delete', ['board/Quote:div/button'], hashes), {
    kind: 'remove',
    ops: [{ op: 'removeElement', id: 'board/Quote:div/button', hash: 'h1' }],
  });
  assert.deepEqual(boardKey('delete', ['hero:div/button']), { kind: 'none' });
});

test('a thing and its own element selected together give one removal', () => {
  const hit = boardKey('delete', [rootOf('Quote'), 'board/Quote:div/button']);
  assert.deepEqual(hit, { kind: 'remove', ops: [{ op: 'removeThing', name: 'Quote' }] });
});

test("Ctrl+D on a thing's root gives addThing beside it and the copy of its element", () => {
  assert.deepEqual(boardKey('duplicate', [rootOf('Quote')]), { kind: 'copy', names: ['Quote'] });
  assert.deepEqual(boardKey('duplicate', ['board/Quote:div/button']), { kind: 'none' });
  const ops = copyOps(
    { name: 'Quote', x: 100, y: 40, box: 320, card: 1280 },
    ['Quote'],
    '<Button>Save</Button>',
  );
  assert.deepEqual(ops, [
    { op: 'addThing', name: 'Quote1', x: 444, y: 40, box: 320, card: 1280 },
    {
      op: 'insertElement',
      anchor: 'board/Quote1:div',
      place: 'first',
      source: '<Button>Save</Button>',
    },
  ]);
  assert.equal(copyOps({ name: 'Quote', x: 0, y: 0, box: 10, card: 10 }, [], null).length, 1);
});

test('the names of the board are read from element ids', () => {
  assert.equal(thingOfRoot('board/Quote:div'), 'Quote');
  assert.equal(thingOfRoot('board/Quote:div/p'), null);
  assert.equal(thingOfId('board/Quote:div/p'), 'Quote');
  assert.equal(thingOfId('hero:div'), null);
});

test('a selection is in one thing when every id belongs to the same thing', () => {
  assert.equal(oneThingOf(['board/Quote:div']), 'Quote');
  assert.equal(oneThingOf(['board/Quote:div', 'board/Quote:div/p']), 'Quote');
  assert.equal(oneThingOf(['board/Quote:div', 'board/Card1:div']), null);
  assert.equal(oneThingOf(['board/Quote:div', 'hero:div']), null);
  assert.equal(oneThingOf(['hero:div']), null);
  assert.equal(oneThingOf([]), null);
});
