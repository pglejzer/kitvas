// The copy (the compiled view, drawn by React) and the original (the source's template filled by
// the compiler) are two readings of one IR: for each shape, every example draws the same markup in
// both.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled } from '../../../../src/compile/domain/back/describe.ts';
import type { Drawn as PackageDrawing } from '../../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
import type { IrComponent, IrExpr, IrOpen } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  ACTION,
  BUTTON,
  CARD,
  CARD_TITLE,
  CHILDREN,
  CHIP,
  component,
  componentOf,
  EVERY,
  element,
  input,
  irOf,
  LEVEL,
  noValues,
  PANEL,
  prop,
  property,
  ROW,
  slot,
  TOGGLE,
  TOOLBAR,
} from '../../fixtures/ir.ts';
import { GRID } from '../../fixtures/ir-values.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

type Drawn = { title: string; copy: string; original: string };

/** Draws each example of `name` both ways and holds the two alike; each must have an original. */
async function drawnAlike(name: string, components: IrComponent[]): Promise<Drawn[]> {
  const compiled = describeIr(irOf(components), noValues);
  const { examples } = componentOf(compiled, name);
  assert.ok(examples.length > 0, `${name} has examples`);
  assert.deepEqual(
    examples.flatMap((example) =>
      example.original === null ? [`${example.title}: ${example.notCompared}`] : [],
    ),
    [],
    'every example has an original',
  );
  const drawn: Drawn[] = [];
  for (const example of examples) {
    const copy = await drawCopy(compiled, name, example);
    const original = example.original ?? '';
    assert.ok(
      sameMarkup(copy, original),
      `${name}, "${example.title}":\ncopy:     ${copy}\noriginal: ${original}`,
    );
    drawn.push({ title: example.title, copy, original });
  }
  return drawn;
}

test('a host with two tags and a boolean class is drawn alike in the copy and the original', async () => {
  const drawn = await drawnAlike('Button', [BUTTON]);
  assert.ok(
    drawn.some((one) => one.copy.startsWith('<a ')),
    'the second tag is drawn',
  );
  assert.ok(
    drawn.some((one) => one.copy.includes('wd-raised')),
    'the boolean class is drawn',
  );
});

test('named slots with a condition, a list and a switch are drawn alike in the copy and the original', async () => {
  const drawn = await drawnAlike('Panel', [PANEL]);
  const copies = drawn.map((one) => one.copy).join('\n');
  for (const part of ['Untitled', 'Nothing yet', 'wd-dot', 'wd-panel-body', 'wd-dot-small'])
    assert.ok(copies.includes(part), `${part} is drawn`);
});

test('a component that draws another is drawn alike in the copy and the original', async () => {
  const [first] = await drawnAlike('Card', [CARD, CARD_TITLE]);
  assert.match(first?.copy ?? '', /<h2 [^>]*wd-card-title[^>]*>Card title<\/h2>/);
  assert.match(first?.copy ?? '', /wd-centered/);
});

test('a component that draws another with its second tag is drawn alike in the copy and the original', async () => {
  const [first] = await drawnAlike('Toolbar', [TOOLBAR, BUTTON]);
  assert.match(first?.copy ?? '', /<a [^>]*wd-button[^>]*>Home<\/a>/);
});

test('a state at rest null and one at rest false are drawn alike in the copy and the original', async () => {
  const [first] = await drawnAlike('Toggle', [TOGGLE]);
  assert.match(first?.copy ?? '', /aria-pressed="false"/);
  assert.match(first?.copy ?? '', />Pick</);
  assert.doesNotMatch(first?.copy ?? '', /wd-toggle-on/);
});

test('a read of the host tag is drawn alike in the copy and the original', async () => {
  const drawn = await drawnAlike('Action', [ACTION]);
  const button = drawn.find((one) => one.copy.startsWith('<button'));
  const link = drawn.find((one) => one.copy.startsWith('<a '));
  assert.match(button?.copy ?? '', /type="button"/);
  assert.doesNotMatch(button?.copy ?? '', /wd-action-arrow/);
  assert.match(link?.copy ?? '', /wd-action-arrow/);
  assert.doesNotMatch(link?.copy ?? '', /type=/);
});

