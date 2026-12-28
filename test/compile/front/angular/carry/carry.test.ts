// The package's own class code carried into the copies: which open members a class's code answers,
// and the files of that code, one per module of the package, beside the framework's stand-ins on
// the kit's runtime and what the root of every copy gives. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { angularPackage } from '../../../../../src/compile/domain/front/angular/front.ts';
import type { IrNode } from '../../../../../src/compile/domain/ir.ts';
import {
  DIAL,
  GRID,
  PAD,
  RAIL,
  SASH,
  STEPPER,
  STEPPER_EXPORTS,
  STEPPER_LINES,
  STEPPER_MODULE,
  VIEWS,
} from '../../../helpers/carried-package.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  modulesOf,
  packageOf,
} from '../../../helpers/inline-package.ts';
import { parser } from '../../../helpers/tiny-ir.ts';

const IR = irOfPackage(STEPPER);

/** The text of a carried file of the IR, which must be there. */
function carriedFile(path: string): string {
  const found = IR.carried?.find((file) => file.path === path);
  assert.ok(found, `${path} is carried`);
  return found.text;
}

test("the open members a class's own code answers are carried; one that reads a package not installed beside it, or a field no code of its class sets, is not", () => {
  const stepper = componentIn(IR, 'TinyStepper');
  const open = new Set(stepper.open.map((entry) => entry.name));
  for (const name of ['_label', '_count', '_ticks', '_far', '_pending'])
    assert.ok(open.has(name), `${name} is open`);
  assert.deepEqual([...(stepper.carried?.members ?? [])].sort(), ['_count', '_label', '_ticks']);
  assert.deepEqual(componentIn(IR, 'TinyBadge').carried?.members, ['_text']);
  assert.match(
    stepper.carried?.text ?? '',
    /^import \{ TinyStepper as Made \} from '\.\/carried\/wd-stepper\/fesm2022\/wd-stepper\.js';$/m,
  );
});

test('a member that reads a field something outside its class fills, however far, is not carried; one that reads an input is', () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration(
      'class TinyRange',
      'Component',
      [
        ...drawn(
          'wd-range',
          '<span class="wd-range-gap" [class.wd-range-hidden]="_hidden()">{{ _named() }}</span>',
        ),
        'inputs: { gap: "gap" }',
      ],
      [
        'gap;',
        '_start;',
        'get empty() {',
        '  return this._start ? this._start.isEmpty() : false;',
        '}',
        '_hidden() {',
        '  const empty = this.empty;',
        '  return empty;',
        '}',
        '_named() {',
        '  const gap = this.gap;',
        "  return gap + '!';",
        '}',
      ],
    ),
  ];
  const range = componentIn(irOfPackage(packageOf('wd-range', lines, ['TinyRange'])), 'TinyRange');
  const open = new Set(range.open.map((entry) => entry.name));
  for (const name of ['_hidden', '_named']) assert.ok(open.has(name), `${name} is open`);
  assert.deepEqual(range.carried?.members, ['_named']);
});

test("a member made with the framework's linked signal is carried, in its function form and its object form", () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { input, linkedSignal } from '@tiny/core';",
    declaration(
      'class TinyCounter',
      'Component',
      [
        ...drawn('wd-counter', '<i class="wd-counter-mark" [attr.data-i]="_index()"></i>'),
        'inputs: { start: { classPropertyName: "start", publicName: "start", isSignal: true, isRequired: false, transformFunction: null } }',
      ],
      ['start = input(0);', '_index = linkedSignal(() => this.start());'],
    ),
    declaration(
      'class TinyCycle',
      'Component',
      [
        ...drawn(
          'wd-cycle',
          '@for (item of [1, 2]; track item; let i = $index) {<i [class.wd-cycle-on]="_cur() === i"></i>}',
        ),
        'inputs: { start: { classPropertyName: "start", publicName: "start", isSignal: true, isRequired: false, transformFunction: null } }',
      ],
      [
        'start = input(0);',
        '_cur = linkedSignal({ source: () => this.start(), computation: (value) => value + 1 });',
      ],
    ),
  ];
  const ir = irOfPackage(packageOf('wd-counter', lines, ['TinyCounter', 'TinyCycle']));
  for (const [name, member] of [
    ['TinyCounter', '_index'],
    ['TinyCycle', '_cur'],
  ] as const) {
    const part = componentIn(ir, name);
    assert.ok(part.carried?.members.includes(member), `${member} is carried`);
  }
});

