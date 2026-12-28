// The Angular front end's reading of an expression: what an optional inject reads as (rules 1 and
// 7), what a member that reads a constant of the module or Math folds to, a literal's escapes, and
// when a binding of a class or an attribute changes the look (rule 11: the component's own sheets,
// the package's shared ones and another component's that styles its host can see it; any other
// component's sheet never), and a field set before the first draw from the element's tag or from an
// attribute it holds (rule 2).

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled } from '../../../../../src/compile/domain/back/describe.ts';
import { HOST_TAG, type IrExpr } from '../../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../../helpers/parity.ts';
import { named, opened } from '../../../helpers/tiny-ir.ts';

after(stopDrawing);

/** A substitution of a backtick string, built in parts so this file holds none. */
const hole = (expression: string): string => ['$', '{', expression, '}'].join('');

/** The member `name` of a class: `value` where the class stands alone. */
const alone = (name: string, value: boolean | null): IrExpr => ({
  kind: 'literal',
  value,
  member: name,
});
/** `!!` of an expression. */
const truth = (arg: IrExpr): IrExpr => ({
  kind: 'unary',
  op: '!',
  arg: { kind: 'unary', op: '!', arg },
});

test('an optional inject is null at rest and is read at each drawing', () => {
  // A field set to an optional inject, and a field the constructor sets from a local that is one.
  const item = named('TinyGroupItem');
  const bound = item.host.bound.map(({ name, value }) => ({ name, value }));
  assert.deepEqual(item.open, []);
  assert.deepEqual(bound, [
    { name: 'tiny-group-item-inert', value: alone('_inert', false) },
    { name: 'tiny-group-item-grouped', value: truth(alone('_group', null)) },
  ]);
});

test('an animation-only class is not look and a class that sets a colour is', () => {
  const bar = opened(named('TinyBar'));
  assert.deepEqual(bar, [
    { name: '_isMoving', readBy: 'class', look: false },
    { name: '_isWarn', readBy: 'class', look: true },
  ]);
});

test('an id no selector names is not look and one a selector names is', () => {
  const input = opened(named('TinyInput'));
  const tag = opened(named('TinyTag'));
  assert.deepEqual(input, [{ name: '_uniqueId', readBy: 'property', look: false }]);
  assert.deepEqual(tag, [{ name: '_dotId', readBy: 'property', look: true }]);
});

test("a class only another component's sheet styles is not this one's look", () => {
  // `tiny-quiet` is styled by TinySpinner's sheet only; `tiny-focus-ring` by the shared sheet.
  const button = opened(named('TinyButton'));
  const spinner = opened(named('TinySpinner'));
  assert.deepEqual(button, [
    { name: '_quiet', readBy: 'class', look: false },
    { name: '_ringed', readBy: 'class', look: true },
  ]);
  assert.deepEqual(spinner, [{ name: '_quiet', readBy: 'class', look: true }]);
});

test('a member that reads a constant of the module or Math on known values is no open member', () => {
  // `_inset` is `this.radius - TINY_STEP` and `_arc` is `2 * Math.PI * this.radius`: both known.
  assert.deepEqual(opened(named('TinyDial')), []);
});

const GAUGES = packageOf(
  'wd-gauges',
  [
    'const WD_STEP = 4;',
    'const WD_SCALE = computeScale();',
    declaration(
      'class TinyGauge',
      'Component',
      drawn(
        'wd-gauge',
        '<img class="wd-gauge-img" alt="" [attr.width]="_inset()" [attr.height]="_arc()"><span class="wd-gauge-label" [attr.title]="_width">Gauge</span>',
        '.wd-gauge-img { display: block; }',
      ),
      [
        'radius = 10;',
        '_inset() {',
        '  return this.radius - WD_STEP;',
        '}',
        '_arc() {',
        '  return Math.round(2 * Math.PI * this.radius);',
        '}',
        'get _width() {',
        `  return \`${hole('this.radius * 2')}px\`;`,
        '}',
      ],
    ),
    declaration(
      'class TinyDrift',
      'Component',
      drawn(
        'wd-drift',
        '<span class="wd-drift" [attr.title]="_label" [attr.width]="_jitter()"></span>',
      ),
      [
        'radius = 10;',
        '_jitter() {',
        '  return Math.random() * this.radius;',
        '}',
        'get _label() {',
        `  return \`${hole('WD_SCALE')}px\`;`,
        '}',
      ],
    ),
  ],
  ['TinyGauge', 'TinyDrift'],
);

