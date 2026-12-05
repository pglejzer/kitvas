// The Angular front end's reading of how a person opens a component that draws only when opened: its
// template is parts its class draws somewhere else, and a directive of the package has an input
// whose declared type takes the component: its class, a class it extends or an interface it
// implements, never a class it implements. Such a component gains an open state that draws those
// parts; one that no directive takes draws them where it stands, as before. The declared types are
// the declaration file the manifest names for the entry point. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent, IrNode } from '../../../../src/compile/domain/ir.ts';
import type { PackageSource } from '../../../../src/compile/ports/source.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  modulesOf,
} from '../../helpers/inline-package.ts';

const NAME = '@tiny/widgets';
const MODULE = 'fesm2022/tiny-widgets.mjs';
/** The declaration file of the main entry point, as the manifest names it. */
const TYPES = 'types/tiny-widgets.d.ts';

/**
 * `@tiny/widgets` of one module that holds `lines` and exports `exported`. With `types`, the
 * manifest's main entry names that declaration file, which holds it; without, it names none.
 */
function widgets(lines: string[], exported: string[], types?: string): PackageSource {
  const text = [...lines, `export { ${exported.join(', ')} };`, ''].join('\n');
  const source = modulesOf(NAME, { 'tiny-widgets.mjs': text });
  const main =
    types === undefined
      ? { default: `./${MODULE}` }
      : { types: `./${TYPES}`, default: `./${MODULE}` };
  const manifest = JSON.stringify({ name: NAME, version: '1.0.0', exports: { '.': main } });
  return {
    ...source,
    read: (path) => {
      if (path === 'package.json') return manifest;
      if (path === TYPES) return types;
      return source.read(path);
    },
  };
}

/** A declaration file: the framework's imports, `lines`, then the export line of `exported`. */
const typesOf = (lines: string[], exported: string[]): string =>
  [
    "import * as i0 from '@angular/core';",
    "import { InputSignal } from '@angular/core';",
    ...lines,
    `export { ${exported.join(', ')} };`,
    '',
  ].join('\n');

/** A declared class whose body is `members`, then its declaration's static field `field`. */
const declared = (head: string, members: string[], field: string): string[] => [
  `declare class ${head} {`,
  ...members.map((one) => `    ${one}`),
  `    ${field}`,
  '}',
];

/** The static field of a component's declared class. */
const componentField = (type: string, selector: string): string =>
  `static ɵcmp: i0.ɵɵComponentDeclaration<${type}, "${selector}", never, {}, {}, never, ["*"], true, never>;`;

/** The static field of a directive's declared class, with its one input under `alias`. */
const directiveField = (type: string, selector: string, input: string, alias: string): string =>
  `static ɵdir: i0.ɵɵDirectiveDeclaration<${type}, "${selector}", never, { "${input}": { "alias": "${alias}"; "required": false; }; }, {}, never, never, true, never>;`;

/** How the component `name` stands, as the front end reads `source`. */
const standIn = (source: PackageSource, name: string): IrComponent['stand'] =>
  componentIn(irOfPackage(source), name).stand;

/** A stand with no input and no part to stand in, offered by the main entry point. */
const alone = (...opens: string[]): IrComponent['stand'] => ({
  from: NAME,
  opens,
  gives: {},
  inside: null,
});

/** A template of one part its class draws somewhere else: a panel that holds the content. */
const parts = (panel: string): string =>
  `<ng-template><div class="${panel}"><ng-content></ng-content></div></ng-template>`;

/**
 * A sheet that draws only when opened and implements a panel type, a directive declared first
 * whose input is a text, then the directive whose input takes the panel type; a card that draws
 * where it stands, and a directive whose input takes the card's own class.
 */