test('a handler of an event is carried though it reads, however far, a field nothing fills; a member the template draws from that reads it is not', () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration(
      'class TinyLatch',
      'Component',
      [...drawn('wd-latch', '<b class="wd-latch-body" (wdDone)="finish()">{{ label() }}</b>')],
      [
        'kept;',
        '_seen = {};',
        'finish() {',
        '  this.reset();',
        '}',
        'reset() {',
        '  this._seen = this.kept ? { ...this.kept } : {};',
        '}',
        'label() {',
        "  const shown = this.kept ?? 'x';",
        '  return shown;',
        '}',
      ],
    ),
  ];
  const latch = componentIn(irOfPackage(packageOf('wd-latch', lines, ['TinyLatch'])), 'TinyLatch');
  const open = new Set(latch.open.map((entry) => entry.name));
  for (const name of ['finish', 'label']) assert.ok(open.has(name), `${name} is open`);
  assert.deepEqual(latch.carried?.members, ['finish']);
});

test('a host listener whose handler reads a field nothing fills, through a getter, is carried', () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration(
      'class TinyKeyed',
      'Component',
      [
        ...drawn('wd-keyed', '<i class="wd-keyed-mark"></i>'),
        'host: { listeners: { "keydown": "onKey($event)" } }',
      ],
      [
        'kept;',
        'get current() {',
        '  return this.kept ? this.kept.id : null;',
        '}',
        'onKey(event) {',
        '  return this.current;',
        '}',
      ],
    ),
  ];
  const keyed = componentIn(irOfPackage(packageOf('wd-keyed', lines, ['TinyKeyed'])), 'TinyKeyed');
  assert.deepEqual(keyed.carried?.members, ['onKey']);
});

test('a member that reads an input bound under another name or an aria-named one is carried; a real outside field still keeps its reader open', () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration(
      'class TinyDock',
      'Component',
      [
        ...drawn(
          'wd-dock',
          '<span class="wd-dock">{{ _target() }}{{ _caption() }}{{ _held() }}</span>',
        ),
        'inputs: { target: ["wdDockTarget", "target"], ariaLabel: ["aria-label", "ariaLabel"] }',
      ],
      [
        'target;',
        'ariaLabel;',
        '_start;',
        '_target() {',
        '  const target = this.target;',
        '  return target;',
        '}',
        '_caption() {',
        '  const label = this.ariaLabel;',
        '  return label;',
        '}',
        '_held() {',
        '  const start = this._start;',
        '  return start;',
        '}',
      ],
    ),
  ];
  const dock = componentIn(irOfPackage(packageOf('wd-dock', lines, ['TinyDock'])), 'TinyDock');
  assert.deepEqual([...(dock.carried?.members ?? [])].sort(), ['_caption', '_target']);
});

/** A tip's panel, and the trigger that makes one and writes its fields on it. */
const TIP = irOfPackage(
  packageOf(
    'wd-tip',
    [
      "import * as i0 from '@tiny/core';",
      declaration(
        'class TinyTipPanel',
        'Component',
        drawn(
          'wd-tip-panel',
          '<span class="wd-tip" [attr.data-label]="label" [attr.data-note]="_note">{{ _wait() }}{{ _noted() }}</span>',
        ),
        [
          'label;',
          '_delay;',
          '_note;',
          '_wait() {',
          '  const delay = this._delay;',
          '  return delay;',
          '}',
          '_noted() {',
          '  const note = this._note;',
          '  return note;',
          '}',
        ],
      ),
      declaration(
        'class TinyTip',
        'Directive',
        ['selector: "[wdTip]"'],
        [
          '_panel;',
          'show(value) {',
          '  this._panel = new TinyTipPanel();',
          '  this._panel.label = value;',
          '  this._panel._delay = 2;',
          '}',
        ],
      ),
    ],
    ['TinyTipPanel', 'TinyTip'],
  ),
);

