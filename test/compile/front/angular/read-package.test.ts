// The Angular front end's reading of a package's declarations as text: what a class member is when
// the component stands alone (rules 2, 4, 8 and 9), what a class inherits from a base class of
// another package, which inputs and outputs it keeps, what the entry points offer, and that reading
// a declaration runs none of its code.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type Declared,
  readPackage,
} from '../../../../src/compile/domain/front/angular/read-package.ts';
import { HOST_TAG } from '../../../../src/compile/domain/ir.ts';
import type { PackageSource } from '../../../../src/compile/ports/source.ts';
import { folderSource, TINY, TINY_BASE } from '../../helpers/folder-source.ts';
import { declaration, drawn, modulesOf, packageOf } from '../../helpers/inline-package.ts';

const tiny = readPackage(folderSource(TINY), [folderSource(TINY_BASE)]);

function declared(className: string, from = tiny): Declared {
  const found = from.declared.find((one) => one.className === className);
  assert.ok(found, `${className} is declared`);
  return found;
}

/** A package of one module, `fesm2022/<name>.mjs`, whose text is `module`. */
const inline = (name: string, module: string): PackageSource =>
  modulesOf(name, { [`${name}.mjs`]: module });

/** The text of one component declaration of the class `type`; `extra` is one more line of it. */
const declare = (type: string, extra = ''): string =>
  [
    'class Holder {',
    '  static ɵcmp = i0.ɵɵngDeclareComponent({',
    '    minVersion: "14.0.0",',
    `    type: ${type},`,
    '    selector: "holder-one",',
    extra,
    '    template: "<b></b>",',
    '    isInline: true,',
    '    encapsulation: i0.ViewEncapsulation.None',
    '  });',
    '}',
  ].join('\n');

test("a field set once from the element's tag reads the tag", () => {
  assert.deepEqual(declared('TinyLink').returns._isAnchor, {
    expression: `${HOST_TAG} === 'a'`,
    call: false,
  });
});

test('a field others change is a state at its rest', () => {
  const menu = declared('TinyMenu');
  assert.equal(menu.states._open, 'false');
  assert.equal(menu.constants._open, undefined);
});

test("a signal's first argument is its rest", () => {
  assert.equal(declared('TinyField').states._focused, 'false');
});

test('a field nothing sets or queries is an unset state', () => {
  const tab = declared('TinyTab');
  assert.equal(tab.states._activeId, 'null');
  assert.equal(tab.states._body, undefined);
});

test('a field the first hook sets before the first draw is no state at its first value, and one a later hook sets is', () => {
  // The framework calls `ngOnInit` once before the first draw, as it does the constructor;
  // `ngAfterViewInit` runs after it.
  const module = [
    declaration(
      'class TinyEarly',
      'Component',
      drawn('wd-early', '<span class="wd-early"></span>'),
      [
        '_early = false;',
        '_late = false;',
        'ngOnInit() {',
        '  this._early = this.compute();',
        '}',
        'ngAfterViewInit() {',
        '  this._late = this.compute();',
        '}',
      ],
    ),
    'export { TinyEarly };',
    '',
  ].join('\n');
  const early = declared('TinyEarly', readPackage(inline('wd-early', module), []));
  assert.equal(early.states._early, undefined);
  assert.equal(early.constants._early, undefined);
  assert.equal(early.states._late, 'false');
});

test('inputs a class inherits from a base are its inputs', () => {
  const kinds = (one: Declared) => one.inputs.map(({ name, kind }) => ({ name, kind }));
  assert.deepEqual(kinds(declared('TinyCard')), [
    { name: 'elevation', kind: 'number' },
    { name: 'outlined', kind: 'boolean' },
    { name: 'title', kind: 'string' },
  ]);
  const alone = readPackage(folderSource(TINY), []);
  assert.deepEqual(kinds(declared('TinyCard', alone)), [{ name: 'title', kind: 'string' }]);
});

