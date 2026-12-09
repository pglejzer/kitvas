// The ops of the plan 15 rows (task C): keywords at a covering prop or in the class rule, images
// of the version, and one gesture over several selected elements.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plainValue } from '../../../../../client/studio/edit/props/values/kinds.ts';
import {
  allowedValue,
  heldBySides,
  heldText,
  keepsPart,
  opsForAll,
  opsForPropAll,
  opsForStyle,
  readOnlyReason,
  ruleHeld,
  sharedProperties,
  sharedText,
} from '../../../../../client/studio/edit/style/ops.ts';
import {
  heldBy,
  SHORTHANDS,
  type Shorthand,
  withPart,
} from '../../../../../src/edit/domain/style/shorthand.ts';
import {
  STYLE_PROPERTIES,
  type StyleContext,
  type StyleProperty,
  type StyleValue,
  type TokenOption,
} from '../../../../../src/edit/index.ts';
import type { Inspect } from '../../../../../src/studio/api/edit/edit-schemas.ts';

const ID = 'sections/Pricing:section/Stack';
const ETAG = `"${'a'.repeat(27)}"`;
const SCSS_FILE = 'src/scss/sections/pricing.scss';

type Declarations = NonNullable<Inspect['scss']>['declarations'];

function inspected(overrides: Partial<Inspect> = {}): Inspect {
  const styles = Object.fromEntries(
    STYLE_PROPERTIES.map((property) => [property, { kind: 'kit' }]),
  ) as Inspect['styles'];
  return {
    id: ID,
    version: 2,
    hash: '0123456789abcdef',
    movable: null,
    file: 'src/tsx/sections/Pricing.tsx',
    etag: ETAG,
    tag: 'div',
    component: null,
    props: [],
    spread: false,
    text: null,
    textRefusal: null,
    className: null,
    styleClass: { className: 'plans', exists: false },
    scss: { file: SCSS_FILE, etag: ETAG, rule: false, declarations: [], nested: [] },
    styles,
    ...overrides,
  };
}

/** An element whose class `name` has a rule with `declarations`. */
function ruled(id: string, name: string, declarations: Declarations): Inspect {
  return inspected({
    id,
    className: { kind: 'string', value: name },
    styleClass: { className: name, exists: true },
    scss: { file: SCSS_FILE, etag: ETAG, rule: true, declarations, nested: [] },
  });
}

/** A kit's `Stack`: `direction`, `align`, `justify` and `wrap` cover the flex keywords. */
function stack(overrides: Partial<Inspect> = {}): Inspect {
  const base = inspected();
  return inspected({
    tag: 'Stack',
    component: {
      name: 'Stack',
      takesClassName: true,
      props: [
        { name: 'direction', type: 'enum', values: ['column', 'row'], default: 'column' },
        { name: 'align', type: 'enum', values: ['start', 'center', 'end', 'stretch'] },
        { name: 'justify', type: 'enum', values: ['start', 'center', 'end', 'between'] },
        { name: 'wrap', type: 'boolean', default: false },
      ],
    },
    styles: {
      ...base.styles,
      'flex-direction': { kind: 'prop', prop: 'direction' },
      'align-items': { kind: 'prop', prop: 'align' },
      'justify-content': { kind: 'prop', prop: 'justify' },
      'flex-wrap': { kind: 'prop', prop: 'wrap' },
    },
    ...overrides,
  });
}

const literal = (name: string, value: string): Inspect['props'][number] => ({
  name,
  kind: 'literal',
  value: { kind: 'string', value },
});

test("a keyword at a covering prop is written in the kit's word", () => {
  const view = stack({ props: [literal('direction', 'row')] });
  assert.deepEqual(opsForStyle(view, 'justify-content', plainValue('space-between')), [
    {
      op: 'setProp',
      id: ID,
      name: 'justify',
      value: { kind: 'string', value: 'between' },
      before: null,
      after: 'direction',
    },
  ]);
  assert.deepEqual(opsForStyle(view, 'flex-direction', plainValue('column')), [
    {
      op: 'setProp',
      id: ID,
      name: 'direction',
      value: { kind: 'string', value: 'column' },
      before: { kind: 'string', value: 'row' },
      after: null,
    },
  ]);
  const [wrap] = opsForStyle(view, 'flex-wrap', plainValue('wrap'));
  assert.deepEqual(wrap?.op === 'setProp' ? wrap.value : null, { kind: 'boolean', value: true });
  // Stack cannot say `baseline`, and a token is no keyword.
  assert.deepEqual(opsForStyle(view, 'align-items', plainValue('baseline')), []);
  assert.deepEqual(opsForStyle(view, 'align-items', { token: '--kit-space-md' }), []);
});

