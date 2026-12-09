import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseFrameMessage, parseStudioMessage } from '../../../client/channel/protocol.ts';
import {
  MAX_BUTTONS,
  MAX_HANDLE_PROPERTIES,
  MAX_PICKS,
  MAX_PX,
  parseStructureFrame,
  parseStructureStudio,
} from '../../../client/channel/structure-protocol.ts';
import { MAX_LIST_DEPTH, MAX_LIST_PLACE } from '../../../src/shared/values/paths.ts';
import {
  MAX_CHILD_SLOT,
  MAX_READ_DEPTH,
  MAX_READ_PARTS,
  MAX_READ_TEXT,
  MAX_READS,
} from '../../../src/shared/values/reads.ts';

const CHANNEL = 'abcdefghijklmnop';
const head = { kitvas: 1, channel: CHANNEL };
const id = 'sections/Pricing:section/Stack/Card';
const row = `${id}/ul/li`;
const entry = {
  id,
  movable: false,
  lists: [id],
  item: true,
  accepts: true,
  mixed: false,
  interactive: false,
  root: null,
  returned: false,
};

test('the frame may say a list item was dropped at another place', () => {
  const good = [
    { type: 'reorder', id, from: [0], to: [2] },
    { type: 'reorder', id: row, from: [2, MAX_LIST_PLACE], to: [0, 0] },
  ];
  for (const fields of good) {
    assert.deepEqual(parseStructureFrame(fields, CHANNEL), { ...head, ...fields });
    // And through the whole channel, as the page hears it.
    assert.deepEqual(parseFrameMessage({ ...head, ...fields }, CHANNEL), { ...head, ...fields });
  }
});

test('a reorder names an element and two paths of one length, nothing else', () => {
  const deep = Array.from({ length: MAX_LIST_DEPTH + 1 }, () => 0);
  const bad = [
    { type: 'reorder', id: '<b>', from: [0], to: [1] },
    { type: 'reorder', id, from: [-1], to: [1] },
    { type: 'reorder', id, from: [0.5], to: [1] },
    { type: 'reorder', id, from: [0], to: [MAX_LIST_PLACE + 1] },
    { type: 'reorder', id, from: ['0'], to: [1] },
    { type: 'reorder', id, from: [0] },
    { type: 'reorder', id, from: [0], to: [Number.NaN] },
    // Two paths of another length name two different lists.
    { type: 'reorder', id, from: [0, 1], to: [1] },
    // A path names a list: an item of no list cannot be reordered.
    { type: 'reorder', id, from: [], to: [] },
    { type: 'reorder', id, from: deep, to: deep },
    // The message before ADR 0065.
    { type: 'reorder', id, item: 0, to: 1 },
  ];
  for (const [index, fields] of bad.entries()) {
    assert.equal(parseStructureFrame(fields, CHANNEL), undefined, `reorder ${index}`);
  }
  // What is not in the message's shape does not go through.
  assert.deepEqual(
    parseStructureFrame({ type: 'reorder', id, from: [1], to: [0], x: 4 }, CHANNEL),
    { ...head, type: 'reorder', id, from: [1], to: [0] },
  );
});

test('a rectangle may take nothing, names copies, and says whether it adds', () => {
  assert.deepEqual(parseStructureFrame({ type: 'rect', picks: [], add: false }, CHANNEL), {
    ...head,
    type: 'rect',
    picks: [],
    add: false,
  });
  const picks = [{ id }, { id: row, item: 4 }, { id: row, item: 5, path: [1, 2] }];
  assert.deepEqual(parseStructureFrame({ type: 'rect', picks, add: true }, CHANNEL), {
    ...head,
    type: 'rect',
    picks,
    add: true,
  });
  // A copy carries its id, its item and its path, nothing else.
  assert.deepEqual(
    parseStructureFrame({ type: 'rect', picks: [{ id, item: 1, x: 4 }], add: false }, CHANNEL),
    { ...head, type: 'rect', picks: [{ id, item: 1 }], add: false },
  );
  const full = Array.from({ length: MAX_PICKS }, (_, item) => ({ id: row, item }));
  const taken = parseStructureFrame({ type: 'rect', picks: full, add: false }, CHANNEL);
  assert.equal(taken?.type, 'rect');
  const many = Array.from({ length: MAX_PICKS + 1 }, (_, item) => ({ id: row, item }));
  const bad = [
    { type: 'rect', picks: many, add: false },
    { type: 'rect', picks: [{ id }] },
    { type: 'rect', picks: [{ id: '<b>' }], add: false },
    { type: 'rect', picks: [{ id }], add: 'yes' },
    { type: 'rect', picks: [id], add: false },
    { type: 'rect', picks: [{ id, item: -1 }], add: false },
    { type: 'rect', picks: [{ id, path: [0.5] }], add: false },
    // The message before ADR 0065 named ids.
    { type: 'rect', ids: [id], add: false },
  ];
  for (const [index, fields] of bad.entries()) {
    assert.equal(parseStructureFrame(fields, CHANNEL), undefined, `rect ${index}`);
  }
});