const SHEET_LINES = [
  declaration('class TinySheet', 'Component', drawn('wd-sheet', parts('wd-sheet__panel'))),
  declaration('class TinySheetLabel', 'Directive', [
    'selector: "[wdSheetLabel]"',
    'inputs: { label: "wdSheetLabel" }',
  ]),
  declaration('class TinySheetTrigger', 'Directive', [
    'selector: "[wdSheetFor]"',
    'inputs: { sheet: "wdSheetFor" }',
  ]),
  declaration(
    'class TinyCard',
    'Component',
    drawn('wd-card', '<div class="wd-card"><ng-content></ng-content></div>'),
  ),
  declaration('class TinyCardFocus', 'Directive', [
    'selector: "[wdCardFocus]"',
    'inputs: { card: "wdCardFocus" }',
  ]),
];
const SHEET_EXPORTED = [
  'TinySheet',
  'TinySheetLabel',
  'TinySheetTrigger',
  'TinyCard',
  'TinyCardFocus',
];
const SHEET_TYPES = typesOf(
  [
    'interface TinySheetPanel {',
    '    close(): void;',
    '}',
    ...declared(
      'TinySheet implements TinySheetPanel',
      ['close(): void;'],
      componentField('TinySheet', 'wd-sheet'),
    ),
    ...declared(
      'TinySheetLabel',
      ['label: string;'],
      directiveField('TinySheetLabel', '[wdSheetLabel]', 'label', 'wdSheetLabel'),
    ),
    ...declared(
      'TinySheetTrigger',
      ['get sheet(): TinySheetPanel | null;', 'set sheet(sheet: TinySheetPanel | null);'],
      directiveField('TinySheetTrigger', '[wdSheetFor]', 'sheet', 'wdSheetFor'),
    ),
    ...declared('TinyCard', [], componentField('TinyCard', 'wd-card')),
    ...declared(
      'TinyCardFocus',
      ['card: TinyCard;'],
      directiveField('TinyCardFocus', '[wdCardFocus]', 'card', 'wdCardFocus'),
    ),
  ],
  SHEET_EXPORTED,
);

/** The sheet's package with its declaration file. */
const sheets = (): PackageSource => widgets(SHEET_LINES, SHEET_EXPORTED, SHEET_TYPES);

test('a component that draws only when opened is opened by the first directive whose input takes it', () => {
  // The trigger's input is declared as an interface the sheet implements.
  assert.deepEqual(standIn(sheets(), 'TinySheet'), {
    ...alone('<wd-sheet'),
    trigger: { name: 'TinySheetTrigger', input: 'sheet' },
  });
  // The trigger stands as every other directive does.
  assert.deepEqual(standIn(sheets(), 'TinySheetTrigger'), {
    ...alone('<div wdSheetFor'),
    gives: { sheet: [' [wdSheetFor]="', '"'] },
  });
  // A component that draws where it stands needs no trigger, even one a directive takes.
  assert.deepEqual(standIn(sheets(), 'TinyCard'), alone('<wd-card'));
});

/** The names the clock's package exports. */
const CLOCK_EXPORTED = ['TinyClock', 'TinyClockToggle', 'TinyClockField'];

test('an input declared as a base of the class takes it too, and a component is no trigger', () => {
  // The toggle is a component whose input takes the clock itself: it comes first, yet a person
  // opens the clock through the field, the directive.
  const source = widgets(
    [
      'class TinyClockBase {}',
      declaration(
        'class TinyClock extends TinyClockBase',
        'Component',
        drawn('wd-clock', parts('wd-clock__list')),
      ),
      declaration('class TinyClockToggle', 'Component', [
        ...drawn('button[wdClockToggle]', '<ng-content></ng-content>'),
        'inputs: { clock: "for" }',
      ]),
      declaration('class TinyClockField', 'Directive', [
        'selector: "input[wdClockFor]"',
        'inputs: { clock: { classPropertyName: "clock", publicName: "wdClockFor", isSignal: true, isRequired: true, transformFunction: null } }',
      ]),
    ],
    CLOCK_EXPORTED,
    typesOf(
      [
        'declare class TinyClockBase<D> {',
        '    readonly value: D | null;',
        '}',
        ...declared(
          'TinyClock<D> extends TinyClockBase<D>',
          [],
          componentField('TinyClock<unknown>', 'wd-clock'),
        ),
        ...declared(
          'TinyClockToggle<D>',
          ['readonly clock: InputSignal<TinyClock<D>>;'],
          componentField('TinyClockToggle<unknown>', 'button[wdClockToggle]'),
        ),
        ...declared(
          'TinyClockField<D>',
          ['readonly clock: InputSignal<TinyClockBase<D>>;'],
          directiveField('TinyClockField<unknown>', 'input[wdClockFor]', 'clock', 'wdClockFor'),
        ),
      ],
      CLOCK_EXPORTED,
    ),
  );
  assert.deepEqual(standIn(source, 'TinyClock'), {
    ...alone('<wd-clock'),
    trigger: { name: 'TinyClockField', input: 'clock' },
  });
});