test('a field another class of the package writes on an instance it holds is filled by code: it is carried, and so is a member that reads it', () => {
  const panel = componentIn(TIP, 'TinyTipPanel');
  const open = new Set(panel.open.map((entry) => entry.name));
  for (const name of ['label', '_wait']) assert.ok(open.has(name), `${name} is open`);
  const carried = new Set(panel.carried?.members);
  for (const name of ['label', '_wait']) assert.ok(carried.has(name), `${name} is carried`);
});

test('a field nothing in the package writes still stays open, and so does its reader', () => {
  const panel = componentIn(TIP, 'TinyTipPanel');
  const open = new Set(panel.open.map((entry) => entry.name));
  for (const name of ['_note', '_noted']) assert.ok(open.has(name), `${name} is open`);
  assert.deepEqual([...(panel.carried?.members ?? [])].sort(), ['_wait', 'label']);
});

test("a part that injects its parent and writes the parent's field fills that field", () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { inject } from '@tiny/core';",
    declaration(
      'class TinyPair',
      'Component',
      drawn('wd-pair', '<span class="wd-pair" [attr.data-empty]="_empty()"></span>'),
      ['_first;', '_empty() {', '  const first = this._first;', '  return !first;', '}'],
    ),
    declaration(
      'class TinyPairStart',
      'Directive',
      ['selector: "[wdPairStart]"'],
      ['_parent = inject(TinyPair);', 'constructor() {', '  this._parent._first = this;', '}'],
    ),
  ];
  const ir = irOfPackage(packageOf('wd-pair', lines, ['TinyPair', 'TinyPairStart']));
  const pair = componentIn(ir, 'TinyPair');
  assert.ok(
    pair.open.some((entry) => entry.name === '_empty'),
    '_empty is open',
  );
  assert.deepEqual(pair.carried?.members, ['_empty']);
});

test('classes a build writes as `var A = class A …` are carried: a part that injects its parent, declared after it, too', () => {
  // Failed while such a class was read as a value: neither copy carried a member.
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { inject } from '@tiny/core';",
    `${declaration(
      'var TinySheetPart = class TinySheetPart',
      'Directive',
      ['selector: "[wdSheetPart]"', 'host: { properties: { "class": "_sheet.partClass()" } }'],
      ['_sheet = inject(TinySheet);'],
    )};`,
    `${declaration(
      'var TinySheet = class TinySheet',
      'Component',
      [
        ...drawn('wd-sheet', '<span class="wd-sheet">{{ _mark() }}</span>'),
        'inputs: { gap: "gap" }',
      ],
      [
        'gap;',
        'partClass() {',
        "  return 'wd-sheet-part';",
        '}',
        '_mark() {',
        '  const gap = this.gap;',
        "  return gap + '!';",
        '}',
      ],
    )};`,
  ];
  const ir = irOfPackage(packageOf('wd-sheet', lines, ['TinySheet', 'TinySheetPart']));
  assert.deepEqual(componentIn(ir, 'TinySheet').carried?.members, ['_mark']);
  assert.deepEqual(componentIn(ir, 'TinySheetPart').carried?.members, ['_sheet']);
  const text = ir.carried?.find((file) => file.path.endsWith('/wd-sheet.js'))?.text ?? '';
  assert.match(text, /^class TinySheet \{$/m);
});

test('a component that extends a class a build writes with no name, `var A = class {`, is carried with it', () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    'var TinyBase = class {',
    '  _word() {',
    "    const word = 'base';",
    '    return word;',
    '  }',
    '};',
    declaration(
      'class TinyLeaf extends TinyBase',
      'Component',
      drawn('wd-leaf', '<span class="wd-leaf">{{ _word() }}</span>'),
    ),
  ];
  const ir = irOfPackage(packageOf('wd-leaf', lines, ['TinyBase', 'TinyLeaf']));
  // Failed while the base was read as a value: the class was not whole, and carried no member.
  assert.deepEqual(componentIn(ir, 'TinyLeaf').carried?.members, ['_word']);
  const text = ir.carried?.find((file) => file.path.endsWith('/wd-leaf.js'))?.text ?? '';
  assert.match(text, /^class TinyBase \{$/m);
});