test('a context menu may name the copy and the box under the pointer', () => {
  const base = { type: 'menu', id: row, x: 5, y: 6 };
  const box = { x: 1, y: 2, width: 30, height: 0 };
  assert.deepEqual(parseStructureFrame(base, CHANNEL), { ...head, ...base });
  assert.deepEqual(parseStructureFrame({ ...base, id: null }, CHANNEL), {
    ...head,
    ...base,
    id: null,
  });
  const full = { ...base, item: 3, path: [1, 3], box };
  assert.deepEqual(parseStructureFrame(full, CHANNEL), { ...head, ...full });
  assert.deepEqual(parseFrameMessage({ ...head, ...full }, CHANNEL), { ...head, ...full });
  // Fields that are absent stay absent.
  const parsed = parseStructureFrame(base, CHANNEL);
  assert.ok(parsed && !('item' in parsed) && !('path' in parsed) && !('box' in parsed));
  const bad = [
    { ...base, box: { ...box, width: -1 } },
    { ...base, box: { ...box, height: -1 } },
    { ...base, box: { x: 1, y: 2, width: 3 } },
    { ...base, box: 'big' },
    { ...base, box: { ...box, x: Number.NaN } },
    { ...base, item: -1 },
    { ...base, item: 1.5 },
    { ...base, path: [0.5] },
    { ...base, path: 'a' },
    { ...base, path: Array.from({ length: MAX_LIST_DEPTH + 1 }, () => 0) },
  ];
  for (const [index, fields] of bad.entries()) {
    assert.equal(parseStructureFrame(fields, CHANNEL), undefined, `menu ${index}`);
  }
});

test('the page may pass on a release it heard over the frame', () => {
  const good = [
    { type: 'release', x: 40, y: 60.5, shift: false, alt: false },
    { type: 'release', x: 0, y: 0, shift: true, alt: true },
  ];
  for (const fields of good) {
    assert.deepEqual(parseStructureStudio(fields, CHANNEL), { ...head, ...fields });
    assert.deepEqual(parseStudioMessage({ ...head, ...fields }, CHANNEL), { ...head, ...fields });
  }
  const bad = [
    { type: 'release', x: 40, y: 60 },
    { type: 'release', x: 40, y: 60, shift: false },
    { type: 'release', x: '40', y: 60, shift: false, alt: false },
    { type: 'release', x: 40, y: Number.NaN, shift: false, alt: false },
    { type: 'release', x: 40, y: 60, shift: 1, alt: false },
  ];
  for (const [index, fields] of bad.entries()) {
    assert.equal(parseStructureStudio(fields, CHANNEL), undefined, `release ${index}`);
  }
});

test('the page says which handles an element cannot take and which take steps only', () => {
  const good = [
    { type: 'handles', on: true, blocked: [], stepped: [] },
    { type: 'handles', on: true, blocked: ['width', 'height'], stepped: ['gap'] },
    { type: 'handles', on: false, blocked: ['padding-top'], stepped: [] },
  ];
  for (const fields of good) {
    assert.deepEqual(parseStructureStudio(fields, CHANNEL), { ...head, ...fields });
    assert.deepEqual(parseStudioMessage({ ...head, ...fields }, CHANNEL), { ...head, ...fields });
  }
});

