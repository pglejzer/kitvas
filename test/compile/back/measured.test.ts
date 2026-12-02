// The facts of a component: what the package's own render holds the same in every example, beside
// the compiler's own drawing of each. A member's value read on the instance, and a class or an
// attribute of an element both sides draw at the same place; never an element.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Compiled } from '../../../src/compile/domain/back/describe.ts';
import { type Drawn, measuredOf } from '../../../src/compile/domain/back/measured.ts';
import { PLACE_MARK, SCOPE_MARK } from '../../../src/compile/domain/back/original.ts';
import { describeIr } from '../../../src/compile/index.ts';
import { CHILDREN, component, element, irOf, noValues, slot, text } from '../fixtures/ir.ts';

/** No sheet names any attribute. */
const NONE = (): boolean => false;

/** The mark on the root of a list item, on both sides. */
const ITEM = `${SCOPE_MARK}="Item"`;
/** The place of an element in the compiler's drawing. */
const at = (place: number): string => `${PLACE_MARK}="${place}"`;

/** The package's drawing as the kit keeps it: the original file's text, and what the instance held. */
const drawn = (html: string, values: Record<string, unknown> = {}): Drawn => ({
  html: `${html}\n`,
  values,
});

/** The compiler's own drawing of a list item: its host and its text, each with its place. */
const ITEM_TRACED = `<li class="wd-item" ${ITEM} ${at(0)}><span class="wd-item-text" ${at(1)}>Item</span></li>`;
/** The package's drawing of it, the same as the compiler's. */
const ITEM_SAME = `<li ${ITEM} class="wd-item"><span class="wd-item-text">Item</span></li>`;
/** The package's drawing of it, its host with one class more. */
const ITEM_ONE_LINE = `<li ${ITEM} class="wd-item wd-item-one-line"><span class="wd-item-text">Item</span></li>`;

/** The host's one class the package holds and the compiler does not. */
const ONE_LINE = { at: 0, classes: ['wd-item-one-line'], attributes: {} };

test('a member the same in every example is a fact', () => {
  const values = { _on: true, _size: 'small', _box: { wide: true, tall: false } };
  const examples = [
    { traced: ITEM_TRACED, drawn: drawn(ITEM_SAME, values) },
    // The same data, its fields in another order; a member needs no drawing of the compiler.
    {
      traced: null,
      drawn: drawn(ITEM_SAME, { _box: { tall: false, wide: true }, _size: 'small', _on: true }),
    },
  ];
  assert.deepEqual(measuredOf(examples, NONE), { members: values, nodes: [] });
});

test('a member that differs between two examples is no fact', () => {
  const examples = [
    { traced: ITEM_TRACED, drawn: drawn(ITEM_SAME, { _on: true, _size: 'small', _late: 1 }) },
    // `_late` is not read in this one: the instance gave nothing that is data.
    { traced: ITEM_TRACED, drawn: drawn(ITEM_SAME, { _on: true, _size: 'large' }) },
  ];
  assert.deepEqual(measuredOf(examples, NONE), { members: { _on: true }, nodes: [] });
});

test('a component the package drew in part has no fact', () => {
  const one = { traced: ITEM_TRACED, drawn: drawn(ITEM_ONE_LINE, { _on: true }) };
  assert.deepEqual(
    measuredOf([one, one], NONE),
    { members: { _on: true }, nodes: [ONE_LINE] },
    'drawn whole, it has its facts',
  );
  assert.equal(measuredOf([one, { traced: ITEM_TRACED, drawn: undefined }], NONE), undefined);
  assert.equal(measuredOf([], NONE), undefined, 'no example, no fact');
});

test("a class the package's host holds and the drawing lacks, in every example, is a fact of the host", () => {
  const examples = [
    {
      traced: ITEM_TRACED,
      drawn: drawn(
        `<li ${ITEM} class="wd-item wd-item-one-line wd-item-plain"><span class="wd-item-text">Item</span></li>`,
      ),
    },
    {
      traced: `<li class="wd-item wd-item-dense" ${ITEM} ${at(0)}><span class="wd-item-text" ${at(1)}>Item</span></li>`,
      drawn: drawn(
        `<li ${ITEM} class="wd-item-plain wd-item wd-item-dense wd-item-one-line"><span class="wd-item-text">Item</span></li>`,
      ),
    },
  ];
  // In the order the package's first example holds them.
  assert.deepEqual(measuredOf(examples, NONE), {
    members: {},
    nodes: [{ at: 0, classes: ['wd-item-one-line', 'wd-item-plain'], attributes: {} }],
  });
});

test('a class only one example holds is no fact', () => {
  const examples = [
    {
      traced: ITEM_TRACED,
      drawn: drawn(
        `<li ${ITEM} class="wd-item wd-item-one-line wd-item-first"><span class="wd-item-text">Item</span></li>`,
      ),
    },
    {
      traced: ITEM_TRACED,
      drawn: drawn(
        `<li ${ITEM} class="wd-item wd-item-one-line"><span class="wd-item-text wd-item-active">Item</span></li>`,
      ),
    },
  ];
  assert.deepEqual(measuredOf(examples, NONE), { members: {}, nodes: [ONE_LINE] });
});