test('a field a content query of its class fills is carried, and the class keeps its queries and providers', () => {
  const ir = irOfPackage(RAIL);
  assert.deepEqual(componentIn(ir, 'TinyRail').carried?.members, ['_count']);
  const text =
    ir.carried?.find((file) => file.path === 'components/carried/wd-rail/fesm2022/wd-rail.js')
      ?.text ?? '';
  assert.match(
    text,
    /static \$queries = \(\) => \(\[\{ propertyName: "_knob", first: true, predicate: TINY_KNOB/,
  );
  assert.match(
    text,
    /static \$providers = \(\) => \(\[\{ provide: TINY_KNOB, useExisting: TinyKnob \}\]\);/,
  );
  assert.doesNotMatch(text, /ɵɵngDeclare/);
});

const VIEWS_IR = irOfPackage(VIEWS);

test('a field a view query fills is carried with the reader of it, here a host listener; a field nothing fills still keeps its reader open', () => {
  const field = componentIn(VIEWS_IR, 'TinyField');
  const open = new Set(field.open.map((entry) => entry.name));
  for (const name of ['focus', '_note']) assert.ok(open.has(name), `${name} is open`);
  assert.deepEqual(field.carried?.members, ['focus']);
  const text = VIEWS_IR.carried?.find((file) => file.path.endsWith('/wd-views.js'))?.text ?? '';
  assert.match(
    text,
    /static \$viewQueries = \(\) => \(\[\{ propertyName: "_entry", first: true, predicate: \["entry"\]/,
  );
});

test('a field a list view query of a class fills is carried with its reader', () => {
  assert.deepEqual(componentIn(VIEWS_IR, 'TinyDeck').carried?.members, ['_count']);
});

test('the names a template gives its elements are kept on them, and a carried class answers what the template reads by them', () => {
  const toolbar = componentIn(VIEWS_IR, 'TinyToolbar');
  const named = (nodes: IrNode[]): string[] =>
    nodes.flatMap((node) =>
      node.kind === 'element' || node.kind === 'component'
        ? [`${node.tag}#${node.ref ?? ''}`, ...named(node.children)]
        : [],
    );
  assert.deepEqual(named(toolbar.template), ['button#trigger', 'wd-menu#menu']);
  assert.deepEqual([...(toolbar.carried?.members ?? [])].sort(), ['menu', 'trigger']);
});

test("the inputs a template binds of a directive its package declares are the directive's on the element, no longer open, and the copy's carried file holds the directive's class", () => {
  const pad = componentIn(irOfPackage(PAD), 'TinyPad');
  assert.deepEqual(
    pad.open.filter((entry) => entry.name.startsWith('[')),
    [],
    'no input of the directive is open',
  );
  const [, wave] = pad.template;
  assert.ok(wave?.kind === 'element', 'the wave is an element');
  assert.deepEqual(wave.bound, []);
  // By the directive's class, each input by its member's name.
  assert.deepEqual(Object.keys(wave.directives ?? {}), ['TinyWave']);
  assert.deepEqual(Object.keys(wave.directives?.TinyWave ?? {}), ['trigger', 'disabled']);
  const text = pad.carried?.text ?? '';
  assert.match(
    text,
    /^import \{ TinyWave as \$directive0 \} from '\.\/carried\/wd-pad\/fesm2022\/wd-pad\.js';$/m,
  );
  assert.match(text, /directives: \{ TinyWave: \$directive0 \}/);
});

test("a directive of a base package an element's bare attribute matches is the element's, and its class is carried from the base's module into the copy's carried file", () => {
  const core = "import * as i0 from '@tiny/core';";
  const base = packageOf(
    'wd-base',
    [
      core,
      declaration('class TinyGlint', 'Directive', ['selector: "[wd-glint], [wd-glint-deep]"']),
    ],
    ['TinyGlint'],
  );
  const lines = [
    core,
    declaration(
      'class TinyTile',
      'Component',
      drawn('wd-tile', '<div class="wd-tile-body" wd-glint-deep></div>'),
    ),
  ];
  const ir = angularPackage.ir(
    { source: packageOf('wd-tile', lines, ['TinyTile']), bases: [base] },
    parser,
  );
  const tile = componentIn(ir, 'TinyTile');
  const [body] = tile.template;
  assert.ok(body?.kind === 'element', 'the body is an element');
  assert.deepEqual(body.directives, { TinyGlint: {} });
  const text = tile.carried?.text ?? '';
  assert.match(
    text,
    /^import \{ TinyGlint as \$directive0 \} from '\.\/carried\/wd-base\/fesm2022\/wd-base\.js';$/m,
  );
  assert.match(text, /directives: \{ TinyGlint: \$directive0 \}/);
  const module = ir.carried?.find(
    (file) => file.path === 'components/carried/wd-base/fesm2022/wd-base.js',
  );
  assert.match(module?.text ?? '', /^export \{[^}]*\bTinyGlint\b[^}]*\};$/m);
});

test("a host directive of a component stands on its copy's host, one of a directive on the element that makes it, and the carried code keeps each class's host directives by name", () => {
  // Failed while the declaration's host directives were not read: the host held only the classes
  // of its own selector, and nothing made the host directive where its host stands.
  const core = "import * as i0 from '@tiny/core';";
  const ring = [
    core,
    declaration('class TinyRing', 'Directive', [
      'selector: "[wd-ring]"',
      'host: { properties: { "class": "_name()" } }',
    ]),
    'export { TinyRing };',
    '',
  ].join('\n');
  const bell = [
    core,
    "import { inject } from '@tiny/core';",
    "import * as i1 from './wd-ring.mjs';",
    "import { TinyRing } from './wd-ring.mjs';",
    declaration(
      'class TinyPress',
      'Directive',
      ['selector: "[wd-press]"', 'hostDirectives: [{ directive: i1.TinyRing }]'],
      ['_ring = inject(TinyRing, { self: true });'],
    ),
    declaration(
      'class TinyBell',
      'Component',
      [
        ...drawn('wd-bell', '<i class="wd-bell-knob" wd-press></i>'),
        'hostDirectives: [{ directive: i1.TinyRing }]',
      ],
      ['_ring = inject(TinyRing, { self: true });'],
    ),
    'export { TinyPress, TinyBell };',
    '',
  ].join('\n');
  const ir = irOfPackage(modulesOf('wd-bell', { 'wd-ring.mjs': ring, 'wd-bell.mjs': bell }));
  const own = componentIn(ir, 'TinyBell');
  assert.deepEqual(own.host.directives, { TinyRing: {} });
  const [knob] = own.template;
  assert.ok(knob?.kind === 'element', 'the knob is an element');
  assert.deepEqual(knob.directives, { TinyPress: {}, TinyRing: {} });
  // The host's own come first, as the framework makes them before the rest.
  assert.match(
    own.carried?.text ?? '',
    /directives: \{ TinyRing: \$directive0, TinyPress: \$directive1 \}/,
  );
  const module = ir.carried?.find((file) => file.path.endsWith('/wd-bell.js'))?.text ?? '';
  assert.match(module, /static \$hostDirectives = \(\) => \[TinyRing\];/);
  assert.match(module, /^import \{ TinyRing \} from '\.\/wd-ring\.js';$/m);
});

test('a class whose hook writes a style on its element and its parts is carried, though its view reads no member, with each part it may hold; one whose hook only reads a style is not', () => {
  const ir = irOfPackage(GRID);
  assert.deepEqual(componentIn(ir, 'TinyGrid').carried?.members, []);
  assert.equal(componentIn(ir, 'TinyGrid').carried?.made, true);
  // The grid's queries find only the cells the copy carries.
  assert.equal(componentIn(ir, 'TinyCell').stand.holder, 'TinyGrid');
  assert.deepEqual(componentIn(ir, 'TinyCell').carried?.members, []);
  assert.equal(componentIn(ir, 'TinyCell').carried?.made, true);
  // One carried only for the directives its view makes does not make its class.
  assert.equal(componentIn(irOfPackage(PAD), 'TinyPad').carried?.made, undefined);
  assert.equal(componentIn(ir, 'TinyTally').carried, undefined);
  const text = ir.carried?.find((file) => file.path.endsWith('/wd-grid.js'))?.text ?? '';
  // The hook the framework calls once the content is checked runs a step at a time.
  assert.match(text, /ngAfterContentChecked\(\) \{\s*\$step\(\); try \{ this\._layout\(\); \}/);
});

test('a class whose hook puts an element into the page, itself or in a method it reaches, is carried and makes its class, though its view reads no member; one whose hook only makes an element is not', () => {
  const ir = irOfPackage(SASH);
  for (const name of ['TinySash', 'TinyPeg']) {
    assert.deepEqual(componentIn(ir, name).carried?.members, []);
    assert.equal(componentIn(ir, name).carried?.made, true);
  }
  assert.equal(componentIn(ir, 'TinySpare').carried, undefined);
});

test('a component a query of a class the copy makes asks for, by a token it gives, makes its class too, though its view reads no member; one no query asks for stays as it is', () => {
  const ir = irOfPackage(DIAL);
  assert.equal(componentIn(ir, 'TinyDial').carried?.made, true);
  const needle = componentIn(ir, 'TinyNeedle');
  assert.deepEqual(needle.carried?.members, []);
  assert.equal(needle.carried?.made, true);
  assert.equal(needle.stand.holder, undefined);
  assert.equal(componentIn(ir, 'TinyMark').carried, undefined);
  const text = ir.carried?.find((file) => file.path.endsWith('/wd-dial.js'))?.text ?? '';
  // The needle's class keeps the token it gives, which the dial's query asks for.
  assert.match(
    text,
    /static \$providers = \(\) => \(\[\{ provide: TINY_NEEDLE, useExisting: TinyNeedle \}\]\);/,
  );
  assert.match(text, /^export \{[^}]*\bTinyNeedle\b[^}]*\};$/m);
});

test("the framework's list a class makes in its own code is carried as the runtime's list", () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { QueryList } from '@tiny/core';",
    declaration(
      'class TinyHeap',
      'Component',
      drawn('wd-heap', '<i class="wd-heap">{{ _size() }}</i>'),
      [
        '_items = new QueryList();',
        '_size() {',
        '  const items = this._items;',
        '  return items.length;',
        '}',
      ],
    ),
  ];
  const ir = irOfPackage(packageOf('wd-heap', lines, ['TinyHeap']));
  assert.deepEqual(componentIn(ir, 'TinyHeap').carried?.members, ['_size']);
  const module = ir.carried?.find((file) => file.path.endsWith('/wd-heap.js'))?.text ?? '';
  assert.match(module, /^import \{ QueryList \} from '\.\.\/\.\.\/framework\.js';$/m);
  assert.doesNotMatch(module, /\$absent;$/m);
  const framework = ir.carried?.find((file) => file.path === 'components/carried/framework.js');
  assert.match(framework?.text ?? '', /\bFound as QueryList\b/);
});

test("a value of its module a class's code only spreads is carried with the class", () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    'const TINY_SHELF_DEFAULTS = { rows: 3 };',
    declaration(
      'class TinyShelf',
      'Component',
      drawn('wd-shelf', '<i class="wd-shelf">{{ _rows() }}</i>'),
      ['_options = { ...TINY_SHELF_DEFAULTS };', '_rows() {', '  return this._options.rows;', '}'],
    ),
  ];
  const ir = irOfPackage(packageOf('wd-shelf', lines, ['TinyShelf']));
  const module = ir.carried?.find((file) => file.path.endsWith('/wd-shelf.js'))?.text ?? '';
  assert.match(module, /^const TINY_SHELF_DEFAULTS = .*\{ rows: 3 \}/m);
});

