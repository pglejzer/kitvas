import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  frameHash,
  MAX_ITEMS,
  MAX_REACH,
  MAX_SIZE,
  MAX_STYLE,
  MAX_TEXT,
  parseFrameMessage,
  parseStudioMessage,
  readHash,
  SWAP_STEPS,
} from '../../../client/channel/protocol.ts';

const CHANNEL = 'abcdefghijklmnop';
const OTHER = 'ponmlkjihgfedcba';

/** A message on CHANNEL. */
const sent = (fields: Record<string, unknown>) => ({ kitvas: 1, channel: CHANNEL, ...fields });

const item = (fields: Record<string, unknown> = {}) => ({
  id: 'sections/Hero:section/Button.2',
  width: 120.5,
  height: 40,
  text: 'Buy',
  style: 'color:rgb(0, 0, 0);',
  ...fields,
});
const elements = (items: unknown, request: unknown = 3) =>
  sent({ type: 'elements', request, items });

const mark = (fields: Record<string, unknown> = {}) => ({
  id: 'index:Hero',
  label: '~',
  tone: 'changed',
  ...fields,
});
const marks = (list: unknown) => sent({ type: 'marks', marks: list });

const example = (fields: Record<string, unknown> = {}) =>
  sent({ type: 'example', shown: true, height: 240, ...fields });

test('the hash round-trips and carries the channel and the studio port', () => {
  assert.equal(frameHash(CHANNEL, 4567), `#kitvas=${CHANNEL}&studio=4567`);
  assert.deepEqual(readHash(frameHash(CHANNEL, 4567)), { channel: CHANNEL, studioPort: 4567 });
  assert.deepEqual(readHash(frameHash(CHANNEL, 1)), { channel: CHANNEL, studioPort: 1 });
  const longest = `${'a'.repeat(62)}_-`;
  assert.deepEqual(readHash(frameHash(longest, 65535)), { channel: longest, studioPort: 65535 });
});

test('any other hash is no channel', () => {
  const refused = [
    '',
    '#',
    `kitvas=${CHANNEL}&studio=4567`,
    `#kitvas=${'a'.repeat(15)}&studio=4567`,
    `#kitvas=${'a'.repeat(65)}&studio=4567`,
    '#kitvas=abcdefghijklmno+&studio=4567',
    '#kitvas=abcdefghijklmno=&studio=4567',
    `#kitvas=${CHANNEL}&studio=0`,
    `#kitvas=${CHANNEL}&studio=04567`,
    `#kitvas=${CHANNEL}&studio=65536`,
    `#kitvas=${CHANNEL}&studio=99999`,
    `#kitvas=${CHANNEL}&studio=123456`,
    `#kitvas=${CHANNEL}&studio=4567&x=1`,
    `#studio=4567&kitvas=${CHANNEL}`,
    `#kitvas=${CHANNEL}`,
    `#KITVAS=${CHANNEL}&studio=4567`,
  ];
  for (const hash of refused) assert.equal(readHash(hash), undefined, hash);
});

test('the studio takes ready and shown from its channel', () => {
  const ready = parseFrameMessage(sent({ type: 'ready', state: 'filled' }), CHANNEL);
  assert.deepEqual(ready, {
    kitvas: 1,
    channel: CHANNEL,
    type: 'ready',
    state: 'filled',
    choice: {},
  });
  const shown = parseFrameMessage(sent({ type: 'shown', state: 'a' }), CHANNEL);
  assert.deepEqual(shown, { kitvas: 1, channel: CHANNEL, type: 'shown', state: 'a', choice: {} });
  const longState = `a${'b-1'.repeat(20)}xy`;
  assert.equal(longState.length, 63);
  assert.ok(parseFrameMessage(sent({ type: 'shown', state: longState }), CHANNEL));
});

