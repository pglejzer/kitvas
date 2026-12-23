import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addsToSelection,
  EDIT_KEYS,
  type EditFrameMessage,
  parseEditFrame,
} from '../../../../client/channel/edit-protocol.ts';
import { createEdit, type Edit } from '../../../../client/frame/edit/edit.ts';
import { type KeyLike, keyOf } from '../../../../client/frame/edit/keys.ts';
import {
  idOf,
  leavesPointer,
  pickOf,
  type TargetLike,
} from '../../../../client/frame/edit/pick.ts';
import { LENS_HOST } from '../../../../client/frame/lens/pins.ts';
import { NUMBERS_HOST } from '../../../../client/frame/people/numbers.ts';
import { Marked, type Part, type Step, standing, withPage } from '../fake-page.ts';

const press = (key: string, held: Partial<KeyLike> = {}): KeyLike => ({
  key,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...held,
});

/** An element inside the marked element `id`; `null` for one outside any. */
const inside = (id: string | null): TargetLike => ({
  closest: (selector) => {
    assert.equal(selector, '[data-ks]');
    return id === null ? null : { getAttribute: (name) => (name === 'data-ks' ? id : null) };
  },
});

test('Escape clears, the up arrow goes to the parent and the down arrow to the child', () => {
  assert.equal(keyOf(press('Escape')), 'clear');
  assert.equal(keyOf(press('ArrowUp')), 'parent');
  assert.equal(keyOf(press('ArrowDown')), 'child');
});

test('Ctrl+Z and Cmd+Z undo', () => {
  assert.equal(keyOf(press('z', { ctrlKey: true })), 'undo');
  assert.equal(keyOf(press('z', { metaKey: true })), 'undo');
});

test('Ctrl+Shift+Z, Cmd+Shift+Z and Ctrl+Y redo', () => {
  // With Shift held the key comes as a capital letter.
  assert.equal(keyOf(press('Z', { ctrlKey: true, shiftKey: true })), 'redo');
  assert.equal(keyOf(press('Z', { metaKey: true, shiftKey: true })), 'redo');
  assert.equal(keyOf(press('y', { ctrlKey: true })), 'redo');
  assert.equal(keyOf(press('Y', { ctrlKey: true })), 'redo');
});

test('Cmd+Y is not redo', () => {
  assert.equal(keyOf(press('y', { metaKey: true })), undefined);
});

test('every other key stays with the page', () => {
  assert.equal(keyOf(press('z')), undefined);
  assert.equal(keyOf(press('y')), undefined);
  assert.equal(keyOf(press('a')), undefined);
  assert.equal(keyOf(press('s', { ctrlKey: true })), undefined);
  assert.equal(keyOf(press('Enter')), undefined);
  // The plain side arrows flip a variant since plan 19; with Shift they are the page's.
  assert.equal(keyOf(press('ArrowLeft', { shiftKey: true })), undefined);
  assert.equal(keyOf(press('Home')), undefined);
  assert.equal(keyOf(press('Tab')), undefined);
  assert.equal(keyOf(press(' ')), undefined);
});

test('a modifier that means something else keeps the key with the page', () => {
  assert.equal(keyOf(press('ArrowUp', { shiftKey: true })), undefined);
  assert.equal(keyOf(press('ArrowDown', { ctrlKey: true })), undefined);
  assert.equal(keyOf(press('ArrowUp', { metaKey: true })), undefined);
  assert.equal(keyOf(press('Escape', { shiftKey: true })), undefined);
  assert.equal(keyOf(press('z', { ctrlKey: true, altKey: true })), undefined);
  assert.equal(keyOf(press('Escape', { altKey: true })), undefined);
});

test('every key the mapping gives is one the protocol carries', () => {
  const presses = [
    press('Escape'),
    press('ArrowUp'),
    press('ArrowDown'),
    press('z', { ctrlKey: true }),
    press('y', { ctrlKey: true }),
  ];
  const keys = presses.map(keyOf);
  // Plan 14, task C4 maps the structure keys too and checks the whole list in keys.test.ts.
  for (const key of keys) assert.ok(key !== undefined && EDIT_KEYS.includes(key), String(key));
  for (const key of keys) assert.ok(parseEditFrame({ type: 'key', key }, 'probe'));
});

test('a click picks the nearest marked element around its target', () => {
  assert.deepEqual(pickOf(inside('sections/Hero:section/h1'), false, false), {
    id: 'sections/Hero:section/h1',
    add: false,
    double: false,
  });
});

test('a click outside any marked element picks nothing', () => {
  assert.deepEqual(pickOf(inside(null), false, false), { id: null, add: false, double: false });
  // A target that is no element at all, such as the document.
  assert.deepEqual(pickOf(null, false, false), { id: null, add: false, double: false });
});