test("what a class reads of the framework through the framework's namespace is taken from the stand-ins", () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration(
      'class TinyPile',
      'Component',
      drawn('wd-pile', '<i class="wd-pile">{{ _size() }}</i>'),
      [
        '_items = new i0.QueryList();',
        '_size() {',
        '  const items = this._items;',
        '  return items.length;',
        '}',
      ],
    ),
  ];
  const ir = irOfPackage(packageOf('wd-pile', lines, ['TinyPile']));
  const module = ir.carried?.find((file) => file.path.endsWith('/wd-pile.js'))?.text ?? '';
  assert.match(module, /^import \* as i0 from '\.\.\/\.\.\/framework\.js';$/m);
  assert.doesNotMatch(module, /\$absent;$/m);
});

test("a name from a package installed beside it whose modules are not read is taken from it as the package's code takes it", () => {
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { Stream } from 'tiny-streams';",
    "import * as ops from 'tiny-streams/ops';",
    declaration(
      'class TinyFeed',
      'Component',
      drawn('wd-feed', '<span class="wd-feed-last">{{ _last() }}</span>'),
      [
        '_changes = new Stream();',
        '_last() {',
        '  const changes = this._changes;',
        '  return ops.latest(changes);',
        '}',
      ],
    ),
  ];
  const ir = angularPackage.ir(
    { source: packageOf('wd-feed', lines, ['TinyFeed']), bases: [modulesOf('tiny-streams', {})] },
    parser,
  );
  assert.deepEqual(componentIn(ir, 'TinyFeed').carried?.members, ['_last']);
  const module = ir.carried?.find((file) => file.path.endsWith('/wd-feed.js'))?.text ?? '';
  assert.match(module, /^import \{ Stream \} from 'tiny-streams';$/m);
  assert.match(module, /^import \* as ops from 'tiny-streams\/ops';$/m);
  assert.doesNotMatch(module, /\$absent;$/m);
});

