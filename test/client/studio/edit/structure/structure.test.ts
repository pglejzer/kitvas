import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_ENTRIES } from '../../../../../client/channel/structure-protocol.ts';
import type { Bridge } from '../../../../../client/studio/edit/bridge.ts';
import { createStore } from '../../../../../client/studio/edit/store.ts';
import {
  createStructureSync,
  frameEntries,
} from '../../../../../client/studio/edit/structure/structure.ts';
import { TAB } from '../../../../../client/studio/edit/sync/tab.ts';
import type { SourceEvent } from '../../../../../src/studio/api/edit/edit-schemas.ts';
import type {
  Structure,
  StructureEntry,
} from '../../../../../src/studio/api/edit/structure-schemas.ts';

const S = 'sections/Pricing:section/Stack';

const entry = (id: string, over: Partial<StructureEntry> = {}): StructureEntry => ({
  id,
  file: 'src/tsx/sections/Pricing.tsx',
  line: 4,
  column: 7,
  tag: 'Card',
  parent: S,
  hash: 'a'.repeat(16),
  text: null,
  props: [],
  component: 'Card',
  movable: null,
  accepts: true,
  mixed: false,
  interactive: false,
  root: null,
  ...over,
});

const structureOf = (elements: StructureEntry[]): Structure => ({
  version: 2,
  folder: '/d/shop/v2',
  etags: {},
  elements,
  sections: [],
});

test('the frame hears of each element what a drag needs, and nothing of its source', () => {
  const structure = structureOf([
    entry(`${S}/Text`),
    entry(S, { root: 'section', mixed: true, returned: true }),
  ]);
  assert.deepEqual(frameEntries(structure), [
    {
      id: `${S}/Text`,
      movable: true,
      lists: [],
      item: false,
      accepts: true,
      mixed: false,
      interactive: false,
      root: null,
      returned: false,
    },
    {
      id: S,
      movable: true,
      lists: [],
      item: false,
      accepts: true,
      mixed: true,
      interactive: false,
      root: 'section',
      returned: true,
    },
  ]);
});

test('an element with a refusal is not movable; a list item says so, movable or not', () => {
  const structure = structureOf([
    entry(`${S}/Card`, { movable: 'in-expression', item: true }),
    // A plain child of the item's template moves as an element (ADR 0065).
    entry(`${S}/Card/Text`, { movable: null, item: false }),
    // An entry that leaves `item` out is no list item.
    entry(`${S}/Button`),
  ]);
  const [item, inner, silent] = frameEntries(structure);
  assert.deepEqual([item?.movable, item?.item], [false, true]);
  assert.deepEqual([inner?.movable, inner?.item], [true, false]);
  assert.deepEqual([silent?.movable, silent?.item], [true, false]);
});

test('the frame hears the lists around each element: their roots, none, or not countable', () => {
  const card = `${S}/Card`;
  const row = `${card}/ul/li`;
  const structure = structureOf([
    entry(card, { lists: [card], item: true }),
    entry(`${card}/Heading`, { lists: [card] }),
    entry(row, { lists: [card, row], item: true }),
    entry(`${S}/aside`, { lists: null }),
    // A structure read by an older server names no lists.
    entry(`${S}/Button`),
  ]);
  assert.deepEqual(
    frameEntries(structure).map((each) => each.lists),
    [[card], [card], [card, row], null, []],
  );
});

test('the frame gets no more entries than the channel takes', () => {
  const many = Array.from({ length: MAX_ENTRIES + 5 }, (_, index) => entry(`${S}/Text.${index}`));
  assert.equal(frameEntries(structureOf(many)).length, MAX_ENTRIES);
});

/** Lets every promise that can settle now settle. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const PRICING = 'src/tsx/sections/Pricing.tsx';

const heardSource = (fields: Partial<SourceEvent>): SourceEvent => ({
  slug: 'shop',
  version: 2,
  files: { [PRICING]: '"new"' },
  by: 'other',
  ...fields,
});

/** A structure sync in edit mode that has read `answers.structure` once. */
async function syncOver(first: Structure) {
  const store = createStore('shop');
  store.set({ on: true });
  const answers = { structure: first };
  const counts = { reads: 0, lost: 0 };
  const bridge = { send: () => undefined } as unknown as Bridge;
  const sync = createStructureSync(
    { slug: 'shop', store, bridge },
    {
      getStructure: async () => {
        counts.reads += 1;
        return { ok: true, status: 200, body: answers.structure };
      },
      lost: () => {
        counts.lost += 1;
      },
    },
  );
  await settled();
  return { store, answers, counts, sync };
}