test('a constant of the module, a template literal and Math on known values fold to a value', async () => {
  const ir = irOfPackage(GAUGES);
  assert.deepEqual(opened(componentIn(ir, 'TinyGauge')), []);
  const compiled = describeIr(ir, noValues);
  const [atRest] = componentOf(compiled, 'TinyGauge').examples;
  assert.ok(atRest !== undefined, 'TinyGauge has an example');
  assert.equal(atRest.notCompared, null);
  const original = atRest.original ?? '';
  // 10 - 4; Math.round(2 * Math.PI * 10); `${10 * 2}px`.
  assert.match(original, /<img [^>]*width="6"/);
  assert.match(original, /<img [^>]*height="63"/);
  assert.match(original, /<span [^>]*title="20px"/);
  const copy = await drawCopy(compiled, 'TinyGauge', atRest);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
});

test("a part the reader cannot know keeps its member open, by the member's own name", () => {
  // `Math.random()` gives another value on each call, and `WD_SCALE` is no literal.
  const drift = opened(componentIn(irOfPackage(GAUGES), 'TinyDrift'));
  assert.deepEqual(drift.map(({ name }) => name).sort(), ['_jitter', '_label']);
});

const RINGS = packageOf(
  'wd-rings',
  [
    'const WD_BASE = 100;',
    'const WD_EDGE = 10;',
    declaration(
      'class TinyRing',
      'Component',
      [
        ...drawn(
          'wd-ring',
          '<img class="wd-ring-img" alt="" [attr.width]="_radius()" [attr.height]="_double()">',
          '.wd-ring-img { display: block; }',
        ),
        'inputs: { size: "size", gap: "gap" }',
      ],
      [
        'get size() {',
        '  return this._size;',
        '}',
        'set size(size) {',
        '  this._size = size || 0;',
        '}',
        '_size = WD_BASE;',
        'get gap() {',
        '  return this._gap;',
        '}',
        'set gap(gap) {',
        '  this._gap = gap || 0;',
        '}',
        '_gap = 4;',
        '_radius() {',
        '  return (this.size - WD_EDGE) / 2;',
        '}',
        '_double() {',
        '  return this.gap * 2;',
        '}',
      ],
    ),
  ],
  ['TinyRing'],
);

test('an input its class keeps in another field starts with what that field starts with', async () => {
  // `get size() { return this._size; }`, and `_size` starts with a constant of the module; `gap`
  // the same over a literal. A member that reads them is a number at rest: (100 - 10) / 2, 4 * 2.
  const ir = irOfPackage(RINGS);
  const ring = componentIn(ir, 'TinyRing');
  assert.deepEqual(
    ring.props.map(({ name, initial }) => [name, initial]),
    [
      ['size', '100'],
      ['gap', '4'],
    ],
  );
  assert.deepEqual(opened(ring), []);
  const compiled = describeIr(ir, noValues);
  const [atRest] = componentOf(compiled, 'TinyRing').examples;
  assert.ok(atRest !== undefined, 'TinyRing has an example');
  const original = atRest.original ?? '';
  assert.match(original, /<img [^>]*width="45"/);
  assert.match(original, /<img [^>]*height="8"/);
  const copy = await drawCopy(compiled, 'TinyRing', atRest);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
});

const INJECTS = packageOf(
  'wd-injects',
  [
    "const WD_GROUP = new InjectionToken('wd-group');",
    "const WD_CONFIG = new InjectionToken('wd-config', {",
    "  providedIn: 'root',",
    '  factory: () => ({ dense: false })',
    '});',
    'class WdIds {',
    '  static ɵprov = i0.ɵɵngDeclareInjectable({ minVersion: "12.0.0", version: "22.0.0", ngImport: i0, type: WdIds, providedIn: \'root\' });',
    '}',
    declaration(
      'class TinyLone',
      'Component',
      [
        ...drawn(
          'wd-lone',
          '<ng-content></ng-content>',
          '.wd-lone-grouped { margin: 0; }\n.wd-lone-inert { opacity: 0.5; }',
        ),
        'host: { properties: { "class.wd-lone-grouped": "!!_group", "class.wd-lone-inert": "_inert" }, classAttribute: "wd-lone" }',
      ],
      [
        '_group = inject(WD_GROUP, { optional: true });',
        '_inert;',
        'constructor() {',
        '  const group = inject(WD_GROUP, { optional: true });',
        '  this._inert = group?.inert ?? false;',
        '}',
      ],
    ),
    declaration(
      'class TinyProvided',
      'Component',
      [
        ...drawn(
          'wd-provided',
          '<ng-content></ng-content>',
          '.wd-provided-ids { margin: 0; }\n.wd-provided-dense { padding: 0; }',
        ),
        'host: { properties: { "class.wd-provided-ids": "!!_ids", "class.wd-provided-dense": "_dense" }, classAttribute: "wd-provided" }',
      ],
      [
        '_ids = inject(WdIds, { optional: true });',
        '_dense;',
        'constructor() {',
        '  const config = inject(WD_CONFIG, { optional: true });',
        '  this._dense = config?.dense ?? false;',
        '}',
      ],
    ),
  ],
  ['TinyLone', 'TinyProvided', 'WdIds', 'WD_CONFIG', 'WD_GROUP'],
);