test('an outlet as the default slot is drawn alike in the copy and the original, with nothing put inside its element', async () => {
  // The package draws what the parent builds in an outlet, never what stands inside the element:
  // an example puts nothing there, in its code, its mount and its original.
  const [first] = await drawnAlike('Row', [ROW]);
  assert.match(first?.copy ?? '', /^<div [^>]*role="row"[^>]*><\/div>$/);
  const [atRest] = componentOf(describeIr(irOf([ROW]), noValues), 'Row').examples;
  assert.match(atRest?.code ?? '', /^<Row\s*\/>$/);
  assert.match(atRest?.mount.markup ?? '', /^<div [^>]*><\/div>$/);
});

test("the copy draws a draft's children where an outlet stands, for what the parent builds there", async () => {
  const compiled = describeIr(irOf([ROW]), noValues);
  const [atRest] = componentOf(compiled, 'Row').examples;
  assert.ok(atRest !== undefined, 'Row has an example');
  const cells = { ...atRest, code: '<Row><span className="wd-cell">Cell</span></Row>' };
  const copy = await drawCopy(compiled, 'Row', cells);
  assert.match(copy, /^<div [^>]*role="row"[^>]*><span class="wd-cell">Cell<\/span><\/div>$/);
});

test('a class and an id whose members are open with look false are left out of the original, and the view still reads them', () => {
  const compiled = describeIr(irOf([CHIP]), noValues);
  const view = compiled.files.find((file) => file.path === 'components/Chip.tsx')?.text ?? '';
  // The copy writes both once the behaviour file gives them a value; the original never does.
  assert.match(view, /self\._animating/);
  assert.match(view, /self\._uid/);
  const { examples } = componentOf(compiled, 'Chip');
  assert.ok(examples.length > 0);
  for (const { original } of examples) {
    assert.ok(original !== null, 'the example has an original');
    assert.doesNotMatch(original, /wd-chip-animating/);
    assert.doesNotMatch(original, /\sid=/);
  }
});

test('a unary plus is a number in the copy as in the original', async () => {
  const [first] = await drawnAlike('Level', [LEVEL]);
  assert.match(first?.copy ?? '', /aria-valuenow="5"/);
});

test("a package's version with a line break stays in the view's first comment", () => {
  const source = { package: 'tiny-widgets', version: "1.0.0\nfetch('/x');//" };
  const ir = { ...irOf([BUTTON]), source };
  const view = describeIr(ir, noValues).files.find((file) => file.path === 'components/Button.tsx');
  const lines = (view?.text ?? '').split('\n');
  assert.match(lines[0] ?? '', /^\/\/ Compiled from tiny-widgets 1\.0\.0/);
  assert.equal(lines[1], "import type { HTMLAttributes, ReactNode } from 'react';");
});

/** A member the front end left open, read where it stands. */
const openRead = (name: string): IrExpr => ({ kind: 'read', from: 'open', name });

/** An open member read by a property binding that sets `sets`. */
const openProperty = (name: string, sets: string, look: boolean): IrOpen => ({
  name,
  source: name,
  where: 'template',
  sets,
  readBy: 'property',
  look,
});

/** `<span [id]="title">` beside `<b [title]="hint">`: the open member `title` is read elsewhere. */
const HINTED = component('Hinted', {
  host: { classes: ['wd-hinted'] },
  props: [input('hint', 'string', "'Hint'")],
  template: [
    element('span', 'wd-hinted-mark', [], { bound: [property('id', openRead('title'))] }),
    element('b', 'wd-hinted-label', [], { bound: [property('title', prop('hint'))] }),
  ],
  open: [openProperty('title', 'id', false)],
});

test('a property named like an open member read elsewhere is drawn alike in the copy and the original', async () => {
  const [first] = await drawnAlike('Hinted', [HINTED]);
  assert.match(first?.copy ?? '', /<b [^>]*title="Hint"/);
});

/** `<input [disabled]="disabled">`, with `disabled` a member left open. */
const LOCKED = component('Locked', {
  host: { classes: ['wd-locked'] },
  template: [
    element('input', 'wd-locked-input', [], {
      bound: [property('disabled', openRead('disabled'))],
    }),
  ],
  open: [openProperty('disabled', 'disabled', true)],
});

test('a property that reads an open member of its own name is written by the view and drawn by the original from its value', () => {
  const values = (name: string) =>
    name === 'Locked' ? JSON.stringify({ 'At rest': { disabled: true } }) : undefined;
  const compiled = describeIr(irOf([LOCKED]), values);
  const view = compiled.files.find((file) => file.path === 'components/Locked.tsx');
  assert.match(view?.text ?? '', /disabled: self\.disabled/);
  const [atRest] = componentOf(compiled, 'Locked').examples;
  assert.equal(atRest?.notCompared, null);
  assert.match(atRest?.original ?? '', /<input [^>]*disabled=""/);
});