test('a class inherits from the nearest declared one through classes that have no declaration', () => {
  const branch = [
    declaration(
      'class TinyBranch',
      'Directive',
      ['selector: "[wdBranch]"', 'inputs: { level: "level" }'],
      ['_plant = inject(TinyPlant);'],
    ),
    'export { TinyBranch };',
    '',
  ].join('\n');
  const twig = [
    "import { TinyBranch } from '@tiny/branch';",
    'var TinyTwigBase = class extends TinyBranch {',
    '  _bent = true;',
    '};',
    'class TinyTwigShape extends TinyTwigBase {}',
    // One that reaches no declared class gives nothing.
    'class TinyBare extends TinyNothing {}',
    declaration('class TinyTwig extends TinyTwigShape', 'Component', drawn('wd-twig', '<b></b>')),
    declaration('class TinyLeaf extends TinyBare', 'Component', drawn('wd-leaf', '<b></b>')),
    'export { TinyLeaf, TinyTwig };',
    '',
  ].join('\n');
  const found = readPackage(inline('twig', twig), [inline('branch', branch)]);
  const one = declared('TinyTwig', found);
  // Failed while a base with no declaration ended the chain: neither the input nor what the base
  // injects was read, so nothing said where the class must stand.
  assert.deepEqual(
    one.inputs.map(({ name }) => name),
    ['level'],
  );
  assert.match(one.bodies.join('\n'), /_bent = true;[\s\S]*_plant = inject\(TinyPlant\);/);
  assert.equal(declared('TinyLeaf', found).bodies.length, 1);
});

test('reading a declaration runs none of its code, and the declaration is still read', () => {
  // A value that would set a flag on the real global object if it ran.
  const module = [
    'class Loose {',
    '  static ɵcmp = i0.ɵɵngDeclareComponent({',
    '    minVersion: "14.0.0",',
    '    version: "22.0.0",',
    '    type: Loose,',
    '    selector: "loose-one",',
    '    host: {',
    '      attributes: {',
    '        role: ({}).constructor.constructor("globalThis.kitvasDeclarationRan = true")()',
    '      }',
    '    },',
    '    template: "<b class=\\"loose\\">x</b>",',
    '    isInline: true,',
    '    encapsulation: i0.ViewEncapsulation.None',
    '  });',
    '}',
    'export { Loose };',
    '',
  ].join('\n');
  const found = declared('Loose', readPackage(inline('loose', module), []));
  assert.equal('kitvasDeclarationRan' in globalThis, false);
  assert.equal(found.selector, 'loose-one');
  assert.equal(found.template, '<b class="loose">x</b>');
  assert.equal(found.scoping, 'none');
  assert.equal(found.exported, true);
  assert.deepEqual(found.host.attributes, {});
});

test("an input's first value is read from the field or the constructor, never from a method", () => {
  const dial = declared('TinyDial');
  const first = (name: string) => dial.inputs.find((input) => input.name === name)?.initial;
  // `size` is set to 'large' by a method (a lifecycle hook sets it too late for the first draw).
  assert.equal(first('size'), null);
  // `shape` is set by the constructor to `inject(...).shape || 'round'`: the last literal.
  assert.equal(first('shape'), "'round'");
});

test("a signal input's transform in its own call gives its kind", () => {
  const signal = (name: string): string =>
    `${name}: { classPropertyName: "${name}", publicName: "${name}", isSignal: true, isRequired: false, transformFunction: null }`;
  const module = [
    "import * as i0 from '@angular/core';",
    declaration(
      'class TinyFlag',
      'Component',
      [
        ...drawn('wd-flag', '<i></i>'),
        `inputs: { ${['on', 'count', 'label'].map(signal).join(', ')} }`,
      ],
      [
        'on = input(void 0, {',
        '    ...ngDevMode ? { debugName: "on" } : {},',
        '    transform: booleanAttribute',
        '  });',
        'count = input.required({ transform: numberAttribute });',
        'label = input(...ngDevMode ? [void 0, { debugName: "label" }] : []);',
      ],
    ),
    'export { TinyFlag };',
  ].join('\n');
  const flag = declared('TinyFlag', readPackage(inline('tiny-flag', module), []));
  // Failed while only the declaration's transform was read: a signal input's is null there.
  assert.deepEqual(
    flag.inputs.map(({ name, kind }) => [name, kind]),
    [
      ['on', 'boolean'],
      ['count', 'number'],
      ['label', 'unknown'],
    ],
  );
});

test('a member that only returns is folded', () => {
  // What a member that reads `Math` or a constant of the module folds to: `names.test.ts`.
  const { _big, _tone } = declared('TinyDial').returns;
  assert.deepEqual(
    { _big, _tone },
    {
      _big: { expression: '(this.radius > 5)', call: false },
      _tone: { expression: "(this.size === 'large') ? ('L') : ('S')", call: true },
    },
  );
});

test('the folded members read the same with CRLF line ends', () => {
  const lf = folderSource(TINY);
  const crlf: PackageSource = { ...lf, read: (path) => lf.read(path)?.replace(/\n/g, '\r\n') };
  const found = readPackage(crlf, [folderSource(TINY_BASE)]);
  assert.deepEqual(declared('TinyDial', found).returns, declared('TinyDial').returns);
});