test('a keyword in the class rule is written plain, and only a word of its list', () => {
  const view = ruled(ID, 'plans', [{ property: 'display', value: 'grid', offKit: false }]);
  assert.deepEqual(opsForStyle(view, 'display', plainValue('flex')), [
    {
      op: 'setStyle',
      id: ID,
      className: 'plans',
      property: 'display',
      value: { raw: 'flex', mark: false },
      before: { raw: 'grid', mark: false },
      newRule: false,
    },
  ]);
  assert.deepEqual(opsForStyle(view, 'display', plainValue('contents')), []);
  assert.deepEqual(opsForStyle(view, 'display', { raw: 'flex' }), []);
  assert.deepEqual(opsForStyle(view, 'display', plainValue('grid')), []);
});

test('"This item" on a part of a row: its new class first, then the row\'s class, then the rule', () => {
  const ROW = { key: 'm-7', read: ['member', 'id'], caller: 'sections/Roster:ul/RosterRow' };
  const own = 'roster__badge--m-7';
  const view = inspected({
    styleClass: { className: own, exists: true },
    itemScope: { className: own, inTsx: false, path: [1], row: ROW, newClass: 'roster__badge' },
  });
  // Hide in this row is the display keyword `none` in the row's own rule.
  assert.deepEqual(opsForStyle(view, 'display', plainValue('none')), [
    { op: 'addClass', id: ID, className: 'roster__badge' },
    { op: 'addItemClass', id: ID, path: [1], className: own, row: ROW },
    {
      op: 'setStyle',
      id: ID,
      className: own,
      property: 'display',
      value: { raw: 'none', mark: false },
      before: null,
      newRule: true,
    },
  ]);
  // A same-file list's item: no row and no new class, as before.
  const listed = inspected({
    styleClass: { className: 'plans__card--pro', exists: true },
    itemScope: { className: 'plans__card--pro', inTsx: false, path: [1] },
  });
  assert.deepEqual(opsForStyle(listed, 'display', plainValue('none'))[0], {
    op: 'addItemClass',
    id: ID,
    path: [1],
    className: 'plans__card--pro',
  });
});

test("a word someone wrote outside the list is the change's before, as it is", () => {
  const view = ruled(ID, 'plans', [{ property: 'align-items', value: 'start', offKit: false }]);
  const [op] = opsForStyle(view, 'align-items', plainValue('center'));
  assert.deepEqual(op?.op === 'setStyle' ? op.before : null, { raw: 'start', mark: false });
});

test('a background image is only a file the version has, as url(../img/<file>)', () => {
  const view = inspected({ images: ['hero.png'] });
  const hero = plainValue('url(../img/hero.png)');
  assert.equal(allowedValue(view, 'background-image', hero), true);
  assert.equal(allowedValue(view, 'background-image', plainValue('url(../img/gone.png)')), false);
  assert.equal(allowedValue(view, 'background-image', { raw: 'url(../img/hero.png)' }), false);
  assert.equal(allowedValue(inspected(), 'background-image', hero), false);
  assert.equal(opsForStyle(view, 'background-image', hero).at(-1)?.op, 'setStyle');
  // Token properties take a raw value as in stage 4a.
  assert.equal(allowedValue(view, 'padding-top', { raw: '13px' }), true);
});

test('elements of one class rule get its declaration once in a gesture', () => {
  const a = ruled(`${ID}/a`, 'card', []);
  const b = ruled(`${ID}/b`, 'card', []);
  const c = ruled(`${ID}/c`, 'note', []);
  const ops = opsForAll([a, b, c], 'padding-top', { token: '--kit-space-md' });
  assert.deepEqual(
    ops.map((op) => [op.op, op.op === 'setStyle' ? op.className : null]),
    [
      ['setStyle', 'card'],
      ['setStyle', 'note'],
    ],
  );
  // Two elements without a class: each gets the class, and the new rule is made once.
  const x = inspected({ id: `${ID}/x`, styleClass: { className: 'plans', exists: false } });
  const y = inspected({ id: `${ID}/y`, styleClass: { className: 'plans', exists: false } });
  const made = opsForAll([x, y], 'gap', { token: '--kit-space-md' });
  assert.deepEqual(
    made.map((op) => [op.op, 'id' in op ? op.id : null]),
    [
      ['addClass', `${ID}/x`],
      ['setStyle', `${ID}/x`],
      ['addClass', `${ID}/y`],
    ],
  );
});

