import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  allThingRoots,
  boardKey,
  copyOps,
  dropOnStage,
  freeName,
  freshRoot,
  newThing,
  oneThingOf,
  overEmptyStage,
  placeOp,
  stageSource,
  thingChildren,
  thingOfId,
  thingOfRoot,
  thingRoot,
} from '../../../../../client/studio/edit/board/board-ops.ts';
import type { Item } from '../../../../../client/studio/edit/insert/rules.ts';
import type { Structure } from '../../../../../src/studio/api/edit/structure-schemas.ts';

/** A structure of the elements `ids` name; a `!` before an id marks what its component returns. */
function structureOf(...ids: string[]): Structure {
  const elements = ids.map((marked) => {
    const id = marked.replace(/^!/, '');
    const slash = id.lastIndexOf('/');
    const parent = slash > id.indexOf(':') ? id.slice(0, slash) : null;
    return { id, parent, hash: `h-${id}`, returned: marked !== id };
  });
  return { version: 2, folder: '/d', etags: {}, elements, sections: [] } as unknown as Structure;
}

const QUOTE = structureOf('!board/Quote:div', 'board/Quote:div/button');

test("a thing's root is what the structure says its component returns", () => {
  // A carry brought a statement that holds a div above the return: the root is the second.
  const structure = structureOf(
    'board/Grid1:div',
    '!board/Grid1:div.2',
    '!board/Menu1:Stack',
    'board/Menu1:Stack/div',
    'board/Odd1:span',
  );
  assert.equal(thingRoot(structure, 'Grid1'), 'board/Grid1:div.2');
  assert.equal(thingOfRoot(structure, 'board/Grid1:div'), null);
  assert.equal(thingOfRoot(structure, 'board/Grid1:div.2'), 'Grid1');
  // Wrapped in the editor: the root is the wrapper, whatever its tag.
  assert.equal(thingRoot(structure, 'Menu1'), 'board/Menu1:Stack');
  assert.equal(thingOfRoot(structure, 'board/Menu1:Stack/div'), null);
  // Elements, and none of them returned: no root to name.
  assert.equal(thingRoot(structure, 'Odd1'), null);
  assert.equal(thingRoot(null, 'Menu1'), null);
  assert.equal(thingOfRoot(null, 'board/Menu1:Stack'), null);
});

test('a thing holds the children of its returned root, and none while no root is read', () => {
  const structure = structureOf(
    'board/Grid1:div',
    '!board/Grid1:div.2',
    'board/Grid1:div.2/ul',
    'board/Grid1:div.2/ul/li',
    'board/Grid1:div.2/p',
    'board/Odd1:span',
    '!sections/Hero:section',
  );
  const ids = (name: string): string[] => thingChildren(structure, name).map((one) => one.id);
  assert.deepEqual(ids('Grid1'), ['board/Grid1:div.2/ul', 'board/Grid1:div.2/p']);
  // No root is no child: never every element that has no parent.
  assert.deepEqual(ids('Odd1'), []);
  assert.deepEqual(ids('Broken1'), []);
  assert.deepEqual(thingChildren(null, 'Grid1'), []);
});

test("a thing whose file lists no element is picked by its template's root", () => {
  // The file does not compile: the thing can still be selected and taken off the board.
  assert.equal(thingRoot(QUOTE, 'Broken1'), freshRoot('Broken1'));
  assert.equal(thingOfRoot(QUOTE, 'board/Broken1:div'), 'Broken1');
  assert.deepEqual(boardKey('delete', ['board/Broken1:div'], QUOTE), {
    kind: 'remove',
    ops: [{ op: 'removeThing', name: 'Broken1' }],
  });
});

test('only roots of things are a selection the board arranges', () => {
  const structure = structureOf('!board/A1:div', 'board/A1:div/Button', '!board/B1:div.2');
  assert.equal(allThingRoots(structure, ['board/A1:div', 'board/B1:div.2']), true);
  assert.equal(allThingRoots(structure, []), false);
  assert.equal(allThingRoots(structure, ['board/A1:div', 'board/A1:div/Button']), false);
  assert.equal(allThingRoots(structure, ['board/A1:div', 'sections/Hero:section']), false);
  assert.equal(allThingRoots(structure, ['board/A1:div', 'board/B1:div']), false);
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
  assert.deepEqual(boardKey('delete', ['board/Quote:div'], QUOTE), {
    kind: 'remove',
    ops: [{ op: 'removeThing', name: 'Quote' }],
  });
  assert.deepEqual(boardKey('delete', ['board/Quote:div/button'], QUOTE), {
    kind: 'remove',
    ops: [{ op: 'removeElement', id: 'board/Quote:div/button', hash: 'h-board/Quote:div/button' }],
  });
  assert.deepEqual(boardKey('delete', ['hero:div/button'], QUOTE), { kind: 'none' });
});

test('a thing and its own element selected together give one removal', () => {
  const hit = boardKey('delete', ['board/Quote:div', 'board/Quote:div/button'], QUOTE);
  assert.deepEqual(hit, { kind: 'remove', ops: [{ op: 'removeThing', name: 'Quote' }] });
});

test("Ctrl+D on a thing's root gives addThing beside it and the copy of its element", () => {
  assert.deepEqual(boardKey('duplicate', ['board/Quote:div'], QUOTE), {
    kind: 'copy',
    names: ['Quote'],
  });
  assert.deepEqual(boardKey('duplicate', ['board/Quote:div/button'], QUOTE), { kind: 'none' });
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
  assert.equal(thingOfRoot(QUOTE, 'board/Quote:div'), 'Quote');
  assert.equal(thingOfRoot(QUOTE, 'board/Quote:div/button'), null);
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