/** `<input type="checkbox" [indeterminate]="mixed">`: a property of the element with no attribute. */
const MIXED = component('Mixed', {
  host: { classes: ['wd-mixed'] },
  props: [input('mixed', 'boolean', 'false')],
  template: [
    element('input', 'wd-mixed-box', [], {
      attributes: { type: 'checkbox' },
      bound: [property('indeterminate', prop('mixed'))],
    }),
  ],
});

test('a property with no attribute that a fresh element holds false already is left out of the copy at false, with no error, as the original draws nothing for it', async (t) => {
  // React writes a name it does not know as an attribute, and says it refuses a boolean.
  const errors = t.mock.method(console, 'error', () => undefined);
  const compiled = describeIr(irOf([MIXED]), noValues);
  const [atRest] = componentOf(compiled, 'Mixed').examples;
  assert.ok(atRest !== undefined, 'Mixed has an example');
  const copy = await drawCopy(compiled, 'Mixed', atRest);
  assert.deepEqual(
    errors.mock.calls.map((call) => String(call.arguments[0])),
    [],
  );
  const original = atRest.original ?? '';
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
  assert.doesNotMatch(copy, /indeterminate/);
});

/** A first value whose literal, as the source writes it, holds an escape. */
const CRUMB = component('Crumb', {
  host: { tags: ['nav'], classes: ['wd-crumb'] },
  props: [input('separator', 'string', "' \\u00b7 '")],
  template: [element('span', 'wd-crumb-sep', [{ kind: 'value', expr: prop('separator') }])],
});

test('a first value whose literal holds an escape is drawn alike in the copy and the original', async () => {
  const [first] = await drawnAlike('Crumb', [CRUMB]);
  assert.match(first?.original ?? '', /> · </);
  const { props } = componentOf(describeIr(irOf([CRUMB]), noValues), 'Crumb');
  assert.deepEqual(props, [{ name: 'separator', type: 'string', default: ' · ' }]);
});

test('a loop inside a loop, each naming its own values, is drawn alike in the copy and the original', async () => {
  // The inner loop's cells read the outer row's index by the name its template gives it.
  const rows = [['a', 'b'], ['c']];
  const values = (name: string) =>
    name === 'Grid' ? JSON.stringify({ 'At rest': { _rows: rows } }) : undefined;
  const compiled = describeIr(irOf([GRID]), values);
  const [atRest] = componentOf(compiled, 'Grid').examples;
  assert.ok(atRest !== undefined, 'Grid has an example');
  assert.equal(atRest.notCompared, null);
  const original = atRest.original ?? '';
  const cells = [...original.matchAll(/<span ([^>]*)>([^<]*)<\/span>/g)].map(
    ([, attributes = '', text = '']) =>
      [
        /data-row="(\d)"/.exec(attributes)?.[1],
        /data-col="(\d)"/.exec(attributes)?.[1],
        text,
        attributes.includes('wd-grid-last') ? 'last' : '',
      ].join(' '),
  );
  assert.deepEqual(cells, ['0 0 a ', '0 1 b last', '1 0 c last']);
  // The copy takes the same rows from its behaviour file, as an agent would write them.
  const behaviour = `export const useGrid = () => ({ _rows: ${JSON.stringify(rows)} });\n`;
  const files = compiled.files.map((file) =>
    file.path === 'components/Grid.behaviour.ts' ? { ...file, text: behaviour } : file,
  );
  const copy = await drawCopy({ ...compiled, files }, 'Grid', atRest);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
});

/** A list item: its text stands in an element of its own. */
const ITEM = component('Item', {
  host: { tags: ['li'], classes: ['wd-item'] },
  slots: CHILDREN,
  template: [element('span', 'wd-item-text', [slot()])],
  styles: ['.wd-item { display: flex; }'],
});

/** The package's drawing of Item: a class more on its host and on its text's element. */
const ITEM_DRAWN = `<li ${SCOPE_MARK}="Item" class="wd-item wd-item-one-line"><span class="wd-item-text wd-item-title">Item</span></li>`;

const drawnItem = (name: string): PackageDrawing | undefined =>
  name === 'Item' ? { html: `${ITEM_DRAWN}\n`, values: {} } : undefined;