test('a prop on several elements is one op each, and a same value none', () => {
  const one = stack({ id: `${ID}/1`, props: [literal('justify', 'start')] });
  const two = stack({ id: `${ID}/2`, props: [literal('justify', 'center')] });
  const ops = opsForPropAll([one, two], 'justify', { kind: 'string', value: 'center' });
  assert.deepEqual(
    ops.map((op) => ('id' in op ? op.id : null)),
    [`${ID}/1`],
  );
});

test('several elements share the rows none of them has read-only', () => {
  const plain = ruled(`${ID}/a`, 'card', []);
  const icon = inspected({
    id: `${ID}/i`,
    tag: 'Icon',
    component: { name: 'Icon', takesClassName: false, props: [] },
  });
  assert.deepEqual(sharedProperties([plain, icon], ['gap', 'display'], 'scss'), []);
  assert.deepEqual(sharedProperties([plain, stack()], ['gap', 'display'], 'scss'), [
    'gap',
    'display',
  ]);
  // A Tailwind draft's rows are written as utility classes since stage 4c.
  assert.deepEqual(sharedProperties([plain], ['gap'], 'tailwind'), ['gap']);
  assert.deepEqual(sharedProperties([plain, icon], ['gap'], 'tailwind'), []);
});

// ---- A width or a state (spec 4c, goal 2) -------------------------------------------------------

const AT_768: StyleContext = { width: 768, state: null, option: null };
const HOVER_768: StyleContext = { width: 768, state: 'hover', option: null };
const MD: StyleValue = { token: '--kit-space-md' };

type Override = NonNullable<Inspect['overrides']>[number];

const override = (
  context: StyleContext,
  property: Override['property'],
  value: string,
  utility: string | null = null,
): Override => ({ context, property, value, offKit: !value.startsWith('var('), utility });

test('a new value of a width may make its block, a changed one goes where it is', () => {
  const view = ruled(ID, 'plans', [{ property: 'gap', value: '1px', offKit: true }]);
  const at = { id: ID, className: 'plans', property: 'gap', context: AT_768 };
  assert.deepEqual(opsForStyle(view, 'gap', MD, { context: AT_768 }), [
    { op: 'setStyle', ...at, value: MD, before: null, newRule: false, newBlock: true },
  ]);
  // Another property is there already, maybe in an earlier rule of the class: the server makes the
  // block in the last rule when it has none, and only adds when it has one.
  const padded = { ...view, overrides: [override(AT_768, 'padding', '2px')] };
  assert.deepEqual(opsForStyle(padded, 'gap', MD, { context: AT_768 }), [
    { op: 'setStyle', ...at, value: MD, before: null, newRule: false, newBlock: true },
  ]);
  // The hover block of the same width is another block.
  const [hover] = opsForStyle(padded, 'gap', MD, { context: HOVER_768 });
  assert.equal(hover?.op === 'setStyle' ? hover.newBlock : null, true);
  // The value it holds is the change's before, and the same value is no change.
  const held = { ...view, overrides: [override(AT_768, 'gap', '2px')] };
  assert.deepEqual(opsForStyle(held, 'gap', MD, { context: AT_768 }), [
    { op: 'setStyle', ...at, value: MD, before: { raw: '2px' }, newRule: false, newBlock: false },
  ]);
  assert.deepEqual(opsForStyle(held, 'gap', { raw: '2px' }, { context: AT_768 }), []);
});

test("an option's value is another block, whose own value is the change's before", () => {
  const view = ruled(ID, 'plans', []);
  const dark: StyleContext = { ...AT_768, option: { id: 'theme', value: 'dark' } };
  const at = { id: ID, className: 'plans', property: 'gap', context: dark };
  // The rule's own 768 value is not the option's.
  const own = { ...view, overrides: [override(AT_768, 'gap', '2px')] };
  assert.deepEqual(opsForStyle(own, 'gap', MD, { context: dark }), [
    { op: 'setStyle', ...at, value: MD, before: null, newRule: false, newBlock: true },
  ]);
  const both = [override(AT_768, 'gap', '2px'), override(dark, 'gap', '4px')];
  const held = { ...view, overrides: both };
  assert.deepEqual(opsForStyle(held, 'gap', MD, { context: dark }), [
    { op: 'setStyle', ...at, value: MD, before: { raw: '4px' }, newRule: false, newBlock: false },
  ]);
});