test('a source with no file reads no structure', async () => {
  const { counts, sync } = await syncOver(structureOf([entry(`${S}/Text`)]));
  assert.equal(counts.reads, 1, 'the read of the start');
  // The board file alone: no element changed.
  sync.heard(heardSource({ files: {}, board: '"b1"' }));
  await settled();
  assert.equal(counts.reads, 1);
  sync.heard(heardSource({}));
  await settled();
  assert.equal(counts.reads, 2, 'a file another writer changed is read');
});

test("a write of another tab is matched like another writer's; this tab's own is passed over", async () => {
  const first = entry(`${S}/Card`, { hash: '1'.repeat(16) });
  const second = entry(`${S}/Card.2`, { hash: '2'.repeat(16) });
  /** The page that holds both cards hears that the first one was deleted in tab `tab`. */
  const heardFrom = async (tab: string) => {
    const { store, answers, counts, sync } = await syncOver(structureOf([first, second]));
    store.set({ selection: [first.id], hidden: [second.id] });
    // The second card has the first one's id now.
    answers.structure = structureOf([{ ...second, id: first.id }]);
    sync.heard(heardSource({ by: 'editor', tab }));
    store.set({ etags: { [PRICING]: '"new"' } });
    await settled();
    const { selection, hidden } = store.get();
    return { lost: counts.lost, selection, hidden };
  };
  // Another tab's: the selected card is gone, and the hidden one is followed to its new id.
  assert.deepEqual(await heardFrom('another-tab-1'), {
    lost: 1,
    selection: [],
    hidden: [first.id],
  });
  // This tab's own: the answer of its edit renames what the page holds; nothing is matched.
  assert.deepEqual(await heardFrom(TAB), {
    lost: 0,
    selection: [first.id],
    hidden: [second.id],
  });
});

test('a selected element whose id is in the new structure no more is matched before it leaves the selection', async () => {
  const first = entry(`${S}/Card`, { hash: '1'.repeat(16) });
  const second = entry(`${S}/Card.2`, { hash: '2'.repeat(16) });
  /** The page has the second card selected and hears another writer's change that left `left`. */
  const after = async (left: Structure) => {
    const { store, answers, counts, sync } = await syncOver(structureOf([first, second]));
    store.set({ selection: [second.id] });
    answers.structure = left;
    sync.heard(heardSource({}));
    await settled();
    return { lost: counts.lost, selection: store.get().selection };
  };
  // The first card was deleted: the selected one has its id now, and stays selected.
  assert.deepEqual(await after(structureOf([{ ...second, id: first.id }])), {
    lost: 0,
    selection: [first.id],
  });
  // The selected card was deleted: the person is told, as for any element that is not found.
  assert.deepEqual(await after(structureOf([first])), { lost: 1, selection: [] });
});

test("after this page's own write, only a tool's change has the element around stand in", async () => {
  const card = entry(`${S}/Card`);
  /** The card was selected, and the structure read after the change holds none. */
  const selectionAfter = async (tool: boolean) => {
    const { store, answers, sync } = await syncOver(structureOf([entry(S), card]));
    const note = { count: 1, ids: [], files: [PRICING], live: [] };
    store.set({ selection: [card.id], applied: tool ? { ...note, tool } : note });
    answers.structure = structureOf([entry(S)]);
    sync.heard(heardSource({ by: 'editor', tab: TAB }));
    store.set({ etags: { [PRICING]: '"new"' } });
    await settled();
    return store.get().selection;
  };
  assert.deepEqual(await selectionAfter(true), [S]);
  // The person's own edit, such as the undo of an insert.
  assert.deepEqual(await selectionAfter(false), []);
});