test('a handles message without its two lists of property names is refused', () => {
  const names = Array.from({ length: MAX_HANDLE_PROPERTIES + 1 }, () => 'gap');
  const bad = [
    { type: 'handles', on: true },
    { type: 'handles', on: true, blocked: [] },
    { type: 'handles', on: true, stepped: [] },
    { type: 'handles', on: 'yes', blocked: [], stepped: [] },
    { type: 'handles', on: true, blocked: 'width', stepped: [] },
    { type: 'handles', on: true, blocked: [4], stepped: [] },
    { type: 'handles', on: true, blocked: ['--kit-space-md'], stepped: [] },
    { type: 'handles', on: true, blocked: ['width;color'], stepped: [] },
    { type: 'handles', on: true, blocked: ['Width'], stepped: [] },
    { type: 'handles', on: true, blocked: [], stepped: names },
  ];
  for (const [index, fields] of bad.entries()) {
    assert.equal(parseStructureStudio(fields, CHANNEL), undefined, `handles ${index}`);
  }
});

test('a structure entry says whether the element is a list item', () => {
  const fields = { type: 'structure', entries: [entry, { ...entry, item: false }] };
  assert.deepEqual(parseStructureStudio(fields, CHANNEL), { ...head, ...fields });
  // An entry that leaves it out is a bad entry: it is dropped, the good ones stay.
  const silent = {
    id,
    movable: false,
    lists: [id],
    accepts: true,
    mixed: false,
    interactive: false,
    root: null,
    returned: false,
  };
  const bad = [silent, { ...entry, item: 'yes' }, { ...entry, item: 1 }];
  for (const [index, one] of bad.entries()) {
    const message = { type: 'structure', entries: [entry, one] };
    const kept = { ...head, type: 'structure', entries: [entry] };
    assert.deepEqual(parseStructureStudio(message, CHANNEL), kept, `entry ${index}`);
  }
});

// Failed while the entry had no `returned`, and one bad entry dropped the whole message.
test('a structure entry says whether it is the element its section returns', () => {
  const root = { ...entry, root: 'section', returned: true };
  const fields = { type: 'structure', entries: [entry, root] };
  assert.deepEqual(parseStructureStudio(fields, CHANNEL), { ...head, ...fields });
  const bad = [
    { ...entry, returned: undefined },
    { ...entry, returned: 'yes' },
  ];
  for (const [index, one] of bad.entries()) {
    const message = { type: 'structure', entries: [one, entry] };
    const kept = { ...head, type: 'structure', entries: [entry] };
    assert.deepEqual(parseStructureStudio(message, CHANNEL), kept, `returned ${index}`);
  }
});

test('a structure entry names the lists around the element, or says they cannot be counted', () => {
  const entries = [
    { ...entry, lists: [] },
    { ...entry, id: row, lists: [id, row] },
    { ...entry, lists: null, item: false },
  ];
  const fields = { type: 'structure', entries };
  assert.deepEqual(parseStructureStudio(fields, CHANNEL), { ...head, ...fields });
  const silent = {
    id,
    movable: false,
    item: true,
    accepts: true,
    mixed: false,
    interactive: false,
    root: null,
    returned: false,
  };
  const deep = Array.from({ length: MAX_LIST_DEPTH + 1 }, () => id);
  const bad = [
    silent,
    { ...entry, lists: 'none' },
    { ...entry, lists: ['<b>'] },
    { ...entry, lists: [4] },
    { ...entry, lists: deep },
  ];
  for (const [index, one] of bad.entries()) {
    const message = { type: 'structure', entries: [entry, one] };
    const kept = { ...head, type: 'structure', entries: [entry] };
    assert.deepEqual(parseStructureStudio(message, CHANNEL), kept, `lists ${index}`);
  }
});