test('a removed value of a width takes its block along, and never the rule', () => {
  const view = {
    ...ruled(ID, 'plans', []),
    overrides: [override(AT_768, 'gap', 'var(--kit-space-md)')],
  };
  assert.deepEqual(opsForStyle(view, 'gap', null, { context: AT_768 }), [
    {
      op: 'removeStyle',
      id: ID,
      className: 'plans',
      property: 'gap',
      context: AT_768,
      before: MD,
      dropRule: false,
      dropBlock: true,
    },
  ]);
  // Nothing is set there, and the base value is not this context's to remove.
  assert.deepEqual(opsForStyle(view, 'gap', null, { context: HOVER_768 }), []);
  assert.deepEqual(opsForStyle(view, 'padding', null, { context: AT_768 }), []);
});

test('an element without a class gets the class, the rule and the block in one gesture', () => {
  const ops = opsForStyle(inspected(), 'gap', MD, { context: HOVER_768 });
  assert.deepEqual(ops, [
    { op: 'addClass', id: ID, className: 'plans' },
    {
      op: 'setStyle',
      id: ID,
      className: 'plans',
      property: 'gap',
      context: HOVER_768,
      value: MD,
      before: null,
      newRule: true,
      newBlock: true,
    },
  ]);
});

test('the base context gives the ops of stage 4a', () => {
  const view = ruled(ID, 'plans', []);
  const base = { width: null, state: null, option: null };
  assert.deepEqual(opsForStyle(view, 'gap', MD, { context: base }), opsForStyle(view, 'gap', MD));
  assert.equal('context' in (opsForStyle(view, 'gap', MD, { context: base })[0] ?? {}), false);
});

test('a property a prop covers is read-only at a width or in a state', () => {
  const view = stack();
  assert.equal(readOnlyReason(view, 'flex-direction', 'scss'), null);
  assert.equal(readOnlyReason(view, 'flex-direction', 'scss', AT_768), 'prop-covered');
  assert.equal(readOnlyReason(view, 'flex-direction', 'tailwind', HOVER_768), 'prop-covered');
  assert.deepEqual(opsForStyle(view, 'flex-direction', plainValue('row'), { context: AT_768 }), []);
  // A property no prop covers is written beside the component's class.
  assert.equal(readOnlyReason(view, 'padding', 'scss', AT_768), null);
  // A block kitvas does not read stops the base only; the server checks a context's own.
  const nested = ruled(ID, 'plans', []);
  const blocked = { ...nested, scss: nested.scss && { ...nested.scss, nested: ['gap'] } };
  assert.equal(readOnlyReason(blocked, 'gap', 'scss'), 'nested');
  assert.equal(readOnlyReason(blocked, 'gap', 'scss', AT_768), null);
});

// ---- Tailwind -----------------------------------------------------------------------------------

/** A Tailwind 4 kit's tokens, mapped onto `--spacing-md` and `--color-primary` or onto none. */
const TOKENS: TokenOption[] = [
  {
    var: '--kit-space-md',
    path: 'space.md',
    type: 'dimension',
    css: '12px',
    utility: { namespace: 'spacing', name: 'md' },
  },
  {
    var: '--kit-color-primary',
    path: 'color.primary',
    type: 'color',
    css: '#18181b',
    utility: { namespace: 'color', name: 'primary' },
  },
  { var: '--kit-space-xs', path: 'space.xs', type: 'dimension', css: '4px' },
];
const TAILWIND = { format: 'tailwind' as const, tokens: TOKENS };

const classed = (classes: string): Inspect =>
  inspected({ className: { kind: 'string', value: classes } });