/** A step that draws only when opened, and a field whose input takes a matcher. */
const STEP_LINES = [
  declaration('class TinyStep', 'Component', drawn('wd-step', parts('wd-step__body'))),
  declaration('class TinyField', 'Directive', [
    'selector: "input[wdField]"',
    'inputs: { matcher: "wdFieldMatcher" }',
  ]),
];
const STEP_EXPORTED = ['TinyStep', 'TinyField'];
/** The step implements the matcher, and the field's input is declared as a matcher. */
const STEP_DECLARED = [
  ...declared(
    'TinyStep implements TinyMatcher',
    ['isWrong(): boolean;'],
    componentField('TinyStep', 'wd-step'),
  ),
  ...declared(
    'TinyField',
    ['matcher: TinyMatcher;'],
    directiveField('TinyField', 'input[wdField]', 'matcher', 'wdFieldMatcher'),
  ),
];
/** The matcher: a class whose shape a component may borrow. */
const MATCHER = ['declare class TinyMatcher {', '    isWrong(): boolean;', '}'];

test('a class the component implements does not take it: the component borrows its shape, and is none of it', () => {
  // The field's input takes a matcher, a class the step implements. Yet the field opens no step:
  // the step has no trigger, and draws its parts where it stands.
  const types = typesOf([...MATCHER, ...STEP_DECLARED], STEP_EXPORTED);
  const source = widgets(STEP_LINES, STEP_EXPORTED, types);
  assert.deepEqual(standIn(source, 'TinyStep'), { ...alone('<wd-step'), trigger: null });
});

test('a type one declaration file declares as a class and another as an interface over it is a class', () => {
  // As a bundler writes the files: the entry point's names the matcher as an interface over the
  // class it imports, and another entry point's declares the class.
  const types = typesOf(
    [
      "import { TinyMatcher as TinyMatcher$1 } from './matcher.js';",
      'interface TinyMatcher extends TinyMatcher$1 {',
      '}',
      ...STEP_DECLARED,
    ],
    STEP_EXPORTED,
  );
  const entry = widgets(STEP_LINES, STEP_EXPORTED, types);
  const entries = {
    '.': { types: `./${TYPES}`, default: `./${MODULE}` },
    './matcher': { types: './types/matcher.d.ts' },
  };
  const manifest = JSON.stringify({ name: NAME, version: '1.0.0', exports: entries });
  const matcher = typesOf(MATCHER, ['TinyMatcher']);
  const source: PackageSource = {
    ...entry,
    read: (path) => {
      if (path === 'package.json') return manifest;
      return path === 'types/matcher.d.ts' ? matcher : entry.read(path);
    },
  };
  assert.deepEqual(standIn(source, 'TinyStep'), { ...alone('<wd-step'), trigger: null });
});

