// The facts of a component: what the package's own render holds the same in every example, beside
// the compiler's own drawing of each. A member's value read on the instance, a prop's value where
// the examples leave it, and a class or an attribute of an element both sides draw at the same
// place; never an element.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled } from '../../../src/compile/domain/back/describe.ts';
import {
  type Drawn,
  measuredOf,
  namedIn,
  unbound,
} from '../../../src/compile/domain/back/measured.ts';
import { PLACE_MARK, SCOPE_MARK } from '../../../src/compile/domain/back/original.ts';
import type { IrExpr } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  BADGE,
  CHILDREN,
  classOn,
  component,
  componentOf,
  DIVIDER,
  element,
  input,
  irOf,
  literal,
  noValues,
  PANEL,
  prop,
  property,
  slot,
  text,
  when,
} from '../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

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

test('an attribute no sheet names is no fact, and role, a tab stop and an aria attribute are', () => {
  const mark = `${SCOPE_MARK}="Press"`;
  const traced = `<button class="wd-press" ${mark} ${at(0)}>Press</button>`;
  // A directive's own attribute, and a label that differs between the examples.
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
    nodes: [
      {
        at: 0,
        classes: [],
        attributes: { tabindex: '0', role: 'button', 'aria-disabled': 'false' },
      },
    ],
  });
});

/** A host that binds three properties the element shows as attributes, and leaves its role. */
const LABELLED = component('Labelled', {
  host: {
    tags: ['label'],
    classes: ['wd-labelled'],
    bound: [
      property('tabIndex', literal(0)),
      property('readOnly', literal(true)),
      property('htmlFor', literal('name')),
    ],
  },
});