test('a Tailwind draft takes a style as one utility class, under the context prefixes', () => {
  const view = classed('flex');
  assert.deepEqual(opsForStyle(view, 'gap', MD, TAILWIND), [
    { op: 'setUtility', id: ID, value: 'gap-md', before: null },
  ]);
  assert.deepEqual(opsForStyle(view, 'gap', { raw: '13px' }, { ...TAILWIND, context: AT_768 }), [
    { op: 'setUtility', id: ID, value: 'md:gap-[13px]', before: null },
  ]);
  const hover = { ...TAILWIND, context: HOVER_768 };
  assert.deepEqual(opsForStyle(view, 'background-color', { token: '--kit-color-primary' }, hover), [
    { op: 'setUtility', id: ID, value: 'md:hover:bg-primary', before: null },
  ]);
  assert.deepEqual(opsForStyle(view, 'display', plainValue('none'), hover), [
    { op: 'setUtility', id: ID, value: 'md:hover:hidden', before: null },
  ]);
  // A token the client cannot name, and an image, give no class.
  assert.deepEqual(opsForStyle(view, 'gap', MD, { format: 'tailwind' }), []);
  assert.equal(readOnlyReason(view, 'background-image', 'tailwind'), 'utility-unknown');
  // A token mapped onto no theme key goes as its variable.
  assert.deepEqual(opsForStyle(view, 'gap', { token: '--kit-space-xs' }, TAILWIND), [
    { op: 'setUtility', id: ID, value: 'gap-[var(--kit-space-xs)]', before: null },
  ]);
});

test("a Tailwind 3 draft's class carries the prefix and the screens its inspect answer read", () => {
  const base = classed('tw-flex tw-p-4');
  const view: Inspect = {
    ...base,
    tailwind: { version: 3, prefix: 'tw-', screens: { tablet: 768 }, aliases: {} },
    styles: { ...base.styles, padding: { kind: 'utility', className: 'tw-p-4' } },
  };
  assert.deepEqual(opsForStyle(view, 'padding', { raw: '8px' }, TAILWIND), [
    { op: 'setUtility', id: ID, value: 'tw-p-[8px]', before: 'tw-p-4' },
  ]);
  assert.deepEqual(opsForStyle(view, 'padding', null, TAILWIND), [
    { op: 'setUtility', id: ID, value: null, before: 'tw-p-4' },
  ]);
  // The kit's Tailwind 4 key is none of this theme: the colour goes as its variable.
  const hover = { ...TAILWIND, context: HOVER_768 };
  const primary: StyleValue = { token: '--kit-color-primary' };
  assert.deepEqual(opsForStyle(view, 'background-color', primary, hover), [
    {
      op: 'setUtility',
      id: ID,
      value: 'tablet:hover:tw-bg-[color:var(--kit-color-primary)]',
      before: null,
    },
  ]);
  // Mapped onto `theme(colors.primary)`, it is the theme's own class.
  const colors: TokenOption = {
    var: '--kit-color-primary',
    path: 'color.primary',
    type: 'color',
    css: '#18181b',
    utility: { namespace: 'colors', name: 'primary' },
  };
  const keyed = { ...hover, tokens: [colors] };
  assert.deepEqual(opsForStyle(view, 'background-color', primary, keyed), [
    { op: 'setUtility', id: ID, value: 'tablet:hover:tw-bg-primary', before: null },
  ]);
  // Tailwind 3's solid outline.
  assert.deepEqual(opsForStyle(view, 'outline-style', plainValue('solid'), hover), [
    { op: 'setUtility', id: ID, value: 'tablet:hover:tw-outline', before: null },
  ]);
  // That `tw-outline` is the line's style only: a width goes beside it and it stays.
  const outlined: Inspect = {
    ...view,
    className: { kind: 'string', value: 'tw-outline' },
    styles: { ...view.styles, 'outline-style': { kind: 'utility', className: 'tw-outline' } },
  };
  assert.deepEqual(opsForStyle(outlined, 'outline-width', { raw: '2px' }, TAILWIND), [
    { op: 'setUtility', id: ID, value: 'tw-outline-[length:2px]', before: null },
  ]);
});