test('a ready or a shown may tell the colour the page paints its canvas with', () => {
  for (const ground of ['rgb(15, 16, 19)', 'rgba(255, 255, 255, 0.5)', 'oklch(0.2 0.01 260)']) {
    assert.deepEqual(parseFrameMessage(sent({ type: 'shown', state: 'a', ground }), CHANNEL), {
      kitvas: 1,
      channel: CHANNEL,
      type: 'shown',
      state: 'a',
      choice: {},
      ground,
    });
  }
  const swapped = sent({ type: 'ready', state: 'filled', live: 2, ground: 'rgb(0, 0, 0)' });
  assert.equal(parseFrameMessage(swapped, CHANNEL)?.type, 'ready');
  // Anything that is no computed colour refuses the message.
  for (const ground of ['red; top: 0', 'url(x)', 'rgb(0,0,0) !important', 7, '']) {
    assert.equal(
      parseFrameMessage(sent({ type: 'ready', state: 'a', ground }), CHANNEL),
      undefined,
    );
  }
});

test('the studio takes a ready that answers a swap, with the build it names', () => {
  const ready = parseFrameMessage(sent({ type: 'ready', state: 'filled', live: 4 }), CHANNEL);
  assert.deepEqual(ready, {
    kitvas: 1,
    channel: CHANNEL,
    type: 'ready',
    state: 'filled',
    choice: {},
    live: 4,
  });
  assert.ok(parseFrameMessage(sent({ type: 'ready', state: 'filled', live: 0 }), CHANNEL));
  assert.ok(parseFrameMessage(sent({ type: 'ready', state: 'filled', live: 1e9 }), CHANNEL));
  // `shown` names no build: the field goes like any other it does not know.
  const shown = parseFrameMessage(sent({ type: 'shown', state: 'a', live: 4 }), CHANNEL);
  assert.deepEqual(shown, { kitvas: 1, channel: CHANNEL, type: 'shown', state: 'a', choice: {} });
});

test('ready and shown carry the choice, and refuse an id or a value outside the patterns', () => {
  const choice = { columns: '2', 'card-style': 'filled' };
  for (const type of ['ready', 'shown'] as const) {
    assert.deepEqual(parseFrameMessage(sent({ type, state: 'a', choice }), CHANNEL), {
      kitvas: 1,
      channel: CHANNEL,
      type,
      state: 'a',
      choice,
    });
    const refused: unknown[] = [
      { Columns: '2' },
      { '': '2' },
      { columns: 'Two' },
      { columns: '' },
      { columns: 2 },
      { columns: '2'.repeat(32) },
      Object.fromEntries(Array.from({ length: 9 }, (_, index) => [`o${index}`, 'a'])),
      'columns=2',
      ['a'],
      null,
    ];
    for (const bad of refused) {
      assert.equal(parseFrameMessage(sent({ type, state: 'a', choice: bad }), CHANNEL), undefined);
    }
  }
});

test('the frame takes an options message with a good choice and refuses the rest', () => {
  assert.deepEqual(
    parseStudioMessage(sent({ type: 'options', choice: { columns: '2' } }), CHANNEL),
    {
      kitvas: 1,
      channel: CHANNEL,
      type: 'options',
      choice: { columns: '2' },
    },
  );
  assert.deepEqual(parseStudioMessage(sent({ type: 'options', choice: {} }), CHANNEL), {
    kitvas: 1,
    channel: CHANNEL,
    type: 'options',
    choice: {},
  });
  for (const choice of [undefined, { Columns: '2' }, { columns: 'x y' }, { columns: 2 }, 'x', []]) {
    assert.equal(parseStudioMessage(sent({ type: 'options', choice }), CHANNEL), undefined);
  }
});

test('the studio takes every step of a swap from its channel, and only its known fields', () => {
  assert.deepEqual([...SWAP_STEPS], ['held', 'free', 'failed']);
  for (const step of SWAP_STEPS) {
    const parsed = parseFrameMessage(sent({ type: 'swap', live: 7, step, state: 'a' }), CHANNEL);
    assert.deepEqual(parsed, { kitvas: 1, channel: CHANNEL, type: 'swap', live: 7, step });
  }
});