/** A tip that draws only when opened, and a directive whose input is a text. */
const TIP_LINES = [
  declaration('class TinyTip', 'Component', drawn('wd-tip', parts('wd-tip__bubble'))),
  declaration('class TinyTipText', 'Directive', [
    'selector: "[wdTipText]"',
    'inputs: { text: "wdTipText" }',
  ]),
];
const TIP_EXPORTED = ['TinyTip', 'TinyTipText'];
const TIP_TYPES = typesOf(
  [
    ...declared('TinyTip', [], componentField('TinyTip', 'wd-tip')),
    ...declared(
      'TinyTipText',
      ['text: string;'],
      directiveField('TinyTipText', '[wdTipText]', 'text', 'wdTipText'),
    ),
  ],
  TIP_EXPORTED,
);

test('a component that draws only when opened and that no directive takes has no trigger, and draws its parts where it stands', () => {
  const tip = componentIn(irOfPackage(widgets(TIP_LINES, TIP_EXPORTED, TIP_TYPES)), 'TinyTip');
  assert.deepEqual(tip.stand, { ...alone('<wd-tip'), trigger: null });
  // No open state: the panel is drawn at rest, as the template's one part.
  assert.deepEqual(tip.props, []);
  assert.deepEqual(
    tip.template.map((node) => node.kind),
    ['element'],
  );
});

/** The names the drawer's package exports. */
const DRAWER_EXPORTED = ['TinyDrawer', 'TinyDrawerTrigger'];

test('a component with a prop named as the open state has no trigger, and draws its parts where it stands', () => {
  // A directive's input takes the drawer, but the drawer already has an input named as the open
  // state: the prop stays the package's own.
  const source = widgets(
    [
      declaration('class TinyDrawer', 'Component', [
        ...drawn('wd-drawer', parts('wd-drawer__panel')),
        'inputs: { open: "open" }',
      ]),
      declaration('class TinyDrawerTrigger', 'Directive', [
        'selector: "[wdDrawerFor]"',
        'inputs: { drawer: "wdDrawerFor" }',
      ]),
    ],
    DRAWER_EXPORTED,
    typesOf(
      [
        ...declared('TinyDrawer', ['open: boolean;'], componentField('TinyDrawer', 'wd-drawer')),
        ...declared(
          'TinyDrawerTrigger',
          ['drawer: TinyDrawer;'],
          directiveField('TinyDrawerTrigger', '[wdDrawerFor]', 'drawer', 'wdDrawerFor'),
        ),
      ],
      DRAWER_EXPORTED,
    ),
  );
  const drawer = componentIn(irOfPackage(source), 'TinyDrawer');
  assert.equal(drawer.stand.trigger, null);
  assert.deepEqual(
    drawer.props.map((prop) => prop.name),
    ['open'],
  );
  assert.deepEqual(
    drawer.template.map((node) => node.kind),
    ['element'],
  );
});

test('a package whose manifest names no declaration file opens nothing', () => {
  const source = widgets(SHEET_LINES, SHEET_EXPORTED);
  assert.deepEqual(standIn(source, 'TinySheet'), { ...alone('<wd-sheet'), trigger: null });
});

test('a component a directive opens has an open state: a boolean prop first, no input of the package, that draws its parts', () => {
  const sheet = componentIn(irOfPackage(sheets()), 'TinySheet');
  const [first, ...others] = sheet.props;
  assert.deepEqual(first, { name: 'open', source: 'open', kind: 'boolean', initial: 'false' });
  assert.deepEqual(others, []);
  // The run never binds it: the trigger opens the package's own component.
  assert.equal(Object.hasOwn(sheet.stand.gives, 'open'), false);
  // Its parts are those drawn where it stands when nothing opens it, drawn only when it is open.
  const placed: IrNode[] = componentIn(
    irOfPackage(widgets(SHEET_LINES, SHEET_EXPORTED)),
    'TinySheet',
  ).template;
  assert.ok(placed.length > 0);
  assert.deepEqual(sheet.template, [
    {
      kind: 'if',
      branches: [{ test: { kind: 'read', from: 'prop', name: 'open' }, children: placed }],
    },
  ]);
});