test('an optional inject of a token the package provides at its root stays open', () => {
  // `WdIds` is provided at the root by its class and `WD_CONFIG` by its token: standing alone, each
  // still gives a value, in a field and in the constructor alike.
  const provided = opened(componentIn(irOfPackage(INJECTS), 'TinyProvided'));
  assert.deepEqual(provided.map(({ name }) => name).sort(), ['_dense', '_ids']);
});

test('an optional inject of a token no root provider gives is null at rest, beside one that has a provider', () => {
  const lone = componentIn(irOfPackage(INJECTS), 'TinyLone');
  assert.deepEqual(lone.open, []);
  assert.deepEqual(
    lone.host.bound.map(({ name, value }) => ({ name, value })),
    [
      { name: 'wd-lone-grouped', value: truth(alone('_group', null)) },
      { name: 'wd-lone-inert', value: alone('_inert', false) },
    ],
  );
});

test('the null of an optional inject keeps its member where it is called on, read from and tested', () => {
  const asks = packageOf(
    'wd-asks',
    [
      "const WD_CLOCK = new InjectionToken('wd-clock');",
      declaration(
        'class TinyAsk',
        'Component',
        drawn(
          'wd-ask',
          '<i class="wd-ask-in" [attr.data-at]="_clock.tick(2)" [attr.data-zone]="_clock.zone" [attr.data-on]="_clock && 1"></i>',
        ),
        ['_clock = inject(WD_CLOCK, { optional: true });'],
      ),
    ],
    ['TinyAsk', 'WD_CLOCK'],
  );
  const ask = componentIn(irOfPackage(asks), 'TinyAsk');
  // Nothing is open: a copy that does not make its class draws the null, as before.
  assert.deepEqual(ask.open, []);
  const [inner] = ask.template;
  assert.ok(inner?.kind === 'element', 'the inner part is an element');
  const clock = alone('_clock', null);
  assert.deepEqual(
    inner.bound.map(({ name, value }) => ({ name, value })),
    [
      {
        name: 'data-at',
        value: {
          kind: 'call',
          callee: { kind: 'member', object: clock, name: 'tick' },
          args: [{ kind: 'literal', value: 2 }],
        },
      },
      { name: 'data-zone', value: { kind: 'member', object: clock, name: 'zone' } },
      {
        name: 'data-on',
        value: { kind: 'binary', op: '&&', left: clock, right: { kind: 'literal', value: 1 } },
      },
    ],
  );
});

test('a constant whose literal holds an escape is read as the source reads it', () => {
  const marks = packageOf(
    'wd-marks',
    [
      declaration(
        'class TinyCrumb',
        'Component',
        drawn('wd-crumb', '<span class="wd-crumb-sep">{{ _sep }}</span>'),
        ["_sep = ' \\u00b7 ';"],
      ),
    ],
    ['TinyCrumb'],
  );
  const [sep] = componentIn(irOfPackage(marks), 'TinyCrumb').template;
  assert.ok(sep?.kind === 'element', 'the separator is an element');
  assert.deepEqual(sep.children, [{ kind: 'value', expr: { kind: 'literal', value: ' · ' } }]);
});

test('a bound SVG attribute stays look', () => {
  const icon = opened(named('TinyIcon'));
  assert.deepEqual(icon, [{ name: '_path', readBy: 'attribute', look: true }]);
});

const CHIP_SHEET =
  '.wd-chip-standard { display: inline-flex; }\n.wd-chip-plain { display: inline; }';

/**
 * Rule 2 before the first draw. TinyChip is plain on its plain tag or with the plain attribute: its
 * first hook tests both, by a name a field holds and by the tag a field injects; TinyChipOption
 * inherits the hook and names another tag. TinyKnob's constructor asks for an attribute that one
 * tag's opening carries.
 */