test('the studio refuses an answer to a swap it cannot trust', () => {
  const ready = (live: unknown) => sent({ type: 'ready', state: 'filled', live });
  const swap = (fields: Record<string, unknown>) => sent({ type: 'swap', ...fields });
  const refused: [string, unknown][] = [
    ['ready with a build as text', ready('4')],
    ['ready with a negative build', ready(-1)],
    ['ready with a fractional build', ready(1.5)],
    ['ready with a build too large', ready(1e9 + 1)],
    ['ready with a build that is null', ready(null)],
    ['a swap with no step', swap({ live: 1 })],
    ['a swap with a step it does not know', swap({ live: 1, step: 'ready' })],
    ['a swap with a step that is no text', swap({ live: 1, step: 1 })],
    ['a swap with no build', swap({ step: 'failed' })],
    ['a swap with a build as text', swap({ live: '1', step: 'failed' })],
    ['a swap with a fractional build', swap({ live: 0.5, step: 'held' })],
    ['a swap on another channel', { ...swap({ live: 1, step: 'free' }), channel: OTHER }],
  ];
  for (const [name, data] of refused) {
    assert.equal(parseFrameMessage(data, CHANNEL), undefined, name);
  }
});

test('the studio takes elements from its channel, up to the limits', () => {
  const parsed = parseFrameMessage(elements([item()]), CHANNEL);
  assert.deepEqual(parsed, {
    kitvas: 1,
    channel: CHANNEL,
    type: 'elements',
    request: 3,
    items: [item()],
  });
  assert.ok(parseFrameMessage(elements([], 0), CHANNEL));
  assert.ok(parseFrameMessage(elements([], 1e9), CHANNEL));
  const full = Array.from({ length: MAX_ITEMS }, () => item());
  assert.equal(parseFrameMessage(elements(full), CHANNEL)?.type, 'elements');
  const edges = item({
    width: 0,
    height: 1e6,
    text: 'x'.repeat(MAX_TEXT),
    style: 's'.repeat(MAX_STYLE),
  });
  assert.ok(parseFrameMessage(elements([edges]), CHANNEL));
});

test('the studio takes example from its channel, shown or not, up to the size limit', () => {
  const base = { kitvas: 1, channel: CHANNEL, type: 'example' };
  assert.deepEqual(parseFrameMessage(example(), CHANNEL), { ...base, shown: true, height: 240 });
  const none = parseFrameMessage(example({ shown: false, height: 0 }), CHANNEL);
  assert.deepEqual(none, { ...base, shown: false, height: 0 });
  assert.equal(MAX_SIZE, 1e6);
  assert.ok(parseFrameMessage(example({ height: MAX_SIZE }), CHANNEL));
  assert.ok(parseFrameMessage(example({ height: 120.5 }), CHANNEL));
  const trimmed = parseFrameMessage(example({ html: '<b>x</b>', key: 'Button.1' }), CHANNEL);
  assert.deepEqual(trimmed, { ...base, shown: true, height: 240 });
});

test('the studio refuses an example it cannot trust', () => {
  const refused: [string, unknown][] = [
    ['another channel', { ...example(), channel: OTHER }],
    ['kitvas 2', { ...example(), kitvas: 2 }],
    ['shown as text', example({ shown: 'true' })],
    ['shown as a number', example({ shown: 1 })],
    ['no shown', example({ shown: undefined })],
    ['no height', example({ height: undefined })],
    ['a negative height', example({ height: -1 })],
    ['a height too large', example({ height: MAX_SIZE + 1 })],
    ['a height that is not a number', example({ height: Number.NaN })],
    ['an endless height', example({ height: Number.POSITIVE_INFINITY })],
    ['a height as text', example({ height: '240' })],
  ];
  for (const [name, data] of refused) {
    assert.equal(parseFrameMessage(data, CHANNEL), undefined, name);
  }
  assert.equal(parseStudioMessage(example(), CHANNEL), undefined, 'a frame refuses example');
});