test('Shift, Ctrl and Cmd each add to the selection; a plain or Alt click does not', () => {
  const held = (keys: Partial<KeyLike>) => addsToSelection({ ...press('x'), ...keys });
  assert.equal(held({ shiftKey: true }), true);
  assert.equal(held({ ctrlKey: true }), true);
  assert.equal(held({ metaKey: true }), true);
  assert.equal(held({}), false);
  assert.equal(held({ altKey: true }), false);
  // A Ctrl click picks the element with `add`, as a Shift click does.
  assert.deepEqual(pickOf(inside('A:main'), held({ ctrlKey: true }), false), {
    id: 'A:main',
    add: true,
    double: false,
  });
});

test('Shift adds to the selection and a double click is marked as one', () => {
  assert.deepEqual(pickOf(inside('A:main'), true, false), {
    id: 'A:main',
    add: true,
    double: false,
  });
  assert.deepEqual(pickOf(inside('A:main'), false, true), {
    id: 'A:main',
    add: false,
    double: true,
  });
  assert.deepEqual(pickOf(inside(null), true, true), { id: null, add: true, double: true });
});

test('an id the studio would refuse picks nothing', () => {
  assert.equal(idOf(inside('bad id"')), null);
  assert.equal(idOf(inside('')), null);
  assert.equal(idOf(inside('x'.repeat(201))), null);
  assert.equal(idOf(inside('A:ul/$/li')), 'A:ul/$/li');
});

test('the pick leaves a press on a lens pin or a comment number alone: the host is no element', () => {
  // Outside an overlay's closed shadow root, a press in it targets the overlay's host.
  for (const name of [LENS_HOST, NUMBERS_HOST]) {
    const host = { localName: name, closest: () => null };
    assert.ok(leavesPointer(host), 'no pick, no deselect, no inline edit');
    // Without that guard the press would pick nothing, which the studio takes as a deselect.
    assert.deepEqual(pickOf(host, false, false), { id: null, add: false, double: false });
  }
  for (const target of [inside('A:main'), inside(null), null, { localName: 'kitvas-edit' }]) {
    assert.equal(leavesPointer(target), false);
  }
  assert.equal(leavesPointer('kitvas-lens-pins'), false, 'a name is no element');
});

test('every pick is a message the studio accepts', () => {
  for (const target of [inside('A:main'), inside(null), inside('bad id"'), null]) {
    const message = { type: 'pick', ...pickOf(target, true, true) };
    assert.ok(parseEditFrame(message, 'probe'));
  }
});

// The outlines, drawn over a stand-in page (`../fake-page.ts`).

const HEAD = { kitvas: 1 as const, channel: 'probe' };

/** A copy of the list row `x:Row`: 100 by 20 at the page's left edge. */
const row = (top: number, log: Step[]): Marked =>
  new Marked('x:Row', { left: 0, top, width: 100, height: 20 }, log);

/** Edit mode, turned on over the page that stands; `posted` takes what goes to the studio. */
function editing(posted: EditFrameMessage[] = []): Edit {
  const edit = createEdit({
    channel: HEAD.channel,
    post: (message) => posted.push(message),
    preview: { apply: () => undefined, clear: () => undefined },
  });
  edit.handle({ ...HEAD, type: 'edit', on: true });
  return edit;
}

/** The overlay's nodes of one class that show. */
const showing = (parts: readonly Part[], name: string): Part[] =>
  parts.filter((part) => part.classes.has(name) && !part.classes.has('off'));

/** Where an outline or a name was put. */
const placed = ({ style }: Part): (string | undefined)[] =>
  ['left', 'top', 'width', 'height'].map((side) => style[side]);

test('a draw reads the box of each target once, all of them before its first write', () => {
  const log: Step[] = [];
  const title = new Marked('x:Title', { left: 10, top: 20, width: 100, height: 30 }, log);
  const rows = [row(60, log), row(80, log)];
  withPage(log, [title, ...rows], (page) => {
    const edit = editing();
    edit.handle({ ...HEAD, type: 'hover', id: 'x:Title' });
    log.length = 0;
    title.reads = 0;
    // This draw makes two more outlines and draws the name of the pointed element again.
    edit.handle({ ...HEAD, type: 'select', ids: ['x:Row'] });
    assert.deepEqual(
      [title, ...rows].map((element) => element.reads),
      [1, 1, 1],
    );
    assert.ok(log.lastIndexOf('box') < log.indexOf('write'), 'every box before the first write');
    // What is drawn is what was: an outline on each box, the hover one under the selected ones.
    const outlines = showing(page.parts, 'box');
    assert.deepEqual(
      outlines.map((part) => part.dataset.kind),
      ['hover', 'select', 'select'],
    );
    assert.deepEqual(outlines.map(placed), [
      ['10px', '20px', '100px', '30px'],
      ['0px', '60px', '100px', '20px'],
      ['0px', '80px', '100px', '20px'],
    ]);
    // Two selected elements get no name; the pointed one keeps its own, above its box.
    const names = showing(page.parts, 'label');
    assert.deepEqual(
      names.map((part) => [part.text, part.dataset.kind, part.style.left, part.style.top]),
      [['Title', 'hover', '10px', '4px']],
    );
  });
});