test('a carry past the edge tells its phase, the source, the point, the buttons and Alt', () => {
  const source = { kind: 'move', ids: [id, row] };
  const good = [
    { type: 'carry', phase: 'out', source, x: -20, y: 120.5, buttons: 1, alt: false },
    {
      type: 'carry',
      phase: 'move',
      source,
      x: -MAX_PX,
      y: MAX_PX,
      buttons: MAX_BUTTONS,
      alt: true,
    },
    { type: 'carry', phase: 'in', source, x: 0, y: 0, buttons: 1, alt: false },
    { type: 'carry', phase: 'end', source, x: 500, y: 40, buttons: 0, alt: true },
    { type: 'carry', phase: 'cancel', source, x: 5, y: 5, buttons: 0, alt: false },
  ];
  for (const fields of good) {
    assert.deepEqual(parseStructureFrame(fields, CHANNEL), { ...head, ...fields });
    // And through the whole channel, as the page hears it.
    assert.deepEqual(parseFrameMessage({ ...head, ...fields }, CHANNEL), { ...head, ...fields });
  }
  const base = { type: 'carry', phase: 'out', source, x: -20, y: 120, buttons: 1, alt: false };
  const bad = [
    { ...base, alt: undefined },
    { ...base, alt: 'yes' },
    { ...base, alt: 1 },
    { ...base, phase: 'up' },
    { ...base, phase: undefined },
    { ...base, source: undefined },
    { ...base, source: { kind: 'move', ids: [] } },
    { ...base, source: { kind: 'move', ids: ['<b>'] } },
    { ...base, x: MAX_PX + 1 },
    { ...base, x: '4' },
    { ...base, y: Number.NaN },
    { ...base, buttons: -1 },
    { ...base, buttons: MAX_BUTTONS + 1 },
    { ...base, buttons: 1.5 },
    { ...base, buttons: undefined },
  ];
  for (const [index, fields] of bad.entries()) {
    assert.equal(parseStructureFrame(fields, CHANNEL), undefined, `carry ${index}`);
  }
  // The page never says it.
  assert.equal(parseStructureStudio(base, CHANNEL), undefined);
});

test("a carry's `out` may bring the pressed copy's values; one out of bounds refuses it all", () => {
  const source = { kind: 'move', ids: [row], item: 1 };
  const base = { type: 'carry', phase: 'out', source, x: -20, y: 120, buttons: 1, alt: false };
  const one = { id: row, slot: 'title', value: 'Lena' };
  // The strings of one carry together are at most `MAX_READ_TEXT` long: these are exactly that.
  const reads = [
    one,
    { id: row, slot: 'aria-label', value: 'x'.repeat(MAX_READ_TEXT - 8) },
    { id: row, slot: 'size', value: -2.5 },
    { id: row, slot: 'open', value: false },
    { id: row, slot: 'tone', value: null },
    { id: `${row}/Text`, slot: MAX_CHILD_SLOT, value: 'Lead' },
  ];
  const good = { ...base, reads };
  assert.deepEqual(parseStructureFrame(good, CHANNEL), { ...head, ...good });
  // Failed while each string was bounded alone: one character more, at any depth, refuses it all.
  for (const more of ['x', ['x'], { fields: { note: 'x' } }]) {
    const past = { ...base, reads: [...reads, { id: row, slot: 'more', value: more }] };
    assert.equal(parseStructureFrame(past, CHANNEL), undefined, JSON.stringify(more));
  }
  const many = Array.from({ length: MAX_READS }, () => one);
  assert.equal(parseStructureFrame({ ...base, reads: many }, CHANNEL)?.type, 'carry');
  const bad = [
    { id: '<b>', slot: 'title', value: 'x' },
    { ...one, slot: '9lives' },
    { ...one, slot: 'on click' },
    { ...one, slot: -1 },
    { ...one, slot: 1.5 },
    { ...one, slot: MAX_CHILD_SLOT + 1 },
    { ...one, value: 'x'.repeat(MAX_READ_TEXT + 1) },
    { ...one, value: Number.POSITIVE_INFINITY },
    { ...one, value: Number.NaN },
    { ...one, value: undefined },
    { ...one, value: { text: 'x' } },
    'title',
  ];
  for (const [index, read] of bad.entries()) {
    const fields = { ...base, reads: [one, read] };
    assert.equal(parseStructureFrame(fields, CHANNEL), undefined, `read ${index}`);
  }
  assert.equal(parseStructureFrame({ ...base, reads: [...many, one] }, CHANNEL), undefined);
  assert.equal(parseStructureFrame({ ...base, reads: one }, CHANNEL), undefined);
});