const box = (fields: Record<string, unknown> = {}) =>
  sent({
    type: 'box',
    width: 320,
    height: 48,
    reach: { top: 2, right: 6, bottom: 10, left: 6 },
    thing: 'shown',
    held: { width: 300, height: 40 },
    ground: null,
    ...fields,
  });
const reach = (fields: Record<string, unknown>) =>
  box({ reach: { top: 0, right: 0, bottom: 0, left: 0, ...fields } });

test('the studio takes a box from a thing frame, a box of no width too', () => {
  const extra = box({ extra: '<b>', held: { width: 300, height: 40, x: 1 } });
  assert.deepEqual(parseFrameMessage(extra, CHANNEL), {
    kitvas: 1,
    channel: CHANNEL,
    type: 'box',
    width: 320,
    height: 48,
    reach: { top: 2, right: 6, bottom: 10, left: 6 },
    thing: 'shown',
    held: { width: 300, height: 40 },
    ground: null,
  });
  const deep = parseFrameMessage(reach({ top: MAX_REACH }), CHANNEL);
  assert.equal(deep?.type === 'box' && deep.reach.top, MAX_REACH);
  assert.ok(parseFrameMessage(box({ width: 0, height: 0 }), CHANNEL));
  assert.ok(parseFrameMessage(box({ width: MAX_SIZE, height: 120.5 }), CHANNEL));
  // A root an absolute child gives no height, with that child's box (plan 31).
  assert.ok(parseFrameMessage(box({ height: 0, held: { width: 181, height: 18 } }), CHANNEL));
  for (const thing of ['missing', 'threw']) {
    const none = box({ width: 0, height: 0, thing, held: { width: 0, height: 0 } });
    const told = parseFrameMessage(none, CHANNEL);
    assert.equal(told?.type === 'box' && told.thing, thing);
  }
});

test('a box carries the ground the element stood on, as the page computes colours and corners', () => {
  for (const ground of [
    { colour: 'rgb(250, 250, 250)', radius: '4px' },
    { colour: 'rgba(15, 16, 19, 0.5)', radius: '50%' },
    { colour: 'oklch(0.97 0.01 260)', radius: '8px 8px 0px 0px' },
    { colour: 'color(srgb 1 0.5 0 / 0.8)', radius: '3.40282e+38px' },
    { colour: 'white', radius: '10px / 20px' },
  ]) {
    const told = parseFrameMessage(box({ ground }), CHANNEL);
    assert.deepEqual(told?.type === 'box' && told.ground, ground);
  }
});

test('a box message with a size out of range is dropped', () => {
  const refused: [string, unknown][] = [
    ['another channel', { ...box(), channel: OTHER }],
    ['a negative width', box({ width: -1 })],
    ['a width too large', box({ width: MAX_SIZE + 1 })],
    ['a height that is not a number', box({ height: Number.NaN })],
    ['an endless height', box({ height: Number.POSITIVE_INFINITY })],
    ['a size as text', box({ width: '320' })],
    ['no reach', box({ reach: undefined })],
    ['a reach that is no object', box({ reach: [0, 0, 0, 0] })],
    ['a reach past the room', reach({ left: MAX_REACH + 1 })],
    ['a negative reach', reach({ bottom: -1 })],
    ['a fractional reach', reach({ right: 1.5 })],
    ['a reach without a side', box({ reach: { top: 0, right: 0, bottom: 0 } })],
    ['no word on what the page shows', box({ thing: undefined })],
    ['another word on what the page shows', box({ thing: 'gone' })],
    ['no held box', box({ held: undefined })],
    ['a held box without a height', box({ held: { width: 10 } })],
    ['a negative held width', box({ held: { width: -1, height: 10 } })],
    ['a held size as text', box({ held: { width: '10', height: 10 } })],
    ['no word on the ground', box({ ground: undefined })],
    ['a ground with no corners', box({ ground: { colour: 'white' } })],
    ['a ground that is a picture', box({ ground: { colour: 'url(x.png)', radius: '0px' } })],
    ['a ground that runs on', box({ ground: { colour: 'red;color:blue', radius: '0px' } })],
    ['corners that run on', box({ ground: { colour: 'red', radius: '4px;top:0' } })],
    ['a ground too long', box({ ground: { colour: `rgb(${'1'.repeat(200)})`, radius: '0px' } })],
  ];
  for (const [name, data] of refused) {
    assert.equal(parseFrameMessage(data, CHANNEL), undefined, name);
  }
  assert.equal(parseStudioMessage(box(), CHANNEL), undefined, 'a frame refuses box');
});

