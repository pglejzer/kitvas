// Plan 55: the writer's rules for enum props, a maker's later parameters, a `color` string and the
// described component's `full` example. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { ExportFacts, PropFacts, TypeFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const TEXT = typeFacts({ kinds: ['string'] });

function widget(name: string, props: PropFacts[] = [], partial: Partial<ExportFacts> = {}) {
  return exported(name, { doc: `The ${name}.`, signatures: [props], ...partial });
}

function byName(exports: ExportFacts[], name: string) {
  const component = describeReact(readOf(exports), NPM_SOURCE).components.find(
    (c) => c.name === name,
  );
  assert.ok(component, `component ${name}`);
  return component;
}

function maker(
  name: string,
  makes: string,
  params: PropFacts[],
  partial: Partial<ExportFacts> = {},
) {
  return exported(name, { component: false, makes, params, ...partial });
}

const required = (name: string, type: TypeFacts) => prop(name, { optional: false, type });
/** A prop of a named object type of this family. */
const made = (name: string, family: string, optional = false) =>
  prop(name, { optional, type: typeFacts({ kinds: ['object'], named: `type:${name}`, family }) });
const callback = (name: string, returns: TypeFacts['returns'], optional = true) =>
  prop(name, { optional, type: typeFacts({ kinds: ['callable'], returns }) });

// C1

test('example: a required prop typed by an enum is written as never, a numeric enum and a string enum alike', () => {
  const numeric = typeFacts({ unknown: true, enumeration: true });
  const gauge = byName([widget('Gauge', [required('level', numeric)])], 'Gauge');
  assert.equal(gauge.example?.code, '<Gauge level={undefined as never} />');

  const named = typeFacts({ unknown: true, enumeration: true, literals: ['info', 'warn'] });
  const badge = byName([widget('Badge', [required('kind', named)])], 'Badge');
  assert.equal(badge.example?.code, '<Badge kind={undefined as never} />');
});

// C3

const flag = required('on', typeFacts({ kinds: ['boolean'] }));
const size = required('size', typeFacts({ kinds: ['number'] }));
const items = required('items', typeFacts({ kinds: ['array', 'object'] }));

test("example: a maker's later required parameters are written after the first, each by its kind", () => {
  const text = required('text', TEXT);
  const makeSwitch = maker('makeSwitch', 'family:Sw', [], { argument: text, rest: [flag] });
  const wall = byName([widget('Wall', [made('sw', 'family:Sw')]), makeSwitch], 'Wall');
  assert.equal(wall.example?.code, '<Wall sw={makeSwitch("text", false)} />');

  const makeTable = maker('makeTable', 'family:Tb', [items], { rest: [size] });
  const desk = byName([widget('Desk', [made('table', 'family:Tb')]), makeTable], 'Desk');
  assert.equal(desk.example?.code, '<Desk table={makeTable({ items: [] }, 0)} />');
});

test('example: a maker with a later parameter no kind fills makes no call', () => {
  const odd = required('shape', typeFacts({ kinds: ['other'] }));
  const makeTable = maker('makeTable', 'family:Tb', [items], { rest: [odd] });
  const desk = byName([widget('Desk', [made('table', 'family:Tb')]), makeTable], 'Desk');
  assert.equal(desk.example, null);
});

// C4

test('example: a required string named color is a neutral CSS colour, any other string its name in words', () => {
  const swatch = byName([widget('Swatch', [required('color', TEXT)])], 'Swatch');
  assert.equal(swatch.example?.code, '<Swatch color="#ccc" />');

  const dial = byName([widget('Dial', [required('src', TEXT), required('color', TEXT)])], 'Dial');
  assert.match(
    dial.example?.code ?? '',
    /^<Dial src="data:image\/svg\+xml,[^"]+" color="#ccc" \/>$/,
  );
});

test('example: an optional color and a color of named values keep their own rule', () => {
  const hue = byName([widget('Hue', [prop('color', { type: TEXT })])], 'Hue');
  assert.equal(hue.example?.code, '<Hue />');
  const named = typeFacts({ literals: ['primary', 'plain'] });
  const tone = byName([widget('Tone', [required('color', named)])], 'Tone');
  assert.ok(!(tone.example?.code ?? '').includes('#ccc'));
});

// `full`

test('full: an optional render prop is written as a function that returns its node or its element, an event handler and a React attribute are not', () => {
  const click = prop('onClick', {
    fromReact: true,
    declaredBy: ['DOMAttributes'],
    type: typeFacts({ kinds: ['callable'], returns: 'node' }),
  });
  const pane = byName(
    [widget('Pane', [callback('onRenderBody', 'node'), callback('onClose', []), click])],
    'Pane',
  );
  assert.equal(
    pane.full?.code,
    '<Pane onRenderBody={() => <span key="on render body">on render body</span>} />',
  );
  assert.deepEqual(pane.full?.imports, ['Pane']);

  const sheet = byName([widget('Sheet', [callback('renderRow', 'element')])], 'Sheet');
  assert.equal(
    sheet.full?.code,
    '<Sheet renderRow={() => <span key="render row">render row</span>} />',
  );
});

test('full: an optional prop that a function of the module with no required argument makes is written as that call, with its import', () => {
  const makeSkin = maker('makeSkin', 'family:Skin', []);
  const surface = byName(
    [widget('Surface', [made('theme', 'family:Skin', true)]), makeSkin],
    'Surface',
  );
  assert.equal(surface.full?.code, '<Surface theme={makeSkin()} />');
  assert.deepEqual(surface.full?.imports, ['Surface', 'makeSkin']);

  const paletteOf = maker('paletteOf', 'family:Palette', []);
  const chip = byName([widget('Chip', [made('look', 'family:Palette', true)]), paletteOf], 'Chip');
  assert.equal(chip.full?.code, '<Chip look={paletteOf()} />');
  assert.deepEqual(chip.full?.imports, ['Chip', 'paletteOf']);
});

test('full: it adds to the alone example, children and required props included', () => {
  const label = required('label', TEXT);
  const children = prop('children', {
    fromReact: true,
    declaredBy: ['DOMAttributes'],
    type: typeFacts({ node: true, element: true, kinds: ['string'] }),
  });
  const card = byName([widget('Card', [label, children, callback('renderFoot', 'node')])], 'Card');
  assert.equal(
    card.full?.code,
    '<Card label="label" renderFoot={() => <span key="render foot">render foot</span>}>Card</Card>',
  );
});

test('full: an optional prop that a function of the module makes from required arguments is written as that call', () => {
  const needs = maker('makeSkin', 'family:Skin', [required('name', TEXT)]);
  const surface = byName(
    [widget('Surface', [made('theme', 'family:Skin', true)]), needs],
    'Surface',
  );
  assert.equal(surface.full?.code, '<Surface theme={makeSkin({ name: "name" })} />');
  assert.deepEqual(surface.full?.imports, ['Surface', 'makeSkin']);
});

test('full: a prop of no family and a component with nothing to add give null', () => {
  const free = maker('makeSkin', 'family:Skin', []);
  const nameless = byName([widget('Panel', [made('theme', '', true)]), free], 'Panel');
  assert.equal(nameless.full, null);

  assert.equal(byName([widget('Badge')], 'Badge').full, null);
  const plain = byName(
    [widget('Tag', [prop('open', { type: flag.type }), callback('onPick', [])])],
    'Tag',
  );
  assert.equal(plain.full, null);
});