test('an attribute a property binding reflects is no fact: its binding decides it', () => {
  const mark = `${SCOPE_MARK}="Labelled"`;
  const traced = `<label class="wd-labelled" ${mark} ${at(0)}>Labelled</label>`;
  const html = `<label ${mark} class="wd-labelled" tabindex="0" readonly="" for="name" role="group">Labelled</label>`;
  // A sheet names each attribute, so each counts before its binding is read.
  const named = namedIn(
    [
      '.wd-labelled[tabindex] { outline: 0; }',
      '.wd-labelled[readonly] { cursor: default; }',
      '.wd-labelled[for] { cursor: pointer; }',
    ].join('\n'),
  );
  const facts = measuredOf([{ traced, drawn: drawn(html) }], named);
  const attributes = { tabindex: '0', readonly: '', for: 'name', role: 'group' };
  assert.deepEqual(facts?.nodes, [{ at: 0, classes: [], attributes }]);
  // The property's name is not the attribute's: by its case, or by another name.
  assert.deepEqual(unbound(facts, LABELLED), {
    members: {},
    nodes: [{ at: 0, classes: [], attributes: { role: 'group' } }],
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

test("an element with no place of its own in the drawing gives the drawing's component no fact: its part draws it only inside that component", () => {
  // The bold element is Label's: it stands in Tag's drawing, and no node of Tag's template draws it.
  const html = [
    `<div ${SCOPE_MARK}="Tag" class="wd-tag wd-tag-flat">`,
    '<span wdlabel="" class="wd-label"><b class="wd-label-text wd-label-strong">Tag</b></span>',
    '</div>',
  ].join('');
  const given = (name: string): Drawn | undefined => (name === 'Tag' ? drawn(html) : undefined);
  const compiled = describeIr(irOf([TAG, LABEL]), noValues, given);
  const tag = viewText(compiled, 'Tag');
  assert.match(tag, /wd-tag-flat/, "the host's class is a fact");
  assert.doesNotMatch(tag, /wd-label-strong/, 'Tag draws no element of it');
  assert.match(viewText(compiled, 'Label'), /when\(kvParent === "Tag", "wd-label-strong"\)/);
});

// A prop an example leaves has the value the package gives it at run time, which the source may not
// say. The run reads it on the instance of each example that leaves it, under the prop's own name;
// an example that sets it gives no value of it.

/** What the comment beside a measured default says. */
const MEASURED = /measured in the package's own render/i;

/** The line of a view that takes its props, each with its default. */
const propsLine = (view: string): string => {
  const line = view.split('\n').find((one) => one.startsWith('  const { '));
  return line ?? '';
};

/** `appearance === value`: a comparison the look reads. */
const appearanceIs = (value: string): IrExpr => ({
  kind: 'binary',
  op: '===',
  left: prop('appearance'),
  right: literal(value),
});

/**
 * A prop the source starts with no value and the package sets in its constructor, from options it
 * injects. The host binds a class to each of two of its values, and an element stands only for one.
 */
const CHOICE_SHAPE: Parameters<typeof component>[1] = {
  host: {
    classes: ['wd-choice'],
    bound: [
      classOn('wd-choice-standard', appearanceIs('standard')),
      classOn('wd-choice-legacy', appearanceIs('legacy')),
    ],
  },
  props: [input('appearance', 'string')],
  slots: CHILDREN,
  template: [when(appearanceIs('standard'), [element('span', 'wd-choice-focus')]), slot()],
  styles: ['.wd-choice-standard { border: 1px solid; }\n.wd-choice-legacy { border: 0; }'],
};
const CHOICE = component('Choice', CHOICE_SHAPE);

const CHOICE_MARK = `${SCOPE_MARK}="Choice"`;
/** The package's drawing of Choice as 'standard': its running code adds a class nothing binds. */
const STANDARD = `<div ${CHOICE_MARK} class="wd-choice wd-choice-standard wd-choice-ready"><span class="wd-choice-focus"></span>Choice</div>`;
/** The package's drawing of Choice as 'legacy'. */
const LEGACY = `<div ${CHOICE_MARK} class="wd-choice wd-choice-legacy wd-choice-ready">Choice</div>`;

/**
 * What the package drew of each example of Choice: at rest, where the example leaves the prop and
 * the run read it, then each value an example sets, where the run did not.
 */
const CHOICE_DRAWN: Drawn[] = [
  drawn(STANDARD, { appearance: 'standard' }),
  drawn(STANDARD),
  drawn(LEGACY),
];
const drewChoice = (name: string, index: number): Drawn | undefined =>
  name === 'Choice' ? CHOICE_DRAWN[index] : undefined;

test("a prop the examples that leave it hold the same becomes the copy's default, with a comment", async () => {
  const plain = describeIr(irOf([CHOICE]), noValues);
  const compiled = describeIr(irOf([CHOICE]), noValues, drewChoice);
  const line = propsLine(viewText(compiled, 'Choice'));
  assert.match(line, /\bappearance = [^=]*?\bstandard\b/, line);
  assert.match(line, MEASURED, line);
  // The kit's entry offers the same default.
  const { props, examples } = componentOf(compiled, 'Choice');
  assert.equal(props.find((one) => one.name === 'appearance')?.default, 'standard');
  // The examples stay as the source makes them: a run's record still matches each one. Two of them
  // set the prop: they give no value of it, and the one that sets another value is no obstacle.
  const made = (list: typeof examples) =>
    list.map(({ title, code, mount }) => ({ title, code, mount }));
  assert.deepEqual(made(examples), made(componentOf(plain, 'Choice').examples));
  assert.deepEqual(
    examples.map((one) => one.title),
    ['At rest', 'appearance: standard', 'appearance: legacy'],
  );
  // The compiler's own drawing reads the default as the view does.
  const atRest = examples[0]?.original ?? '';
  assert.match(atRest, /\bwd-choice-standard\b[^>]*><span class="wd-choice-focus">/, atRest);
  // So its drawing with the package's values draws the elements the package drew, and the class the
  // running code adds is a fact: every copy is the package's drawing.
  for (const [index, example] of examples.entries()) {
    const copy = await drawCopy(compiled, 'Choice', example);
    const html = CHOICE_DRAWN[index]?.html ?? '';
    assert.ok(sameMarkup(copy, html), `${example.title}\ncopy:    ${copy}\npackage: ${html}`);
  }
});

/** A component that draws Choice and sets none of its props. */
const PICKER = component('Picker', {
  host: { classes: ['wd-picker'] },
  template: [
    {
      kind: 'component',
      name: 'Choice',
      tag: 'div',
      attributes: { wdChoice: '' },
      bound: [],
      listeners: [],
      children: [text('Pick')],
    },
  ],
});

/** The package's drawing of Choice as 'standard', the same as the compiler's: no class is a fact. */
const PLAIN_STANDARD = `<div ${CHOICE_MARK} class="wd-choice wd-choice-standard"><span class="wd-choice-focus"></span>Choice</div>`;
/** What the package drew of each example of Choice, at rest where the run read the prop. */
const CHOICE_PLAIN: Drawn[] = [
  drawn(PLAIN_STANDARD, { appearance: 'standard' }),
  drawn(PLAIN_STANDARD),
  drawn(`<div ${CHOICE_MARK} class="wd-choice wd-choice-legacy">Choice</div>`),
];

test('a component that draws one whose default the package measured draws it with that default, in its original as in its copy', async () => {
  const drewPlain = (name: string, index: number): Drawn | undefined =>
    name === 'Choice' ? CHOICE_PLAIN[index] : undefined;
  const compiled = describeIr(irOf([CHOICE, PICKER]), noValues, drewPlain);
  assert.match(propsLine(viewText(compiled, 'Choice')), MEASURED, 'Choice took the default');
  const [atRest] = componentOf(compiled, 'Picker').examples;
  assert.ok(atRest, 'Picker has an example');
  const original = atRest.original ?? '';
  // Picker's view draws Choice's view, which starts the prop at the measured default.
  assert.match(original, /\bwd-choice-standard\b[^>]*><span class="wd-choice-focus">/, original);
  const copy = await drawCopy(compiled, 'Picker', atRest);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
});

test('a prop whose value differs between the examples that leave it, or that the package drew in part or not at all, keeps the source default', () => {
  // Two examples leave it on the same tag (at rest, and one that sets another prop), and the
  // package held another value in each. A value that differs by the tag: `measured-by-tag.test.ts`.
  const dense = component('Choice', {
    ...CHOICE_SHAPE,
    host: {
      ...CHOICE_SHAPE.host,
      bound: [...(CHOICE_SHAPE.host?.bound ?? []), classOn('wd-choice-dense', prop('dense'))],
    },
    props: [input('dense', 'boolean', 'false'), input('appearance', 'string')],
  });
  const plain = describeIr(irOf([dense]), noValues);
  const own = componentOf(plain, 'Choice').examples;
  assert.deepEqual(
    own.map((one) => one.title),
    ['At rest', 'dense', 'appearance: standard'],
  );
  // The package drew what the compiler draws: no class or attribute is a fact either.
  const read: Record<string, unknown>[] = [
    { appearance: 'standard' },
    { appearance: 'legacy' },
    {},
  ];
  const differ = (name: string, index: number): Drawn | undefined =>
    name === 'Choice' ? drawn(own[index]?.original ?? '', read[index]) : undefined;
  const measured = describeIr(irOf([dense]), noValues, differ);
  assert.doesNotMatch(propsLine(viewText(measured, 'Choice')), MEASURED);
  assert.deepEqual(measured.files, plain.files);

  // Without the package's drawing, the source's default stands: here, none.
  const choice = describeIr(irOf([CHOICE]), noValues);
  assert.doesNotMatch(propsLine(viewText(choice, 'Choice')), /\bappearance =/);
  assert.deepEqual(
    describeIr(irOf([CHOICE]), noValues, () => undefined),
    choice,
  );
  // The package refused Choice's third example: none of its examples is a measure.
  const inPart = (name: string, index: number): Drawn | undefined =>
    index < 2 ? drewChoice(name, index) : undefined;
  assert.deepEqual(describeIr(irOf([CHOICE]), noValues, inPart).files, choice.files);
});

test('a prop that held its source default, or held null where the source has none, changes nothing', () => {
  const ir = irOf([BADGE, PANEL, DIVIDER]);
  const plain = describeIr(ir, noValues);
  // By component and example: what the run read of each prop the example leaves.
  const read: Record<string, Record<string, unknown>[]> = {
    Badge: [{ tone: 'neutral' }, {}, {}],
    Panel: [
      { open: false, size: 'medium', items: null },
      { size: 'medium', items: null },
      { open: false, items: null },
    ],
    Divider: [{ quiet: false, note: 'plain' }],
  };
  for (const [name, each] of Object.entries(read)) {
    assert.equal(componentOf(plain, name).examples.length, each.length, name);
  }
  // The package drew what the compiler draws.
  const same = (name: string, index: number): Drawn | undefined => {
    const values = read[name]?.[index];
    const html = componentOf(plain, name).examples[index]?.original ?? undefined;
    return values === undefined || html === undefined ? undefined : drawn(html, values);
  };
  const measured = describeIr(ir, noValues, same);
  assert.deepEqual(measured.files, plain.files);
  assert.deepEqual(
    measured.components.map((one) => one.props),
    plain.components.map((one) => one.props),
  );
});