test('what the studio takes keeps only the known fields', () => {
  const data = sent({ type: 'elements', request: 1, items: [item({ html: '<b>' })], extra: true });
  const parsed = parseFrameMessage(data, CHANNEL);
  assert.deepEqual(parsed, {
    kitvas: 1,
    channel: CHANNEL,
    type: 'elements',
    request: 1,
    items: [item()],
  });
});

test('the studio refuses anything else a frame sends', () => {
  const refused: [string, unknown][] = [
    ['null', null],
    ['a string', 'ready'],
    ['a number', 1],
    ['an array', [sent({ type: 'ready', state: 'filled' })]],
    ['another channel', { kitvas: 1, channel: OTHER, type: 'ready', state: 'filled' }],
    ['no channel', { kitvas: 1, type: 'ready', state: 'filled' }],
    ['kitvas 2', { kitvas: 2, channel: CHANNEL, type: 'ready', state: 'filled' }],
    ['kitvas as text', { kitvas: '1', channel: CHANNEL, type: 'ready', state: 'filled' }],
    ['no type', sent({ state: 'filled' })],
    ['an unknown type', sent({ type: 'hello', state: 'filled' })],
    ['a studio message', sent({ type: 'measure', request: 1 })],
    ['a state with capitals', sent({ type: 'ready', state: 'Filled' })],
    ['a state that starts with a digit', sent({ type: 'ready', state: '1st' })],
    ['a state of 64 characters', sent({ type: 'shown', state: 'a'.repeat(64) })],
    ['a state that is no text', sent({ type: 'shown', state: 7 })],
    ['no state', sent({ type: 'ready' })],
    ['items that are no list', elements({ 0: item() })],
    ['too many items', elements(Array.from({ length: MAX_ITEMS + 1 }, () => item()))],
    ['a negative request', elements([], -1)],
    ['a fractional request', elements([], 1.5)],
    ['a request too large', elements([], 1e9 + 1)],
    ['a request as text', elements([], '1')],
    ['an item that is null', elements([null])],
    ['an item that is a list', elements([[item()]])],
    ['an empty id', elements([item({ id: '' })])],
    ['an id with a space', elements([item({ id: 'index:Hero main' })])],
    ['an id with a quote', elements([item({ id: 'index:"Hero' })])],
    ['an id of 201 characters', elements([item({ id: 'a'.repeat(201) })])],
    ['a negative width', elements([item({ width: -1 })])],
    ['a width that is not a number', elements([item({ width: Number.NaN })])],
    ['an endless height', elements([item({ height: Number.POSITIVE_INFINITY })])],
    ['a height too large', elements([item({ height: 1e6 + 1 })])],
    ['a size as text', elements([item({ width: '10' })])],
    ['text too long', elements([item({ text: 'x'.repeat(MAX_TEXT + 1) })])],
    ['style too long', elements([item({ style: 's'.repeat(MAX_STYLE + 1) })])],
    ['no text', elements([item({ text: undefined })])],
    ['one bad item among good ones', elements([item(), item({ id: '' }), item()])],
  ];
  for (const [name, data] of refused) {
    assert.equal(parseFrameMessage(data, CHANNEL), undefined, name);
  }
});