// Failed while a read was only a string, a number, a boolean or null: an element refused it all.
test("a carry's read may be an element, a plain object or an array, within the depth, the count and the length", () => {
  const source = { kind: 'move', ids: [row], item: 1 };
  const base = { type: 'carry', phase: 'out', source, x: -20, y: 120, buttons: 1, alt: false };
  const icon = { element: 'SparkIcon', props: { size: 16, 'aria-hidden': true }, children: [] };
  const label = { element: 'b', props: { className: 'name' }, children: ['Inbox', icon, null] };
  /** `leaf` inside `depth` arrays. */
  const nested = (depth: number, leaf: unknown): unknown =>
    depth === 0 ? leaf : [nested(depth - 1, leaf)];
  const good = [
    icon,
    label,
    { fields: { gap: 4, tags: ['a', null], inner: { fields: {} } } },
    [1, 'two', icon],
    nested(MAX_READ_DEPTH, 'x'.repeat(MAX_READ_TEXT)),
    Array.from({ length: MAX_READ_PARTS - 1 }, () => 1),
  ];
  for (const [index, value] of good.entries()) {
    const fields = { ...base, reads: [{ id: row, slot: 'icon', value }] };
    assert.deepEqual(parseStructureFrame(fields, CHANNEL), { ...head, ...fields }, `good ${index}`);
  }
  const bad = [
    nested(MAX_READ_DEPTH + 1, 'x'),
    Array.from({ length: MAX_READ_PARTS }, () => 1),
    ['x'.repeat(MAX_READ_TEXT + 1)],
    { ...icon, props: { size: Number.NaN } },
    { ...icon, element: 'Spark Icon' },
    { ...icon, element: '<b>' },
    { ...icon, props: { 'on click': 1 } },
    { ...icon, children: 'x' },
    { ...icon, more: 1 },
    { element: 'b', props: {} },
    { fields: { 'a b': 1 } },
    { fields: { pick: undefined } },
    { fields: {}, more: 1 },
    { fields: [] },
  ];
  for (const [index, value] of bad.entries()) {
    const fields = { ...base, reads: [{ id: row, slot: 'icon', value }] };
    assert.equal(parseStructureFrame(fields, CHANNEL), undefined, `bad ${index}`);
  }
});

// What an element with no name drew is read as its tags (a list of them for several).
test("a carry's read may be the tags a nameless element drew, within the depth and the count", () => {
  const source = { kind: 'move', ids: [row], item: 1 };
  const base = { type: 'carry', phase: 'out', source, x: -20, y: 120, buttons: 1, alt: false };
  const path = { element: 'path', props: { d: 'M0 0h16v16' }, children: [] };
  const svg = { element: 'svg', props: { viewBox: '0 0 16 16' }, children: [path] };
  const several = [{ element: 'i', props: { className: 'dot' }, children: [] }, 'and', svg];
  for (const [index, value] of [svg, several].entries()) {
    const fields = { ...base, reads: [{ id: row, slot: 'icon', value }] };
    assert.deepEqual(parseStructureFrame(fields, CHANNEL), { ...head, ...fields }, `good ${index}`);
  }
  // One level of tags too deep, or more parts than a value may have, refuses it all.
  const group = (inner: unknown) => ({ element: 'g', props: {}, children: [inner] });
  // The svg inside groups, so its path stands `MAX_READ_DEPTH` deep.
  let deep: unknown = svg;
  for (let at = 1; at < MAX_READ_DEPTH; at += 1) deep = group(deep);
  const wide = { ...svg, children: Array.from({ length: MAX_READ_PARTS }, () => path) };
  for (const [index, value] of [deep, wide].entries()) {
    const fields = { ...base, reads: [{ id: row, slot: 'icon', value }] };
    assert.equal(parseStructureFrame(fields, CHANNEL), undefined, `bad ${index}`);
  }
});

test('the page says how a carry ended, or that the pointer is back over the frame', () => {
  for (const how of ['dropped', 'taken', 'cancelled', 'back']) {
    const fields = { type: 'carried', how };
    assert.deepEqual(parseStructureStudio(fields, CHANNEL), { ...head, ...fields });
    // And through the whole channel, as the frame hears it.
    assert.deepEqual(parseStudioMessage({ ...head, ...fields }, CHANNEL), { ...head, ...fields });
  }
  const bad = [{ type: 'carried' }, { type: 'carried', how: 'drop' }, { type: 'carried', how: 1 }];
  for (const [index, fields] of bad.entries()) {
    assert.equal(parseStructureStudio(fields, CHANNEL), undefined, `carried ${index}`);
  }
  // The frame never says it.
  assert.equal(parseStructureFrame({ type: 'carried', how: 'dropped' }, CHANNEL), undefined);
});

