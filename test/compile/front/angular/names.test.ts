// The Angular front end's reading of an expression: what an optional inject folds to (rules 1 and
// 7), what a member that reads a constant of the module or Math folds to, a literal's escapes, and
// when a binding of a class or an attribute changes the look (rule 11: the component's own sheets,
// the package's shared ones and another component's that styles its host can see it; any other
// component's sheet never).

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';
import { named, opened } from '../../helpers/tiny-ir.ts';

after(stopDrawing);

/** A substitution of a backtick string, built in parts so this file holds none. */
const hole = (expression: string): string => ['$', '{', expression, '}'].join('');

test('an optional inject is null and folds', () => {
  // A field set to an optional inject, and a field the constructor sets from a local that is one.
  const item = named('TinyGroupItem');
  const bound = item.host.bound.map(({ name, value }) => ({ name, value }));
  assert.deepEqual(item.open, []);
  assert.deepEqual(bound, [
    { name: 'tiny-group-item-inert', value: { kind: 'literal', value: false } },
    { name: 'tiny-group-item-grouped', value: { kind: 'literal', value: false } },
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
      { name: 'wd-lone-grouped', value: { kind: 'literal', value: false } },
      { name: 'wd-lone-inert', value: { kind: 'literal', value: false } },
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