test('a name from a package installed beside it whose manifest names its main entry, a module the carry does not read, is taken from it too', () => {
  // Failed while such a package was read as one whose modules the carry reads: each name taken
  // from it was `$absent`, and the member that used it was not carried.
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { joined } from 'tiny-marks';",
    declaration(
      'class TinyChip',
      'Component',
      drawn('wd-chip', '<span [class]="_classOf()">Chip</span>'),
      ['_classOf() {', "  return joined('wd-chip', 'wd-chip-round');", '}'],
    ),
  ];
  const marks = modulesOf('tiny-marks', {});
  const manifest = JSON.stringify({
    name: 'tiny-marks',
    version: '1.0.0',
    exports: { '.': { default: './dist/index.mjs' } },
  });
  const base = {
    ...marks,
    read: (path: string) => (path === 'package.json' ? manifest : marks.read(path)),
  };
  const ir = angularPackage.ir(
    { source: packageOf('wd-chip', lines, ['TinyChip']), bases: [base] },
    parser,
  );
  assert.deepEqual(componentIn(ir, 'TinyChip').carried?.members, ['_classOf']);
  const module = ir.carried?.find((file) => file.path.endsWith('/wd-chip.js'))?.text ?? '';
  assert.match(module, /^import \{ joined \} from 'tiny-marks';$/m);
  assert.doesNotMatch(module, /\$absent;$/m);
});