test('a carry with Alt held goes into a card as a copy, and that card drops it as one', () => {
  const copy = { kind: 'move', ids: [id], copy: true };
  const drag = { type: 'drag', phase: 'start', source: copy, x: 10, y: 20 };
  assert.deepEqual(parseStructureStudio(drag, CHANNEL), { ...head, ...drag });
  const drop = { type: 'drop', source: copy, anchor: row, place: 'after' };
  assert.deepEqual(parseStructureFrame(drop, CHANNEL), { ...head, ...drop });
  // Anything but `true` is a move, as a source without it is.
  for (const value of [false, 'yes', 1]) {
    const source = { kind: 'move', ids: [id], copy: value };
    assert.deepEqual(parseStructureFrame({ ...drop, source }, CHANNEL), {
      ...head,
      ...drop,
      source: { kind: 'move', ids: [id] },
    });
  }
});

test('the page asks a spare frame for the carried elements alone, or for the whole page again', () => {
  const good = [
    { type: 'only', request: 3, ids: [id] },
    { type: 'only', request: 4, ids: [id, row] },
    { type: 'only', request: 0, ids: null },
  ];
  for (const fields of good) {
    assert.deepEqual(parseStructureStudio(fields, CHANNEL), { ...head, ...fields });
    assert.deepEqual(parseStudioMessage({ ...head, ...fields }, CHANNEL), { ...head, ...fields });
  }
  const bad = [
    { type: 'only', request: -1, ids: [id] },
    { type: 'only', request: 1.5, ids: [id] },
    { type: 'only', request: '3', ids: [id] },
    { type: 'only', ids: [id] },
    { type: 'only', request: 3, ids: ['<b>'] },
    { type: 'only', request: 3, ids: [4] },
    { type: 'only', request: 3, ids: [] },
    { type: 'only', request: 3, ids: id },
    { type: 'only', request: 3 },
    // The message before the fix wave named one element.
    { type: 'only', request: 3, id },
  ];
  for (const [index, fields] of bad.entries()) {
    assert.equal(parseStructureStudio(fields, CHANNEL), undefined, `only ${index}`);
  }
  assert.equal(parseStructureFrame(good[0] ?? {}, CHANNEL), undefined);
});

test('a move of one element names its copy, and one going home names its list (FX4)', () => {
  const thing = 'board/Link1:div/Link';
  const carry = { type: 'carry', phase: 'out', x: -20, y: 40, buttons: 1, alt: false };
  const good = [
    { kind: 'move', ids: [row], item: 2, path: [1, 2] },
    { kind: 'move', ids: [row], path: [0] },
    { kind: 'move', ids: [thing], list: row },
  ];
  for (const source of good) {
    const out = { ...carry, source };
    assert.deepEqual(parseStructureFrame(out, CHANNEL), { ...head, ...out });
    const drag = { type: 'drag', phase: 'start', source, x: 10, y: 20 };
    assert.deepEqual(parseStructureStudio(drag, CHANNEL), { ...head, ...drag });
    assert.deepEqual(parseStudioMessage({ ...head, ...drag }, CHANNEL), { ...head, ...drag });
  }
  const bad = [
    // A copy is of one element.
    { kind: 'move', ids: [id, row], item: 1 },
    { kind: 'move', ids: [id, row], path: [0] },
    { kind: 'move', ids: [row], item: -1 },
    { kind: 'move', ids: [row], item: MAX_LIST_PLACE + 1 },
    { kind: 'move', ids: [row], path: [0.5] },
    { kind: 'move', ids: [row], path: Array.from({ length: MAX_LIST_DEPTH + 1 }, () => 0) },
    { kind: 'move', ids: [thing], list: '<b>' },
    { kind: 'move', ids: [thing], list: 4 },
  ];
  for (const [index, source] of bad.entries()) {
    assert.equal(parseStructureFrame({ ...carry, source }, CHANNEL), undefined, `source ${index}`);
  }
});

