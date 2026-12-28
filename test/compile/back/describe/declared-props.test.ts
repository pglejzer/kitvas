// What the kit's entry says each input and output of a component takes, from the declaration files
// of its package. The package, its classes and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type CompiledProp, describeIr } from '../../../../src/compile/domain/back/describe.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import {
  declaration,
  declared,
  drawn,
  irOfPackage,
  packageWith,
  typesOf,
} from '../../helpers/inline-package.ts';

const INPUTS = [
  'rows',
  'size',
  'tone',
  'look',
  'gap',
  'dense',
  'span',
  'order',
  'limits',
  'format',
  'heading',
  'settings',
  'free',
  'odd',
];
const SETTINGS = Array.from({ length: 12 }, (_one, at) => `optionNumber${at}`);

const CODE = [
  declaration(
    'class TinyShelf',
    'Component',
    [
      ...drawn(
        'tiny-shelf',
        `<p [class.tiny-wide]="size === 'wide'" [class.tiny-quiet]="tone === 'quiet'">Shelf</p>`,
      ),
      `inputs: { ${INPUTS.map((name) => `${name}: "${name}"`).join(', ')} }`,
      'outputs: { picked: "picked", closed: "closed", odder: "odder" }',
    ],
    ["size = 'small';"],
  ),
  declaration(
    'class TinyMenu',
    'Component',
    drawn('tiny-menu', '<div class="tiny-menu"><ng-content></ng-content></div>'),
  ),
  declaration('class TinyMenuFor', 'Directive', [
    'selector: "[tinyMenuFor]"',
    'inputs: { menu: "tinyMenuFor" }',
  ]),
];

const TYPES = [
  'interface ShelfBase {',
  '    id: string;',
  '}',
  '/** A row of the shelf; it stands on it. */',
  'interface ShelfRow extends ShelfBase {',
  '    label: string | TemplateRef<void>;',
  '    /** How it looks; plain when left out. */',
  '    look?: ShelfLook;',
  '}',
  'type ShelfLook =',
  "  | 'plain'",
  "  | 'marked';",
  'type ShelfLoose = unknown;',
  'type ShelfSwitch = boolean | string | null | undefined;',
  'interface ShelfSettings {',
  ...SETTINGS.map((name) => `    ${name}?: string | number;`),
  '}',
  'interface MenuPanel {',
  '    readonly panelId: string;',
  '}',
  ...declared(
    'TinyShelf',
    [
      'rows: readonly ShelfRow[];',
      "size: 'small' | 'large' | 'wide' | null;",
      'tone: string | number;',
      'look: i0.InputSignal<ShelfLook | undefined>;',
      `gap: import("@angular/core").InputSignalWithTransform<number, number | 'auto'>;`,
      'get dense(): boolean;',
      'set dense(value: ShelfSwitch);',
      'get span(): number;',
      'set span(value: number | string[]);',
      'order: string;',
      "static ngAcceptInputType_order: 'up' | 'down';",
      'limits: {',
      '    low?: number;',
      '    high?: number;',
      '};',
      'format: (count: number) => string | null;',
      'heading: string | TemplateRef<{ $implicit: string }> | null;',
      'settings: ShelfSettings;',
      'free: ShelfLoose;',
      'readonly picked: EventEmitter<ShelfRow | null>;',
      'readonly closed: i0.OutputEmitterRef<void>;',
    ],
    'cmp',
    'tiny-shelf',
  ),
  ...declared('TinyMenu implements MenuPanel', ['readonly panelId: string;'], 'cmp', 'tiny-menu'),
  ...declared('TinyMenuFor', ['menu: MenuPanel | null;'], 'dir', '[tinyMenuFor]'),
];

const NAMES = ['TinyShelf', 'TinyMenu', 'TinyMenuFor'];
const IR = irOfPackage(packageWith('tiny-shelf', 'shelf', CODE, NAMES, typesOf(TYPES, NAMES)));
const COMPILED = describeIr(IR, noValues);

const propOf = (component: string, name: string): CompiledProp | undefined =>
  componentOf(COMPILED, component).props.find((prop) => prop.name === name);

const ROW =
  "ShelfRow = { label: string | ReactNode; look?: ShelfLook; id: string }; ShelfLook = 'plain' | 'marked'";