test('a frame takes measure and state from its channel', () => {
  const measure = parseStudioMessage(sent({ type: 'measure', request: 9 }), CHANNEL);
  assert.deepEqual(measure, { kitvas: 1, channel: CHANNEL, type: 'measure', request: 9 });
  const state = parseStudioMessage(sent({ type: 'state', state: 'empty' }), CHANNEL);
  assert.deepEqual(state, { kitvas: 1, channel: CHANNEL, type: 'state', state: 'empty' });
});

test('a frame takes swap from its channel: a whole build number and nothing else', () => {
  const swap = parseStudioMessage(sent({ type: 'swap', live: 3, step: 'failed' }), CHANNEL);
  assert.deepEqual(swap, { kitvas: 1, channel: CHANNEL, type: 'swap', live: 3 });
  assert.ok(parseStudioMessage(sent({ type: 'swap', live: 0 }), CHANNEL));
  const refused: [string, unknown][] = [
    ['no build', sent({ type: 'swap' })],
    ['a negative build', sent({ type: 'swap', live: -1 })],
    ['a fractional build', sent({ type: 'swap', live: 1.5 })],
    ['a build as text', sent({ type: 'swap', live: '3' })],
    ['a build too large', sent({ type: 'swap', live: 1e9 + 1 })],
    ['another channel', { kitvas: 1, channel: OTHER, type: 'swap', live: 3 }],
  ];
  for (const [name, data] of refused) {
    assert.equal(parseStudioMessage(data, CHANNEL), undefined, name);
  }
});

test('a frame takes leave from its channel with a whole build number', () => {
  const leave = { kitvas: 1, channel: CHANNEL, type: 'leave', live: 3 };
  assert.deepEqual(parseStudioMessage(sent({ type: 'leave', live: 3 }), CHANNEL), leave);
  for (const live of [undefined, -1, 1.5, '3', 1e9 + 1]) {
    assert.equal(parseStudioMessage(sent({ type: 'leave', live }), CHANNEL), undefined);
  }
});

test("a swap names the build's draft script; a name that is not one is left out", () => {
  const script = '0123456789abcdef';
  assert.deepEqual(parseStudioMessage(sent({ type: 'swap', live: 3, script }), CHANNEL), {
    kitvas: 1,
    channel: CHANNEL,
    type: 'swap',
    live: 3,
    script,
  });
  for (const other of ['0123456789ABCDEF', 'abc', `${script}0`, 12]) {
    assert.deepEqual(parseStudioMessage(sent({ type: 'swap', live: 3, script: other }), CHANNEL), {
      kitvas: 1,
      channel: CHANNEL,
      type: 'swap',
      live: 3,
    });
  }
});

test('a frame takes marks of every tone, and only their known fields', () => {
  const list = [
    mark(),
    mark({ label: '12' }),
    mark({ tone: 'added', label: '+', id: 'sections/Hero:section/p' }),
    mark({ label: '12345678' }),
  ];
  const parsed = parseStudioMessage(marks(list), CHANNEL);
  assert.deepEqual(parsed, { kitvas: 1, channel: CHANNEL, type: 'marks', marks: list });
  assert.ok(parseStudioMessage(marks([]), CHANNEL));
  assert.ok(parseStudioMessage(marks(Array.from({ length: MAX_ITEMS }, () => mark())), CHANNEL));
  const trimmed = parseStudioMessage(marks([mark({ note: 'x' })]), CHANNEL);
  assert.deepEqual(trimmed, { kitvas: 1, channel: CHANNEL, type: 'marks', marks: [mark()] });
});

