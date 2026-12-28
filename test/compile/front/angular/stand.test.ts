// The Angular front end's reading of how the source's own markup stands a component, for a run of
// the real package: the opening tag its selector needs, the binding that gives each input, the part
// of the package it must stand in, and the entry point that offers it. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import type { PackageSource } from '../../../../src/compile/ports/source.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  modulesOf,
} from '../../helpers/inline-package.ts';

const NAME = '@tiny/widgets';
/** The manifest's entry of the package's main module. */
const MAIN = { '.': { types: './index.d.ts', default: './fesm2022/tiny-widgets.mjs' } };

/** `@tiny/widgets` with these modules under `fesm2022/`, and `exports` in its manifest. */
function widgets(
  modules: Record<string, string>,
  exports: Record<string, unknown> = MAIN,
): PackageSource {
  const source = modulesOf(NAME, modules);
  const manifest = JSON.stringify({ name: NAME, version: '1.0.0', exports });
  return { ...source, read: (path) => (path === 'package.json' ? manifest : source.read(path)) };
}

/** A module's text: `lines`, then the export line of `exported`. */
const moduleText = (lines: string[], exported: string[]): string =>
  [...lines, `export { ${exported.join(', ')} };`, ''].join('\n');

/** `@tiny/widgets` of its main module alone, which holds `lines` and exports `exported`. */
const mainOnly = (lines: string[], exported: string[]): PackageSource =>
  widgets({ 'tiny-widgets.mjs': moduleText(lines, exported) });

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

/** A class's factory that hands its constructor `deps`, as the source's build writes it. */
const factory = (type: string, deps: string): string =>
  `static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "22.0.0", ngImport: i0, type: ${type}, deps: [${deps}], target: i0.ɵɵFactoryTarget.Component });`;

// Failed while a component's element had only what its own class declares: the run stood it without
// the directive its tag matches, and neither side wore that directive's classes.
test('a directive the tag of a component alone matches stands on its element, in the copy and in the run; one that asks for more of it does not', () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration('class TinyGhost', 'Directive', [
      'selector: "wd-ghost"',
      'inputs: { lively: "lively" }',
      'host: { classAttribute: "wd-ghost-in", properties: { "class.wd-ghost-lively": "lively" } }',
    ]),
    declaration('class TinyGhostEdge', 'Directive', [
      'selector: "wd-ghost[wdEdge]"',
      'host: { classAttribute: "wd-ghost-edge" }',
    ]),
    declaration(
      'class TinyGhostKey',
      'Component',
      drawn('wd-ghost[kind="key"]', '<span class="wd-ghost-key"></span>'),
    ),
  ];
  const ir = irOfPackage(mainOnly(lines, ['TinyGhost', 'TinyGhostEdge', 'TinyGhostKey']));
  const { host } = componentIn(ir, 'TinyGhostKey');
  assert.deepEqual(host.classes, ['wd-ghost-in']);
  assert.deepEqual(host.directives, { TinyGhost: {} });
  const [first] = componentOf(describeIr(ir, noValues), 'TinyGhostKey').examples;
  assert.deepEqual(
    first?.mount.imports.map((one) => one.name),
    ['TinyGhostKey', 'TinyGhost'],
  );
  assert.match(first?.original ?? '', /^<wd-ghost [^>]*class="wd-ghost-in"/);
});

/** A component of its own tag that takes content, with a class of its own. */
const takesContent = (type: string, tag: string, more: string[] = []): string =>
  declaration(`class ${type}`, 'Component', [
    ...drawn(tag, `<div class="${tag}"><ng-content></ng-content></div>`),
    ...more,
  ]);

test('a selector with a tag and an attribute opens as its tag with the attribute', () => {
  const source = mainOnly(
    [
      declaration(
        'class TinyPress',
        'Component',
        drawn('button[wdPress]', '<ng-content></ng-content>'),
      ),
    ],
    ['TinyPress'],
  );
  assert.deepEqual(standIn(source, 'TinyPress'), alone('<button wdPress'));
});