test("a property's own utility is swapped, another one stays and a class is added", () => {
  const base = classed('p-4');
  const view: Inspect = {
    ...base,
    styles: {
      ...base.styles,
      padding: { kind: 'utility', className: 'p-4' },
      'padding-top': { kind: 'utility', className: 'p-4' },
    },
    overrides: [override(AT_768, 'padding', '6', 'md:p-6')],
  };
  assert.deepEqual(opsForStyle(view, 'padding', { raw: '8px' }, TAILWIND), [
    { op: 'setUtility', id: ID, value: 'p-[8px]', before: 'p-4' },
  ]);
  assert.deepEqual(opsForStyle(view, 'padding', null, TAILWIND), [
    { op: 'setUtility', id: ID, value: null, before: 'p-4' },
  ]);
  // `p-4` sets every side: the top's row adds its own class and cannot take `p-4` away.
  assert.deepEqual(opsForStyle(view, 'padding-top', { raw: '8px' }, TAILWIND), [
    { op: 'setUtility', id: ID, value: 'pt-[8px]', before: null },
  ]);
  assert.deepEqual(opsForStyle(view, 'padding-top', null, TAILWIND), []);
  // At 768 the override's class is the one swapped or removed.
  const wide = { ...TAILWIND, context: AT_768 };
  assert.deepEqual(opsForStyle(view, 'padding', MD, wide), [
    { op: 'setUtility', id: ID, value: 'md:p-md', before: 'md:p-6' },
  ]);
  assert.deepEqual(opsForStyle(view, 'padding', null, wide), [
    { op: 'setUtility', id: ID, value: null, before: 'md:p-6' },
  ]);
  assert.deepEqual(opsForStyle(view, 'padding', null, { ...TAILWIND, context: HOVER_768 }), []);
});

test('a className built in code and a component without one stay read-only in Tailwind', () => {
  const computed = inspected({ className: { kind: 'expr', source: 'cn("flex", wide)' } });
  assert.equal(readOnlyReason(computed, 'gap', 'tailwind'), 'computed');
  assert.deepEqual(opsForStyle(computed, 'gap', MD, TAILWIND), []);
  const icon = inspected({ component: { name: 'Icon', takesClassName: false, props: [] } });
  assert.equal(readOnlyReason(icon, 'gap', 'tailwind', AT_768), 'no-classname');
});

test('the text a row shows for several elements, or mixed', () => {
  const a = ruled(`${ID}/a`, 'a', [{ property: 'display', value: 'flex', offKit: false }]);
  const b = ruled(`${ID}/b`, 'b', [{ property: 'display', value: 'flex', offKit: false }]);
  const c = ruled(`${ID}/c`, 'c', [{ property: 'display', value: 'grid', offKit: false }]);
  assert.deepEqual(sharedText([a, b], 'display'), { text: 'flex' });
  assert.equal(sharedText([a, c], 'display'), 'mixed');
  assert.deepEqual(sharedText([a, b], 'gap'), { text: null });
  // A covering prop's value is the text of the row.
  const row = stack({ props: [literal('direction', 'row')] });
  assert.equal(heldText(row, 'flex-direction'), 'row');
  assert.equal(heldText(stack(), 'flex-direction'), null);
});

// ---- Shorthands (ADR 0070) ----------------------------------------------------------------------

type Source = NonNullable<Inspect['styles'][StyleProperty]>;

/** The source of a property a shorthand of `.plans` holds, as the inspect answer says it. */
const part = (via: Shorthand, value: string, offKit = false): Source => ({
  kind: 'scss',
  className: 'plans',
  value,
  offKit,
  via,
});

/** `.plans { padding: var(--kit-space-sm) 13px; }` with the marker, as the server reads it. */
function boxed(): Inspect {
  const value = 'var(--kit-space-sm) 13px';
  const view = ruled(ID, 'plans', [{ property: 'padding', value, offKit: true }]);
  return {
    ...view,
    styles: {
      ...view.styles,
      padding: { kind: 'scss', className: 'plans', value, offKit: true },
      'padding-block': part('padding', 'var(--kit-space-sm)'),
      'padding-inline': part('padding', '13px', true),
      'padding-top': part('padding', 'var(--kit-space-sm)'),
      'padding-right': part('padding', '13px', true),
      'padding-bottom': part('padding', 'var(--kit-space-sm)'),
      'padding-left': part('padding', '13px', true),
    },
  };
}

test('a property a shorthand holds is read and written as its part', () => {
  const view = boxed();
  assert.deepEqual(ruleHeld(view, 'padding-right'), {
    value: '13px',
    offKit: true,
    via: 'padding',
  });
  // The shorthand itself is its own declaration, and nothing holds the gap.
  assert.deepEqual(ruleHeld(view, 'padding'), { value: 'var(--kit-space-sm) 13px', offKit: true });
  assert.equal(ruleHeld(view, 'gap'), null);
  assert.equal(heldText(view, 'padding-top'), 'var(--kit-space-sm)');
  // The part as read is the change's before; the token it holds already is no change.
  assert.deepEqual(opsForStyle(view, 'padding-right', MD), [
    {
      op: 'setStyle',
      id: ID,
      className: 'plans',
      property: 'padding-right',
      value: MD,
      before: { raw: '13px' },
      newRule: false,
    },
  ]);
  assert.deepEqual(opsForStyle(view, 'padding-top', { token: '--kit-space-sm' }), []);
  // A part of a shorthand without the marker is named as it is written.
  const plain = { ...view, styles: { ...view.styles, 'padding-right': part('padding', '13px') } };
  const [op] = opsForStyle(plain, 'padding-right', MD);
  assert.deepEqual(op?.op === 'setStyle' ? op.before : null, { raw: '13px', mark: false });
});