test('a drop on a place of the list a thing element goes home to names its path there', () => {
  const source = { kind: 'move', ids: ['board/Link1:div/Link'], list: row };
  const drop = { type: 'drop', source, anchor: row, place: 'before', path: [1, 0] };
  assert.deepEqual(parseStructureFrame(drop, CHANNEL), { ...head, ...drop });
  assert.deepEqual(parseFrameMessage({ ...head, ...drop }, CHANNEL), { ...head, ...drop });
  const bad = [
    // A place in a list only for an element going home to it.
    { ...drop, source: { kind: 'move', ids: [id] } },
    { ...drop, source: { kind: 'insert', label: 'Card' } },
    { ...drop, path: [] },
    { ...drop, path: [-1] },
    { ...drop, path: '0' },
    { ...drop, path: Array.from({ length: MAX_LIST_DEPTH + 1 }, () => 0) },
  ];
  for (const [index, fields] of bad.entries()) {
    assert.equal(parseStructureFrame(fields, CHANNEL), undefined, `drop ${index}`);
  }
});

test('the page may ask the spare frame for one copy of one element alone', () => {
  const fields = { type: 'only', request: 5, ids: [row], item: 2 };
  assert.deepEqual(parseStructureStudio(fields, CHANNEL), { ...head, ...fields });
  assert.deepEqual(parseStudioMessage({ ...head, ...fields }, CHANNEL), { ...head, ...fields });
  const bad = [
    // A copy is of one element.
    { ...fields, ids: [id, row] },
    { ...fields, item: -1 },
    { ...fields, item: 1.5 },
    { ...fields, item: MAX_LIST_PLACE + 1 },
    { ...fields, item: '2' },
  ];
  for (const [index, one] of bad.entries()) {
    assert.equal(parseStructureStudio(one, CHANNEL), undefined, `only ${index}`);
  }
  // The whole page again has no copy to name.
  const whole = { type: 'only', request: 5, ids: null };
  assert.deepEqual(parseStructureStudio({ ...whole, item: 2 }, CHANNEL), { ...head, ...whole });
});

test("the spare frame answers the element's box, or none", () => {
  const box = { x: 0, y: 0, width: 320, height: 180.5 };
  const good = [
    { type: 'only-box', request: 3, box, ground: null },
    { type: 'only-box', request: 3, box, ground: { colour: 'rgb(250, 250, 250)', radius: '4px' } },
    {
      type: 'only-box',
      request: 0,
      box: { x: -MAX_PX, y: 40, width: 0, height: MAX_PX },
      ground: null,
    },
    { type: 'only-box', request: 3, box: null, ground: null },
  ];
  for (const fields of good) {
    assert.deepEqual(parseStructureFrame(fields, CHANNEL), { ...head, ...fields });
    assert.deepEqual(parseFrameMessage({ ...head, ...fields }, CHANNEL), { ...head, ...fields });
  }
  const bad = [
    { type: 'only-box', request: 3, ground: null },
    { type: 'only-box', request: -1, box, ground: null },
    { type: 'only-box', box, ground: null },
    { type: 'only-box', request: 3, box: { ...box, width: -1 }, ground: null },
    { type: 'only-box', request: 3, box: { ...box, x: Number.NaN }, ground: null },
    { type: 'only-box', request: 3, box: { ...box, y: MAX_PX + 1 }, ground: null },
    { type: 'only-box', request: 3, box: { x: 0, y: 0, width: 3 }, ground: null },
    { type: 'only-box', request: 3, box: 'big', ground: null },
    { type: 'only-box', request: 3, box },
    { type: 'only-box', request: 3, box, ground: { colour: 'url(x.png)', radius: '0px' } },
  ];
  for (const [index, fields] of bad.entries()) {
    assert.equal(parseStructureFrame(fields, CHANNEL), undefined, `only-box ${index}`);
  }
  assert.equal(parseStructureStudio(good[0] ?? {}, CHANNEL), undefined);
});

test('the page may say the last drop was not taken, with nothing else in the message', () => {
  const fields = { type: 'drop-back' };
  assert.deepEqual(parseStructureStudio(fields, CHANNEL), { ...head, ...fields });
  // And through the whole channel, as the frame hears it.
  assert.deepEqual(parseStudioMessage({ ...head, ...fields }, CHANNEL), { ...head, ...fields });
  // The frame never says it.
  assert.equal(parseStructureFrame(fields, CHANNEL), undefined);
});