test('an attribute that is an input with a default text opens with that text, one with no text with none', () => {
  const directive = declaration(
    'class TinyExtra',
    'Directive',
    [
      'selector: "[wdExtra][wdMark]"',
      'inputs: { side: "wdExtra", mark: "wdMark", plain: "plain" }',
    ],
    ['side = "end";', 'mark = "";', 'plain = "none";'],
  );
  // Failed while the attribute stood alone: the framework gives the input an empty text for it, and
  // the package drew nothing at the side it names, where a copy at rest stands at the default one.
  assert.deepEqual(standIn(mainOnly([directive], ['TinyExtra']), 'TinyExtra').opens, [
    '<div wdExtra="end" wdMark',
  ]);
});

test('a selector with two tags has one opening for each', () => {
  const source = mainOnly(
    [
      declaration(
        'class TinyPill',
        'Component',
        drawn('wd-pill, a[wdPill]', '<span class="wd-pill"><ng-content></ng-content></span>'),
      ),
    ],
    ['TinyPill'],
  );
  assert.deepEqual(standIn(source, 'TinyPill'), alone('<wd-pill', '<a wdPill'));
});

test('a selector with no tag stands on a div', () => {
  const source = mainOnly(
    [
      declaration('class TinyLift', 'Directive', ['selector: "[wdLift]"']),
      declaration('class TinyShade', 'Directive', ['selector: ".wd-shade"']),
    ],
    ['TinyLift', 'TinyShade'],
  );
  assert.deepEqual(standIn(source, 'TinyLift'), alone('<div wdLift'));
  assert.deepEqual(standIn(source, 'TinyShade'), alone('<div class="wd-shade"'));
});

test('an input with a public name is given under that name', () => {
  const source = mainOnly(
    [
      declaration('class TinyTone', 'Component', [
        ...drawn('wd-tone', '<span class="wd-tone"><ng-content></ng-content></span>'),
        'inputs: { _tone: "tone", size: { classPropertyName: "size", publicName: "tinySize", isSignal: true, isRequired: false, transformFunction: null } }',
      ]),
    ],
    ['TinyTone'],
  );
  assert.deepEqual(standIn(source, 'TinyTone'), {
    from: NAME,
    opens: ['<wd-tone'],
    gives: { _tone: [' [tone]="', '"'], size: [' [tinySize]="', '"'] },
    inside: null,
  });
});

/**
 * A tab group, a tab whose field takes the group as `taken` says, and a label whose constructor
 * takes it as `dep` says; each tab also takes a class that is no component.
 */
const tabs = (taken: string, dep: string): PackageSource =>
  mainOnly(
    [
      'class TinyFocusMonitor {}',
      takesContent('TinyTabGroup', 'wd-tab-group'),
      declaration(
        'class TinyTab',
        'Component',
        drawn('wd-tab', '<span class="wd-tab"><ng-content></ng-content></span>'),
        ['_focus = inject(TinyFocusMonitor);', `_group = ${taken};`],
      ),
      declaration(
        'class TinyTabLabel',
        'Component',
        drawn('wd-tab-label', '<b class="wd-tab-label"><ng-content></ng-content></b>'),
        [
          'constructor(_focus, _group) {',
          '  this._focus = _focus;',
          '  this._group = _group;',
          '}',
          factory('TinyTabLabel', `{ token: TinyFocusMonitor }, ${dep}`),
        ],
      ),
    ],
    ['TinyTabGroup', 'TinyTab', 'TinyTabLabel'],
  );

test("a component that takes another component's class stands in it", () => {
  const source = tabs('inject(TinyTabGroup)', '{ token: TinyTabGroup }');
  assert.deepEqual(standIn(source, 'TinyTab'), { ...alone('<wd-tab'), inside: 'TinyTabGroup' });
  assert.deepEqual(standIn(source, 'TinyTabLabel'), {
    ...alone('<wd-tab-label'),
    inside: 'TinyTabGroup',
  });
  assert.deepEqual(standIn(source, 'TinyTabGroup'), alone('<wd-tab-group'));
});