test('a side of a box or a pair has no reset; a part of a border has one', () => {
  const view = boxed();
  assert.deepEqual(opsForStyle(view, 'padding-right', null), []);
  assert.deepEqual(opsForStyle(view, 'padding-block', null), []);
  assert.equal(heldBySides([view], 'padding-right'), true);
  assert.equal(heldBySides([view, view], 'padding-block'), true);
  // The whole padding is its own declaration, with its reset.
  assert.equal(heldBySides([view], 'padding'), false);
  assert.equal(opsForStyle(view, 'padding', null)[0]?.op, 'removeStyle');
  // One element that can give the value up keeps the reset of the selection.
  const own = ruled(`${ID}/own`, 'note', [
    { property: 'padding-right', value: '2px', offKit: true },
  ]);
  assert.equal(heldBySides([view, own], 'padding-right'), false);
  assert.equal(heldBySides([], 'padding-right'), false);

  const lined = ruled(ID, 'plans', [{ property: 'border', value: '1px solid red', offKit: true }]);
  const border = {
    ...lined,
    styles: { ...lined.styles, 'border-color': part('border', 'red', true) },
  };
  assert.equal(heldBySides([border], 'border-color'), false);
  assert.deepEqual(opsForStyle(border, 'border-color', null), [
    {
      op: 'removeStyle',
      id: ID,
      className: 'plans',
      property: 'border-color',
      before: { raw: 'red' },
      dropRule: false,
    },
  ]);
});

test('the shorthands a part cannot leave are the ones the server refuses to take one from', () => {
  const values: Record<Shorthand, string> = {
    padding: '1px 2px',
    margin: '1px 2px',
    'padding-block': '1px 2px',
    'padding-inline': '1px 2px',
    'margin-block': '1px 2px',
    'margin-inline': '1px 2px',
    border: '1px solid red',
    outline: '1px solid red',
    background: 'red url(../img/a.png)',
    'flex-flow': 'row wrap',
  };
  for (const shorthand of SHORTHANDS) {
    const [first] = heldBy(shorthand);
    assert.ok(first !== undefined, shorthand);
    const without = withPart(shorthand, values[shorthand], first, null, () => null);
    assert.equal(keepsPart(shorthand), without === null, shorthand);
  }
  assert.equal(keepsPart(undefined), false);
});

test('a part a shorthand holds at a width is changed there, and a side stays in it', () => {
  const view = {
    ...ruled(ID, 'plans', []),
    overrides: [
      { ...override(AT_768, 'padding-top', '2px'), via: 'padding' as const },
      { ...override(AT_768, 'border-color', 'red'), via: 'border' as const },
    ],
  };
  const at = { id: ID, className: 'plans', context: AT_768 };
  assert.deepEqual(opsForStyle(view, 'padding-top', MD, { context: AT_768 }), [
    {
      op: 'setStyle',
      ...at,
      property: 'padding-top',
      value: MD,
      before: { raw: '2px' },
      newRule: false,
      newBlock: false,
    },
  ]);
  assert.deepEqual(opsForStyle(view, 'padding-top', null, { context: AT_768 }), []);
  assert.deepEqual(opsForStyle(view, 'border-color', null, { context: AT_768 }), [
    {
      op: 'removeStyle',
      ...at,
      property: 'border-color',
      before: { raw: 'red' },
      dropRule: false,
      dropBlock: true,
    },
  ]);
});

test('a property its rule holds in a shorthand is not read-only for a nested block', () => {
  const view = boxed();
  const blocked = { ...view, scss: view.scss && { ...view.scss, nested: ['padding-top', 'gap'] } };
  assert.equal(readOnlyReason(blocked, 'padding-top', 'scss'), null);
  assert.equal(readOnlyReason(blocked, 'gap', 'scss'), 'nested');
});