test('a list input says its items, each type of the package written out, a template in it as a node', () => {
  // Before, an input whose kind the class code does not tell was not in the entry at all.
  assert.deepEqual(propOf('TinyShelf', 'rows'), {
    name: 'rows',
    type: 'array',
    takes: `readonly ShelfRow[]; ${ROW}`,
  });
});

test('an input declared as words is an enum of all of them, not only those its look asks for', () => {
  // Before, the values were the first one and the compared one: `large` was missing.
  assert.deepEqual(propOf('TinyShelf', 'size'), {
    name: 'size',
    type: 'enum',
    values: ['small', 'large', 'wide'],
    default: 'small',
  });
});

test('a word the look asks for of an input that takes any text is one of an open enum', () => {
  // Before, the enum was closed: a text the input takes was no value of it.
  assert.deepEqual(propOf('TinyShelf', 'tone'), {
    name: 'tone',
    type: 'enum',
    values: ['quiet'],
    open: true,
    takes: 'string | number',
  });
});

test('an input is of what a person gives it: a signal, a transform, a setter, an accepted type', () => {
  // Before, none of these was in the entry.
  assert.deepEqual(
    ['look', 'gap', 'dense', 'span', 'order'].map((name) => propOf('TinyShelf', name)),
    [
      { name: 'look', type: 'enum', values: ['plain', 'marked'] },
      { name: 'gap', type: 'enum', values: ['auto'], open: true, takes: "number | 'auto'" },
      // A setter that takes what an attribute hands in says less than what it holds.
      { name: 'dense', type: 'boolean' },
      { name: 'span', type: 'union', takes: 'number | string[]' },
      { name: 'order', type: 'enum', values: ['up', 'down'] },
    ],
  );
});

test('a function and an object declared over more lines are said whole', () => {
  // Before, neither was in the entry.
  assert.deepEqual(propOf('TinyShelf', 'format'), {
    name: 'format',
    type: 'callback',
    takes: '(count: number) => string | null',
  });
  assert.deepEqual(propOf('TinyShelf', 'limits'), {
    name: 'limits',
    type: 'object',
    takes: '{ low?: number; high?: number }',
  });
});

test('a type too long to write out names its members alone', () => {
  // Before, the input was not in the entry.
  assert.deepEqual(propOf('TinyShelf', 'settings'), {
    name: 'settings',
    type: 'object',
    takes: `ShelfSettings; ShelfSettings = { ${SETTINGS.join(', ')} }`,
  });
});

test('an input that takes a text or a template is a node', () => {
  // Before, the input was not in the entry.
  assert.deepEqual(propOf('TinyShelf', 'heading'), { name: 'heading', type: 'node' });
});

test('an input that takes an instance of a component takes the element its copy draws', () => {
  // Before, the input was not in the entry, so nothing said how to open the menu.
  assert.deepEqual(propOf('TinyMenuFor', 'menu'), {
    name: 'menu',
    type: 'element',
    description: 'The element of TinyMenu, from its ref.',
  });
});

test('an input declared as unknown, or not declared, is in the entry and says so', () => {
  // Before, both were left out.
  for (const name of ['free', 'odd'])
    assert.deepEqual(propOf('TinyShelf', name), { name, type: 'union', takes: 'unknown' });
});

test('an output says the function it takes, with the value it is given', () => {
  // Before, an event said only that it is a function.
  assert.deepEqual(
    ['onPicked', 'onClosed', 'onOdder'].map((name) => propOf('TinyShelf', name)),
    [
      {
        name: 'onPicked',
        type: 'callback',
        takes: `(value: ShelfRow | null) => void; ${ROW}`,
      },
      { name: 'onClosed', type: 'callback', takes: '() => void' },
      { name: 'onOdder', type: 'callback' },
    ],
  );
});

test('what the props take changes no example, original or file', () => {
  const untold = describeIr(
    {
      ...IR,
      components: IR.components.map((one) => ({ ...one, takes: { props: {}, events: {} } })),
    },
    noValues,
  );
  assert.deepEqual(COMPILED.files, untold.files);
  assert.deepEqual(
    COMPILED.components.map((one) => one.examples),
    untold.components.map((one) => one.examples),
  );
});