test("a dynamic import in carried code is the runtime's, which loads nothing", () => {
  // Failed while the carried code kept its own `import("tiny-editor")`: the page could not resolve
  // the name, the code logged the failure, and the example was refused with that error.
  const lines = [
    "import * as i0 from '@tiny/core';",
    declaration(
      'class TinyNote',
      'Component',
      drawn('wd-note', '<span class="wd-note-text">{{ _text() }}</span>'),
      [
        '_later = null;',
        '_text() {',
        "  import('tiny-editor').then((loaded) => { this._later = loaded; });",
        "  return 'note';",
        '}',
      ],
    ),
  ];
  const ir = irOfPackage(packageOf('wd-note', lines, ['TinyNote']));
  const module = ir.carried?.find((file) => file.path.endsWith('/wd-note.js'))?.text ?? '';
  assert.match(module, /\$import\('tiny-editor'\)\.then/);
  assert.doesNotMatch(module, /(?<![$\w])import\('tiny-editor'\)/);
});

test('the carried code is a file per module of the package, beside the stand-ins and the root', () => {
  assert.deepEqual(
    IR.carried?.map((file) => file.path),
    ['components/carried/framework.js', 'components/carried/root.js', STEPPER_MODULE],
  );
});

test("a module's file takes the runtime and the framework's stand-ins, marks what is not carried, and leaves out the framework's own statics", () => {
  const text = carriedFile(STEPPER_MODULE);
  assert.match(
    text,
    /^import \{ \$absent, \$done, \$fail, \$field, \$import, \$settle, \$step, \$value \} from '\.\.\/\.\.\/runtime\.js';$/m,
  );
  const framework = /^import \{ ([^}]*) \} from '\.\.\/\.\.\/framework\.js';$/m.exec(text)?.[1];
  assert.deepEqual(framework?.split(', ').sort(), ['InjectionToken', 'inject', 'signal']);
  assert.match(text, /^const remoteCount = \$absent;$/m);
  assert.match(text, /^const WD_PAD = \$value\(\(\) => \(4\)\);$/m);
  assert.match(text, /_count = \$field\(this, "_count", \(\) => \(signal\(2\)\)\);/);
  // The start hook runs a step at a time: a step that fails loses what it sets.
  assert.match(
    text,
    /\$step\(\); try \{ this\._count\.set\(this\._count\(\) \+ 3\); \} catch \{ \$fail\(\); \} finally \{ \$done\(this, \["_count"\]\); \}/,
  );
  assert.doesNotMatch(text, /ɵ|\bi0\b/);
});