/** The providers entry of a component that gives `token` as itself. */
const giving = (token: string, type: string): string =>
  `providers: [{ provide: ${token}, useExisting: ${type} }]`;

test('a component that takes a token two components give stands in the first that takes content', () => {
  // The first that gives TINY_GROUP takes no content; both that give TINY_SECTION take it.
  const source = mainOnly(
    [
      "const TINY_GROUP = new InjectionToken('TinyGroup');",
      "const TINY_SECTION = new InjectionToken('TinySection');",
      declaration('class TinyList', 'Component', [
        ...drawn('wd-list', '<ul class="wd-list"></ul>'),
        giving('TINY_GROUP', 'TinyList'),
      ]),
      takesContent('TinyNav', 'wd-nav', [giving('TINY_GROUP', 'TinyNav')]),
      takesContent('TinyPanel', 'wd-panel', [giving('TINY_SECTION', 'TinyPanel')]),
      takesContent('TinySheet', 'wd-sheet', [giving('TINY_SECTION', 'TinySheet')]),
      declaration('class TinyLink', 'Component', drawn('a[wdLink]', '<ng-content></ng-content>'), [
        '_group = inject(TINY_GROUP);',
      ]),
      declaration(
        'class TinyHeading',
        'Component',
        drawn('h2[wdHeading]', '<ng-content></ng-content>'),
        ['_section = inject(TINY_SECTION);'],
      ),
    ],
    ['TinyList', 'TinyNav', 'TinyPanel', 'TinySheet', 'TinyLink', 'TinyHeading'],
  );
  assert.deepEqual(standIn(source, 'TinyLink'), { ...alone('<a wdLink'), inside: 'TinyNav' });
  assert.deepEqual(standIn(source, 'TinyHeading'), {
    ...alone('<h2 wdHeading'),
    inside: 'TinyPanel',
  });
});

test('a part that takes what a panel gives, and the panel what a list gives, stands in the panel, which stands in the list', () => {
  // Each provides its own sheet and takes a marker from its own element only: neither is a parent.
  const own = '_marker = inject(TinyMarker, { self: true });';
  const source = mainOnly(
    [
      "const TINY_LIST = new InjectionToken('TinyList');",
      "const TINY_PANEL = new InjectionToken('TinyPanel');",
      declaration('class TinyMarker', 'Directive', ['selector: "[wdMarker]"']),
      declaration(
        'class TinyList',
        'Component',
        [
          ...drawn('wd-list', '<ng-content></ng-content>'),
          'providers: [TinySheet, { provide: TINY_LIST, useExisting: TinyList }]',
        ],
        ['_sheet = inject(TinySheet);', own],
      ),
      declaration(
        'class TinyPanel',
        'Component',
        [
          ...drawn('wd-panel', '<ng-content></ng-content>'),
          'providers: [TinySheet, { provide: TINY_PANEL, useExisting: TinyPanel }]',
        ],
        ['_list = inject(TINY_LIST);', '_sheet = inject(TinySheet);', own],
      ),
      declaration('class TinyBody', 'Component', drawn('wd-body', '<ng-content></ng-content>'), [
        '_list = inject(TINY_LIST);',
        '_panel = inject(TINY_PANEL);',
        '_sheet = inject(TinySheet);',
        own,
      ]),
      declaration('class TinyTitle', 'Component', drawn('wd-title', '<ng-content></ng-content>'), [
        '_panel = inject(forwardRef(() => TinyPanel));',
      ]),
    ],
    ['TinyMarker', 'TinyList', 'TinyPanel', 'TinyBody', 'TinyTitle'],
  );
  // Failed while the first token's giver won (the list), a token taken from the part's own element
  // or provided by its own class named a parent, and a token wrapped in a forward reference was not
  // read.
  assert.deepEqual(standIn(source, 'TinyBody'), { ...alone('<wd-body'), inside: 'TinyPanel' });
  assert.deepEqual(standIn(source, 'TinyPanel'), { ...alone('<wd-panel'), inside: 'TinyList' });
  assert.deepEqual(standIn(source, 'TinyList'), alone('<wd-list'));
  assert.deepEqual(standIn(source, 'TinyTitle'), { ...alone('<wd-title'), inside: 'TinyPanel' });
});