/** The text of the view of `name`. */
const viewText = (compiled: Compiled, name: string): string =>
  compiled.files.find((file) => file.path === `components/${name}.tsx`)?.text ?? '';

test('the view writes a measured class on its node, with a comment', async () => {
  const compiled = describeIr(irOf([ITEM]), noValues, drawnItem);
  assert.match(viewText(compiled, 'Item'), /measured in the package's own render/i);
  const { examples } = componentOf(compiled, 'Item');
  assert.ok(examples.length > 0, 'Item has examples');
  for (const example of examples) {
    const copy = await drawCopy(compiled, 'Item', example);
    assert.ok(sameMarkup(copy, ITEM_DRAWN), `copy:    ${copy}\npackage: ${ITEM_DRAWN}`);
  }
});

test("a compile without the package's drawing writes today's view", () => {
  const today = describeIr(irOf([...EVERY, ITEM]), noValues);
  assert.deepEqual(
    describeIr(irOf([...EVERY, ITEM]), noValues, () => undefined),
    today,
    'a package that drew nothing changes nothing',
  );
  assert.ok(today.files.every((file) => !/measured in the package's own render/i.test(file.text)));
  const measured = describeIr(irOf([...EVERY, ITEM]), noValues, drawnItem);
  assert.notEqual(viewText(measured, 'Item'), viewText(today, 'Item'));
  assert.equal(
    viewText(measured, 'Button'),
    viewText(today, 'Button'),
    'a component the package did not draw keeps its view',
  );
});

/** The package's drawing of each example of Button: a class more on its host in every one. */
const BUTTON_DRAWN = [
  `<button ${SCOPE_MARK}="Button" wdbutton="" class="wd-button wd-button-base">Button</button>`,
  `<a ${SCOPE_MARK}="Button" wdbutton="" class="wd-button wd-button-base">Button</a>`,
  `<button ${SCOPE_MARK}="Button" wdbutton="" class="wd-button wd-raised wd-button-base">Button</button>`,
];

test("a fact never changes an example's mount", () => {
  const drawn = (name: string, index: number): PackageDrawing | undefined => {
    const html = name === 'Button' ? BUTTON_DRAWN[index] : undefined;
    return html === undefined ? undefined : { html: `${html}\n`, values: {} };
  };
  const plain = componentOf(describeIr(irOf([BUTTON]), noValues), 'Button');
  const withButton = describeIr(irOf([BUTTON]), noValues, drawn);
  const measured = componentOf(withButton, 'Button');
  assert.deepEqual(
    plain.examples.map((example) => example.title),
    ['At rest', 'tag: a', 'raised'],
  );
  assert.match(viewText(withButton, 'Button'), /measured in the package's own render/i);
  assert.deepEqual(
    measured.examples.map((example) => example.mount),
    plain.examples.map((example) => example.mount),
  );
});

/** A switch whose host binds a class and an attribute to members left open, out of its original. */
const SWITCH = component('Switch', {
  host: {
    tags: ['span'],
    classes: ['wd-switch'],
    bound: [
      { target: 'class', name: 'wd-on', value: openRead('_on') },
      { target: 'attribute', name: 'aria-checked', value: openRead('_checked') },
    ],
  },
  open: [
    { name: '_on', source: '_on', where: 'host', sets: 'wd-on', readBy: 'class', look: false },
    {
      name: '_checked',
      source: '_checked',
      where: 'host',
      sets: 'aria-checked',
      readBy: 'attribute',
      look: false,
    },
  ],
});

/** The package's drawing of Switch: both bound names held, and a role nothing binds. */
const SWITCH_DRAWN = `<span ${SCOPE_MARK}="Switch" class="wd-switch wd-on" aria-checked="true" role="switch"></span>`;

test('a class or an attribute the node binds is no fact: its binding decides it', () => {
  const drawn = (name: string): PackageDrawing | undefined =>
    name === 'Switch' ? { html: `${SWITCH_DRAWN}\n`, values: {} } : undefined;
  const view = viewText(describeIr(irOf([SWITCH]), noValues, drawn), 'Switch');
  assert.match(view, /Measured in the package's own render\. \*\/ role: "switch"/);
  assert.doesNotMatch(view, /Measured in the package's own render\. \*\/ "wd-on"/);
  assert.equal(view.match(/"aria-checked":/g)?.length, 1, view);
});