test('two markups with different elements give no class and no attribute', () => {
  const lined = {
    traced: ITEM_TRACED,
    drawn: drawn(
      `<li ${ITEM} class="wd-item wd-item-one-line" role="listitem"><span class="wd-item-text">Item</span></li>`,
      { _on: true },
    ),
  };
  assert.deepEqual(
    measuredOf([lined], NONE)?.nodes,
    [{ at: 0, classes: ['wd-item-one-line'], attributes: { role: 'listitem' } }],
    'alone, the example pairs',
  );
  // The package draws one element more: a ripple beside the text.
  const more = {
    traced: ITEM_TRACED,
    drawn: drawn(
      `<li ${ITEM} class="wd-item wd-item-one-line" role="listitem"><span class="wd-item-text">Item</span><span class="wd-ripple"></span></li>`,
      { _on: true },
    ),
  };
  assert.deepEqual(measuredOf([lined, more], NONE), { members: { _on: true }, nodes: [] });
  // The package draws another tag at the same place.
  const other = {
    traced: ITEM_TRACED,
    drawn: drawn(
      `<li ${ITEM} class="wd-item wd-item-one-line" role="listitem"><b class="wd-item-text">Item</b></li>`,
      { _on: true },
    ),
  };
  assert.deepEqual(measuredOf([lined, other], NONE), { members: { _on: true }, nodes: [] });
});

test('comments and text are no elements: markups that differ only in them give facts', () => {
  const html = [
    `<li ${ITEM} class="wd-item wd-item-one-line"><!--container--> `,
    '<span class="wd-item-text"><!-- <b class="wd-bold"> --> Item, &lt;new&gt; </span>',
    '<!--bindings={"open": "false"}--></li>',
  ].join('');
  assert.deepEqual(measuredOf([{ traced: ITEM_TRACED, drawn: drawn(html) }], NONE), {
    members: {},
    nodes: [ONE_LINE],
  });
});

test('an attribute no sheet names is no fact, and role and an aria attribute are', () => {
  const mark = `${SCOPE_MARK}="Press"`;
  const traced = `<button class="wd-press" ${mark} ${at(0)}>Press</button>`;
  // A directive's own attribute, a tab stop and a label that differs between the examples.
  const press = (label: string): Drawn =>
    drawn(
      `<button ${mark} class="wd-press" wdpress="" tabindex="0" role="button" aria-disabled="false" aria-label="${label}">Press</button>`,
    );
  const examples = [
    { traced, drawn: press('Save') },
    { traced, drawn: press('Open') },
  ];
  assert.deepEqual(measuredOf(examples, NONE), {
    members: {},
    nodes: [{ at: 0, classes: [], attributes: { role: 'button', 'aria-disabled': 'false' } }],
  });
});

/** The text of the view of `name`. */
const viewText = (compiled: Compiled, name: string): string =>
  compiled.files.find((file) => file.path === `components/${name}.tsx`)?.text ?? '';

/** A sheet of its own names one attribute; a style loader names another. */
const HEAD = component('Head', {
  host: { classes: ['wd-head'] },
  slots: CHILDREN,
  template: [slot()],
  styles: ['.wd-head { display: flex; }\n.wd-head[data-sticky] { position: sticky; top: 0; }'],
});
const DENSITY = { name: 'Density', css: '[data-dense] .wd-text { line-height: 16px; }' };

test('an attribute a sheet names in a selector is a fact', () => {
  const html = `<div ${SCOPE_MARK}="Head" class="wd-head" data-sticky="" data-dense="" data-other="x">Head</div>`;
  const given = (name: string): Drawn | undefined => (name === 'Head' ? drawn(html) : undefined);
  const compiled = describeIr(irOf([HEAD], [DENSITY]), noValues, given);
  const view = viewText(compiled, 'Head');
  assert.match(view, /data-sticky/, 'its own sheet names it');
  assert.match(view, /data-dense/, 'a style loader names it');
  assert.doesNotMatch(view, /data-other/, 'no sheet names it');
});

/** A private part with an element of its own, drawn in place by Tag. */
const LABEL = component('Label', {
  host: { tags: ['span'], classes: ['wd-label'] },
  slots: CHILDREN,
  template: [element('b', 'wd-label-text', [slot()])],
  exported: false,
});
const TAG = component('Tag', {
  host: { classes: ['wd-tag'] },
  template: [
    {
      kind: 'component',
      name: 'Label',
      tag: 'span',
      attributes: { wdLabel: '' },
      bound: [],
      listeners: [],
      children: [text('Tag')],
    },
  ],
});

test('an element with no place of its own in the drawing gives no fact', () => {
  // The bold element is Label's: it stands in Tag's drawing, and no node of Tag's template draws it.
  const html = [
    `<div ${SCOPE_MARK}="Tag" class="wd-tag wd-tag-flat">`,
    '<span wdlabel="" class="wd-label"><b class="wd-label-text wd-label-strong">Tag</b></span>',
    '</div>',
  ].join('');
  const given = (name: string): Drawn | undefined => (name === 'Tag' ? drawn(html) : undefined);
  const compiled = describeIr(irOf([TAG, LABEL]), noValues, given);
  assert.match(viewText(compiled, 'Tag'), /wd-tag-flat/, "the host's class is a fact");
  for (const file of compiled.files) assert.doesNotMatch(file.text, /wd-label-strong/, file.path);
});