test('an optional inject gives no part to stand in', () => {
  const source = tabs(
    'inject(TinyTabGroup, { optional: true })',
    '{ token: TinyTabGroup, optional: true }',
  );
  assert.deepEqual(standIn(source, 'TinyTab'), alone('<wd-tab'));
  assert.deepEqual(standIn(source, 'TinyTabLabel'), alone('<wd-tab-label'));
});

/** The manifest's entry of the module `fesm2022/<file>.mjs` as the entry point `./<path>`. */
const entry = (path: string, file: string): Record<string, unknown> => ({
  [`./${path}`]: { types: `./${path}/index.d.ts`, default: `./fesm2022/${file}.mjs` },
});

test("the module that offers a component is its entry point, and the package's entry points are listed sorted", () => {
  // The button's class is declared in a chunk the entry points share; `utils` declares none.
  const source = widgets(
    {
      'tiny-widgets.mjs': moduleText([takesContent('TinyCard', 'wd-card')], ['TinyCard']),
      '_tiny-widgets-chunk.mjs': moduleText(
        [
          declaration(
            'class TinyButton',
            'Component',
            drawn('button[wdButton]', '<ng-content></ng-content>'),
          ),
        ],
        ['TinyButton as a'],
      ),
      'tiny-widgets-button.mjs': "export { a as TinyButton } from './_tiny-widgets-chunk.mjs';\n",
      'tiny-widgets-chips.mjs': moduleText([takesContent('TinyChip', 'wd-chip')], ['TinyChip']),
      'tiny-widgets-utils.mjs': moduleText(
        ['function provideTinyIcons() {}'],
        ['provideTinyIcons'],
      ),
    },
    {
      ...entry('chips', 'tiny-widgets-chips'),
      './package.json': { default: './package.json' },
      ...MAIN,
      ...entry('utils', 'tiny-widgets-utils'),
      ...entry('button', 'tiny-widgets-button'),
    },
  );
  const ir = irOfPackage(source);
  assert.deepEqual(ir.entries, [NAME, `${NAME}/button`, `${NAME}/chips`, `${NAME}/utils`]);
  assert.equal(ir.technology, 'angular');
  assert.deepEqual(
    ['TinyCard', 'TinyButton', 'TinyChip'].map((name) => componentIn(ir, name).stand.from),
    [NAME, `${NAME}/button`, `${NAME}/chips`],
  );
});

test('an entry point the package marks for tests is not listed', () => {
  const source = widgets(
    {
      'tiny-widgets.mjs': moduleText([takesContent('TinyCard', 'wd-card')], ['TinyCard']),
      'tiny-widgets-testing.mjs': moduleText(['class TinyCardProbe {}'], ['TinyCardProbe']),
      'tiny-widgets-card-testing.mjs': moduleText(['class TinyCardLens {}'], ['TinyCardLens']),
    },
    {
      ...MAIN,
      ...entry('testing', 'tiny-widgets-testing'),
      ...entry('card/testing', 'tiny-widgets-card-testing'),
    },
  );
  assert.deepEqual(irOfPackage(source).entries, [NAME]);
});

test('a package whose manifest names no entry points is its own one entry point', () => {
  const source = modulesOf(NAME, {
    'tiny-widgets.mjs': moduleText([takesContent('TinyCard', 'wd-card')], ['TinyCard']),
  });
  const ir = irOfPackage(source);
  assert.deepEqual(ir.entries, [NAME]);
  assert.equal(componentIn(ir, 'TinyCard').stand.from, NAME);
});