test('a package compiled with tabs is read as one compiled with spaces', () => {
  const spaces = folderSource(TINY);
  const tabs: PackageSource = {
    ...spaces,
    read: (path) =>
      spaces.read(path)?.replace(/^(?: {2})+/gm, (lead) => '\t'.repeat(lead.length / 2)),
  };
  const found = readPackage(tabs, [folderSource(TINY_BASE)]);
  // Failed while a class's members were read at two spaces only: one written with tabs had none.
  assert.deepEqual(found.declared, tiny.declared);
});

test('a declaration whose type is no identifier is not kept', () => {
  const module = [declare('Good'), declare('../page'), 'export { Good };'].join('\n');
  const found = readPackage(inline('named', module), []);
  assert.deepEqual(
    found.declared.map((one) => one.className),
    ['Good'],
  );
});

test('a name of the package that is no valid pattern is read as text', () => {
  // `x ** y` is a type no class has; the input's name holds a bracket.
  const module = [
    declare('x ** y'),
    declare('Good', '    inputs: { "a(b": "ab" },'),
    'export { Good };',
  ].join('\n');
  const found = readPackage(inline('odd', module), []);
  assert.deepEqual(
    found.declared.map((one) => one.className),
    ['Good'],
  );
  // The input's name is no identifier, so it is left out; reading it throws nothing.
  assert.deepEqual(
    found.declared[0]?.inputs.map((input) => input.name),
    [],
  );
});

const NAMED = packageOf(
  'wd-named',
  [
    declaration('class TinyNamed', 'Component', [
      ...drawn('wd-named', '<span class="wd-named"></span>'),
      'inputs: { "a b": "ab", ariaLabel: ["aria-label", "ariaLabel"], size: "size" }',
      'outputs: { toggled: "toggle now", itemChange: "item-change", changed: "changed" }',
    ]),
  ],
  ['TinyNamed'],
);

test('an input or an output whose name cannot stand in code is left out', () => {
  // An input's member `a b`, and an output whose name holds a space, would end as a prop no code
  // can name.
  const named = declared('TinyNamed', readPackage(NAMED, []));
  assert.deepEqual(
    named.inputs.map((input) => input.name),
    ['ariaLabel', 'size'],
  );
  assert.deepEqual(
    named.outputs.map((output) => output.source),
    ['item-change', 'changed'],
  );
});

test('an input whose public name has a dash, and an output named with a dash, are kept', () => {
  const named = declared('TinyNamed', readPackage(NAMED, []));
  assert.equal(named.inputs.find((input) => input.name === 'ariaLabel')?.source, 'aria-label');
  assert.ok(named.outputs.some((output) => output.source === 'item-change'));
});

/** An entry point that re-exports two classes of a chunk under their names, and a local alias. */
const CHIPS = modulesOf('wd-chips', {
  'wd-chips.mjs': [
    "export { a as TinyChip, b as TinyChipSet } from './_wd-chips-chunk.mjs';",
    declaration(
      'class TinyInner',
      'Component',
      drawn('wd-inner', '<span class="wd-inner"></span>'),
    ),
    'export { TinyInner as TinyOuter };',
    '',
  ].join('\n'),
  '_wd-chips-chunk.mjs': [
    declaration(
      'class TinyChip',
      'Component',
      drawn('wd-chip', '<span class="wd-chip"><ng-content></ng-content></span>'),
    ),
    declaration(
      'class TinyChipSet',
      'Component',
      drawn('wd-chip-set', '<div class="wd-chip-set"><ng-content></ng-content></div>'),
    ),
    declaration(
      'class TinyHidden',
      'Component',
      drawn('wd-hidden', '<span class="wd-hidden"></span>'),
    ),
    'export { TinyChip as a, TinyChipSet as b, TinyHidden as c };',
    '',
  ].join('\n'),
});

test('a class an entry point re-exports from a chunk under another name is offered', () => {
  const chips = readPackage(CHIPS, []);
  assert.equal(declared('TinyChip', chips).exported, true);
  assert.equal(declared('TinyChipSet', chips).exported, true);
});

test('a local export under another name offers its class, and what only a chunk exports is not offered', () => {
  const chips = readPackage(CHIPS, []);
  assert.equal(declared('TinyInner', chips).exported, true);
  assert.equal(declared('TinyHidden', chips).exported, false);
});