test('a frame refuses anything else the studio sends', () => {
  const refused: [string, unknown][] = [
    ['null', null],
    ['undefined', undefined],
    ['an array', [sent({ type: 'measure', request: 1 })]],
    ['another channel', { kitvas: 1, channel: OTHER, type: 'measure', request: 1 }],
    ['kitvas 2', { kitvas: 2, channel: CHANNEL, type: 'measure', request: 1 }],
    ['a frame message', sent({ type: 'ready', state: 'filled' })],
    ['elements', elements([item()])],
    ['an unknown type', sent({ type: 'reload' })],
    ['a negative request', sent({ type: 'measure', request: -1 })],
    ['a fractional request', sent({ type: 'measure', request: 0.5 })],
    ['no request', sent({ type: 'measure' })],
    ['a bad state', sent({ type: 'state', state: 'Empty' })],
    ['a state of 64 characters', sent({ type: 'state', state: 'a'.repeat(64) })],
    ['no state', sent({ type: 'state' })],
    ['marks that are no list', marks(mark())],
    ['too many marks', marks(Array.from({ length: MAX_ITEMS + 1 }, () => mark()))],
    ['a mark that is null', marks([null])],
    ['a bad tone', marks([mark({ tone: 'error' })])],
    ['no tone', marks([mark({ tone: undefined })])],
    ['a label too long', marks([mark({ label: '123456789' })])],
    ['a label that is no text', marks([mark({ label: 1 })])],
    ['a bad id', marks([mark({ id: 'index:Hero main' })])],
    ['an empty id', marks([mark({ id: '' })])],
    ['one bad mark among good ones', marks([mark(), mark({ tone: 'info' })])],
  ];
  for (const [name, data] of refused) {
    assert.equal(parseStudioMessage(data, CHANNEL), undefined, name);
  }
});

test('a frame takes links: distinct element ids, at most 200', () => {
  const ids = ['index:button', 'index:a'];
  const parsed = parseStudioMessage(sent({ type: 'links', ids }), CHANNEL);
  assert.deepEqual(parsed, { kitvas: 1, channel: CHANNEL, type: 'links', ids });
  assert.ok(parseStudioMessage(sent({ type: 'links', ids: [] }), CHANNEL));
  const many = Array.from({ length: 200 }, (_, index) => `index:a${index}`);
  assert.ok(parseStudioMessage(sent({ type: 'links', ids: many }), CHANNEL));
  const refused: [string, unknown][] = [
    ['201 ids', sent({ type: 'links', ids: [...many, 'index:more'] })],
    ['a bad id', sent({ type: 'links', ids: ['index:Hero main'] })],
    ['a duplicate', sent({ type: 'links', ids: ['index:a', 'index:a'] })],
    ['ids that are no list', sent({ type: 'links', ids: 'index:a' })],
    ['no ids', sent({ type: 'links' })],
  ];
  for (const [name, data] of refused) {
    assert.equal(parseStudioMessage(data, CHANNEL), undefined, name);
  }
});

test('the studio takes press from a frame, and refuses one without an id', () => {
  const parsed = parseFrameMessage(sent({ type: 'press', id: 'index:button' }), CHANNEL);
  assert.deepEqual(parsed, { kitvas: 1, channel: CHANNEL, type: 'press', id: 'index:button' });
  for (const data of [sent({ type: 'press' }), sent({ type: 'press', id: 'a b' })]) {
    assert.equal(parseFrameMessage(data, CHANNEL), undefined);
  }
});

test('a press on a link says its address, only one of this site and not too long', () => {
  const parsed = parseFrameMessage(sent({ type: 'press', href: '/orders/7?tab=1' }), CHANNEL);
  const wanted = { kitvas: 1, channel: CHANNEL, type: 'press', href: '/orders/7?tab=1' };
  assert.deepEqual(parsed, wanted);
  const refused = ['//elsewhere.example', 'https://elsewhere.example/', `/${'a'.repeat(2000)}`, 7];
  for (const href of refused) {
    assert.equal(parseFrameMessage(sent({ type: 'press', href }), CHANNEL), undefined);
  }
});