const CHIPS = packageOf(
  'wd-chips',
  [
    declaration(
      'class TinyChip',
      'Component',
      [
        ...drawn(
          'wd-plain-chip, [wd-plain-chip], wd-chip, [wd-chip]',
          '<span class="wd-chip-label"><ng-content></ng-content></span>',
          CHIP_SHEET,
        ),
        'host: { properties: { "class.wd-chip-standard": "!_isPlain", "class.wd-chip-plain": "_isPlain" }, classAttribute: "wd-chip" }',
      ],
      [
        '_elementRef = inject(ElementRef);',
        '_tagName = inject(HOST_TAG_NAME);',
        '_isPlain = false;',
        "plainName = 'wd-plain-chip';",
        'ngOnInit() {',
        '  this._isPlain = this._elementRef.nativeElement.hasAttribute(this.plainName) || this._tagName.toLowerCase() === this.plainName;',
        '}',
      ],
    ),
    declaration(
      'class TinyChipOption extends TinyChip',
      'Component',
      drawn(
        'wd-plain-option, [wd-plain-option], wd-option, [wd-option]',
        '<span class="wd-chip-label"><ng-content></ng-content></span>',
        CHIP_SHEET,
      ),
      ["plainName = 'wd-plain-option';"],
    ),
    declaration(
      'class TinyKnob',
      'Component',
      [
        ...drawn(
          'wd-knob, span[wd-knob-end]',
          '<i class="wd-knob-dot"></i>',
          '.wd-knob-end { margin-left: auto; }',
        ),
        'host: { properties: { "class.wd-knob-end": "_isEnd" }, classAttribute: "wd-knob" }',
      ],
      [
        '_host = inject(ElementRef).nativeElement;',
        '_isEnd = false;',
        'constructor() {',
        "  this._isEnd = this._host.hasAttribute('wd-knob-end');",
        '}',
      ],
    ),
  ],
  ['TinyChip', 'TinyChipOption', 'TinyKnob'],
);

/** `$tag === '<tag>'`: a test of the tag the element is drawn with. */
const tagIs = (tag: string): IrExpr => ({
  kind: 'binary',
  op: '===',
  left: { kind: 'read', from: 'tag', name: HOST_TAG },
  right: { kind: 'literal', value: tag },
});

test('a field set before the first draw from the tag or from an attribute the element holds reads the tag, and a subclass reads its own name for it', () => {
  // The first hook runs once before the first draw, as the constructor does: the field is never
  // drawn with its first value. No tag's opening carries the plain attribute, so only the plain tag
  // makes a chip plain; the knob's end attribute stands in the opening of the span alone.
  const ir = irOfPackage(CHIPS);
  for (const name of ['TinyChip', 'TinyChipOption', 'TinyKnob'])
    assert.deepEqual(opened(componentIn(ir, name)), [], `${name} has nothing open`);
  const bound = (name: string, sets: string): IrExpr | undefined => {
    const { host } = componentIn(ir, name);
    return host.bound.find((one) => one.target === 'class' && one.name === sets)?.value;
  };
  assert.deepEqual(bound('TinyChip', 'wd-chip-plain'), tagIs('wd-plain-chip'));
  assert.deepEqual(bound('TinyChip', 'wd-chip-standard'), {
    kind: 'unary',
    op: '!',
    arg: tagIs('wd-plain-chip'),
  });
  assert.deepEqual(bound('TinyChipOption', 'wd-chip-plain'), tagIs('wd-plain-option'));
  assert.deepEqual(bound('TinyKnob', 'wd-knob-end'), tagIs('span'));
});

/** Each example of `name` with its original, drawn alike by the copy: its original by title. */
async function drawnAlike(compiled: Compiled, name: string): Promise<Map<string, string>> {
  const originals = new Map<string, string>();
  for (const example of componentOf(compiled, name).examples) {
    assert.equal(example.notCompared, null, `${name}, "${example.title}" is compared`);
    const original = example.original ?? '';
    const copy = await drawCopy(compiled, name, example);
    assert.ok(
      sameMarkup(copy, original),
      `${name}, "${example.title}":\ncopy:     ${copy}\noriginal: ${original}`,
    );
    originals.set(example.title, original);
  }
  return originals;
}

test('the plain tag draws the plain look and the other tag the standard one, alike in the copy and the original', async () => {
  const compiled = describeIr(irOfPackage(CHIPS), noValues);
  const chips: [string, string, string][] = [
    ['TinyChip', 'wd-plain-chip', 'wd-chip'],
    ['TinyChipOption', 'wd-plain-option', 'wd-option'],
  ];
  for (const [name, plain, standard] of chips) {
    const originals = await drawnAlike(compiled, name);
    const atRest = originals.get('At rest') ?? '';
    const other = originals.get(`tag: ${standard}`) ?? '';
    assert.match(atRest, new RegExp(`^<${plain} [^>]*class="[^"]*wd-chip-plain`));
    assert.doesNotMatch(atRest, /wd-chip-standard/);
    assert.match(other, new RegExp(`^<${standard} [^>]*class="[^"]*wd-chip-standard`));
    assert.doesNotMatch(other, /wd-chip-plain/);
  }
  const knobs = await drawnAlike(compiled, 'TinyKnob');
  assert.doesNotMatch(knobs.get('At rest') ?? '', /wd-knob-end/);
  assert.match(knobs.get('tag: span') ?? '', /^<span [^>]*class="[^"]*wd-knob-end/);
});