test('a selected element the pointer is on is listed once, as selected', () => {
  const log: Step[] = [];
  const rows = Array.from({ length: 300 }, (_, index) => row(index * 20, log));
  withPage(log, rows, (page) => {
    const edit = editing();
    edit.handle({ ...HEAD, type: 'select', ids: ['x:Row'] });
    // The pointer rests on the Layers row of the selected id: the studio points at every copy.
    edit.handle({ ...HEAD, type: 'hover', id: 'x:Row' });
    const outlines = showing(page.parts, 'box');
    assert.equal(outlines.length, 300, 'no copy twice, none cut');
    assert.ok(outlines.every((part) => part.dataset.kind === 'select'));
    assert.equal(showing(page.parts, 'label').length, 0, 'no copy is named as hovered');
  });
});

test('a held page draws no outline and shows the progress pointer; its end draws the selection', () => {
  const log: Step[] = [];
  withPage(log, [row(40, log)], (page) => {
    const edit = editing();
    const cursors = (): boolean => page.parts.some((part) => part.text.includes('progress'));
    edit.handle({ ...HEAD, type: 'select', ids: ['x:Row'] });
    edit.handle({ ...HEAD, type: 'held', on: true });
    assert.equal(showing(page.parts, 'box').length, 0);
    assert.equal(showing(page.parts, 'label').length, 0);
    assert.ok(cursors());
    // A selection told meanwhile is kept, not drawn; no new pick is needed after the hold.
    edit.handle({ ...HEAD, type: 'select', ids: ['x:Row'] });
    assert.equal(showing(page.parts, 'box').length, 0);
    edit.handle({ ...HEAD, type: 'held', on: false });
    assert.deepEqual(
      showing(page.parts, 'box').map((part) => part.dataset.kind),
      ['select'],
    );
    assert.ok(!cursors());
  });
});

test('a held page takes a press and an editor key and tells nothing; the arrows scroll it', () => {
  const heard = new Map<string, (event: unknown) => void>();
  const window = {
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      heard.set(type, listener);
    },
    removeEventListener: () => undefined,
  };
  /** Sends an event to the page; whether the page's own answer to it was prevented. */
  const fire = (type: string, fields: Record<string, unknown>): boolean => {
    let prevented = false;
    const preventDefault = (): void => {
      prevented = true;
    };
    heard.get(type)?.({ type, target: null, preventDefault, stopPropagation: () => 0, ...fields });
    return prevented;
  };
  withPage([], [], () => {
    standing({ window, Element: Marked }, () => {
      const posted: EditFrameMessage[] = [];
      const edit = editing(posted);
      edit.handle({ ...HEAD, type: 'held', on: true });
      assert.equal(fire('click', { detail: 1 }), true, 'a link of the page does nothing');
      assert.equal(fire('dblclick', { detail: 2 }), true);
      assert.equal(fire('keydown', press('Delete')), true);
      assert.equal(fire('keydown', press('z', { ctrlKey: true })), true);
      assert.equal(fire('keydown', press('ArrowDown')), false, 'the page scrolls');
      assert.equal(posted.length, 0);
      edit.handle({ ...HEAD, type: 'held', on: false });
      fire('click', { detail: 1 });
      fire('keydown', press('Delete'));
      assert.deepEqual(
        posted.map((message) => message.type),
        ['pick', 'key'],
      );
    });
  });
});

test('a copy of the pointed id that is not selected keeps its hover outline and its name', () => {
  const log: Step[] = [];
  const rows = [row(40, log), row(60, log), row(80, log)];
  withPage(log, rows, (page) => {
    const edit = editing();
    edit.handle({ ...HEAD, type: 'select', ids: ['x:Row'], copies: [{ id: 'x:Row', item: 1 }] });
    edit.handle({ ...HEAD, type: 'hover', id: 'x:Row' });
    assert.deepEqual(
      showing(page.parts, 'box').map((part) => [part.dataset.kind, part.style.top]),
      [
        ['hover', '40px'],
        ['hover', '80px'],
        ['select', '60px'],
      ],
    );
    assert.deepEqual(
      showing(page.parts, 'label').map((part) => part.text),
      ['Row', 'Row', 'Row · 100 × 20'],
    );
  });
});