test("the root gives the package's root classes, then what each provider function that takes nothing gives", () => {
  const text = carriedFile('components/carried/root.js');
  const from = "'\\./wd-stepper/fesm2022/wd-stepper\\.js'";
  assert.match(text, new RegExp(`^import \\{ TinyLabels as \\$p0 \\} from ${from};$`, 'm'));
  assert.match(text, new RegExp(`^import \\{ provideTinyClock as \\$p1 \\} from ${from};$`, 'm'));
  assert.match(text, /^export const providers = \[\(\) => \$p0, \(\) => \$p1\(\)\];$/m);
});

test('a module that does not import the framework as a build writes it carries nothing', () => {
  const lines = STEPPER_LINES.filter((line) => !line.startsWith('import '));
  const ir = irOfPackage(packageOf('wd-stepper', lines, STEPPER_EXPORTS));
  assert.equal(ir.carried, undefined);
  assert.equal(componentIn(ir, 'TinyStepper').carried, undefined);
});

test("a base's component a template draws carries its class from the base's module, and a name that module takes from a package the base's manifest names is taken from it", () => {
  const core = "import * as i0 from '@tiny/core';";
  const glyphs = packageOf(
    'wd-glyphs',
    [
      core,
      "import { starPath } from 'tiny-paths';",
      declaration(
        'class WdGlyphStar',
        'Component',
        drawn('i[wdGlyph]', '<b class="wd-glyph-path">{{ _path() }}</b>'),
        ['_path() {', '  return starPath;', '}'],
      ),
    ],
    ['WdGlyphStar'],
  );
  const manifest = JSON.stringify({
    name: 'wd-glyphs',
    version: '1.0.0',
    dependencies: { 'tiny-paths': '1.0.0' },
  });
  const base = {
    ...glyphs,
    read: (path: string) => (path === 'package.json' ? manifest : glyphs.read(path)),
  };
  const lines = [
    core,
    declaration('class WdRate', 'Component', drawn('wd-rate', '<span><i wdGlyph></i></span>')),
  ];
  const ir = angularPackage.ir(
    { source: packageOf('wd-rate', lines, ['WdRate']), bases: [base] },
    parser,
  );
  // Failed while the class was looked for in the package's own modules, and `starPath` was
  // `$absent`: the copy drew no path.
  assert.deepEqual(componentIn(ir, 'WdGlyphStar').carried?.members, ['_path']);
  const module = ir.carried?.find(
    (file) => file.path === 'components/carried/wd-glyphs/fesm2022/wd-glyphs.js',
  );
  assert.ok(module, "the base's module is carried");
  assert.match(module.text, /^import \{ starPath \} from 'tiny-paths';$/m);
  assert.doesNotMatch(module.text, /\$absent;$/m);
});
