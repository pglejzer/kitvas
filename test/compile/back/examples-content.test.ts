// Content a component requires: a component whose content is only its own parts (named slots, each
// asking for a part that must stand inside it, and no default slot) is drawn with each of those
// parts in its slot, in the run and in the copy alike; and each such part stands inside it beside
// the others. A component that also takes content of its own gains nothing.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample } from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  componentOf,
  ENTRY,
  element,
  irOf,
  noValues,
  slot,
} from '../fixtures/ir.ts';

/** A field of the range: an input that must stand inside the range. */
const field = (name: string, attr: string, className: string): IrComponent =>
  component(name, {
    selector: `input[${attr}]`,
    host: { tags: ['input'], classes: [className] },
    stand: { from: ENTRY, opens: [`<input ${attr}`], gives: {}, inside: 'Range' },
  });

/** A range whose content is a start field and an end field, each in a slot of its own. */
const RANGE = component('Range', {
  selector: 'wd-range',
  host: { tags: ['wd-range'], classes: ['wd-range'] },
  slots: [
    { name: 'start', select: 'input[wdRangeStart]' },
    { name: 'end', select: 'input[wdRangeEnd]' },
  ],
  template: [
    element('div', 'wd-range__fields', [
      slot('start'),
      element('span', 'wd-range__dash'),
      slot('end'),
    ]),
  ],
  styles: ['.wd-range__fields { display: flex; }'],
});
const RANGE_START = field('RangeStart', 'wdRangeStart', 'wd-range-start');
const RANGE_END = field('RangeEnd', 'wdRangeEnd', 'wd-range-end');

/** A fold that takes content of its own and has a slot for its head, a part that stands in it. */
const FOLD = component('Fold', {
  selector: 'wd-fold',
  host: { tags: ['wd-fold'], classes: ['wd-fold'] },
  slots: [...CHILDREN, { name: 'head', select: 'wd-fold-head' }],
  template: [slot('head'), element('div', 'wd-fold__body', [slot()])],
});
const FOLD_HEAD = component('FoldHead', {
  selector: 'wd-fold-head',
  host: { tags: ['wd-fold-head'], classes: ['wd-fold-head'] },
  stand: { from: ENTRY, opens: ['<wd-fold-head'], gives: {}, inside: 'Fold' },
});

/** A frame that cannot start without its field, which stands alone too and goes into its slot. */
const FRAME_PLAIN = component('Frame', {
  selector: 'wd-frame',
  host: { tags: ['wd-frame'], classes: ['wd-frame'] },
  slots: [{ name: 'field', select: '[wdFrameField]' }],
  template: [element('div', 'wd-frame__body', [slot('field')])],
});
const FRAME = { ...FRAME_PLAIN, stand: { ...FRAME_PLAIN.stand, requires: 'FrameField' } };
const FRAME_FIELD = component('FrameField', {
  selector: 'input[wdFrameField]',
  host: { tags: ['input'], classes: ['wd-frame-field'] },
  stand: { from: ENTRY, opens: ['<input wdFrameField'], gives: {}, inside: null },
});

const PACKAGE = [RANGE, RANGE_START, RANGE_END, FOLD, FOLD_HEAD, FRAME, FRAME_FIELD];

/** The example of `name` at rest. */
function atRest(name: string): CompiledExample {
  const described = componentOf(describeIr(irOf(PACKAGE), noValues), name);
  const found = described.examples.find((example) => example.title === 'At rest');
  assert.ok(found, `${name} has an example at rest`);
  return found;
}

const from = (...names: string[]): { name: string; from: string }[] =>
  names.map((name) => ({ name, from: ENTRY }));

test('a component whose content is only its parts stands in the run with each part in its slot', () => {
  assert.deepEqual(atRest('Range').mount, {
    markup: '<wd-range data-kv-scope="Range"><input wdRangeStart><input wdRangeEnd></wd-range>',
    // The component first, then each part it holds, in its slots' order.
    imports: from('Range', 'RangeStart', 'RangeEnd'),
    frame: ['', ''],
    reads: [],
  });
});

test('each such part stands inside it beside the others, and carries the mark itself', () => {
  assert.deepEqual(atRest('RangeStart').mount, {
    markup:
      '<wd-range><input wdRangeStart data-kv-scope="RangeStart"><input wdRangeEnd></wd-range>',
    imports: from('RangeStart', 'Range', 'RangeEnd'),
    frame: ['', ''],
    reads: [],
  });
  assert.equal(
    atRest('RangeEnd').mount.markup,
    '<wd-range><input wdRangeStart><input wdRangeEnd data-kv-scope="RangeEnd"></wd-range>',
  );
});

test('the copy of such a component holds the same parts in its slots, and its original draws them', () => {
  const range = atRest('Range');
  assert.equal(range.code, '<Range start={<RangeStart />} end={<RangeEnd />} />');
  assert.deepEqual(range.imports, ['Range', 'RangeStart', 'RangeEnd']);
  assert.match(range.original ?? '', /wd-range-start[\s\S]*wd-range__dash[\s\S]*wd-range-end/);
});

test('the copy of a component that cannot start without a part holds it in the slot that asks for it', () => {
  const frame = atRest('Frame');
  assert.equal(
    frame.mount.markup,
    '<wd-frame data-kv-scope="Frame"><input wdFrameField></wd-frame>',
  );
  // Failed while the copy held the part as its children, which a view with no default slot drops.
  assert.equal(frame.code, '<Frame field={<><FrameField></FrameField></>} />');
  assert.deepEqual(frame.imports, ['Frame', 'FrameField']);
  assert.match(frame.original ?? '', /wd-frame__body[\s\S]*wd-frame-field/);
});

test('a component that also takes content of its own stands and is drawn without its parts', () => {
  const fold = atRest('Fold');
  assert.equal(fold.mount.markup, '<wd-fold data-kv-scope="Fold">Fold</wd-fold>');
  assert.deepEqual(fold.imports, ['Fold']);
  assert.equal(
    atRest('FoldHead').mount.markup,
    '<wd-fold><wd-fold-head data-kv-scope="FoldHead"></wd-fold-head></wd-fold>',
  );
});
