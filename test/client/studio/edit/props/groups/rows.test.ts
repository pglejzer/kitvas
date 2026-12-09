// The rows of a kit component's props: at a width, a state or an option every prop is
// locked, and the panel says why in one line the eye reads, not only in each chip's tooltip.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Env, propRows } from '../../../../../../client/studio/edit/props/groups/rows.ts';
import { initialState } from '../../../../../../client/studio/edit/store.ts';
import {
  type EditOp,
  STYLE_PROPERTIES,
  type StyleContext,
} from '../../../../../../src/edit/index.ts';
import type { Inspect } from '../../../../../../src/studio/api/edit/edit-schemas.ts';
import { standing } from '../../../../frame/fake-page.ts';

/** A node as the panel builds one: what was set on it, and what was put into it in order. */
class Drawn {
  className = '';
  textContent = '';
  title = '';
  type = '';
  dataset: Record<string, string> = {};
  children: Drawn[] = [];
  append = (...nodes: Drawn[]): void => {
    this.children.push(...nodes);
  };
  setAttribute = (): void => undefined;
  /** What each event the node hears runs. */
  heard = new Map<string, () => void>();
  addEventListener = (type: string, run: () => void): void => {
    this.heard.set(type, run);
  };
}

/** The node and every node inside it, in order. */
const all = (node: Drawn): Drawn[] => [node, ...node.children.flatMap(all)];

/** The page the rows are drawn on; it hands the editor no texts, so each shows as its key. */
const PAGE = {
  document: {
    createElement: () => new Drawn(),
    createElementNS: () => new Drawn(),
    getElementById: () => null,
  },
};

/** What the eye reads in a node, in order: its text and its children's, never a screen reader's. */
const seen = (node: Drawn): string[] =>
  node.className.split(' ').includes('k-sr')
    ? []
    : [node.textContent, ...node.children.flatMap(seen)].filter((one) => one !== '');

const STYLES = Object.fromEntries(
  STYLE_PROPERTIES.map((property) => [property, { kind: 'kit' }]),
) as Inspect['styles'];

/** The kit's `Button` in a part file: `variant` written, `size` at the catalog's default. */
const BUTTON: Inspect = {
  id: 'sections/crm/CustomersView:div/Button',
  version: 2,
  hash: '0123456789abcdef',
  movable: null,
  file: 'src/tsx/sections/crm/CustomersView.tsx',
  etag: `"${'a'.repeat(27)}"`,
  tag: 'Button',
  component: {
    name: 'Button',
    takesClassName: true,
    props: [
      { name: 'variant', type: 'enum', values: ['primary', 'ghost'] },
      { name: 'size', type: 'enum', values: ['sm', 'md'], default: 'md' },
    ],
  },
  props: [{ name: 'variant', kind: 'literal', value: { kind: 'string', value: 'primary' } }],
  spread: false,
  text: 'New customer',
  textRefusal: null,
  className: null,
  styleClass: null,
  scss: null,
  styles: STYLES,
};

/** The panel's env for one element in `context`: the prop rows read nothing else of it. */
const envAt = (context: StyleContext, inspected: Inspect = BUTTON): Env =>
  ({
    state: { ...initialState('shop'), context },
    inspected,
    views: [inspected],
    commit: () => undefined,
    notes: new Map<string, string>(),
    refusal: null,
    redraw: () => undefined,
  }) as unknown as Env;

const drawn = (env: Env): Drawn[] => standing(PAGE, () => propRows(env)) as unknown as Drawn[];
const rowKeys = (rows: readonly Drawn[]): string[] =>
  rows.flatMap((row) => (row.dataset.row === undefined ? [] : [row.dataset.row]));

const AT_1280: StyleContext = { width: 1280, state: null, option: null };

test('a prop locked by the width says so in the panel: one line the eye reads, above the props', () => {
  const rows = drawn(envAt(AT_1280));
  assert.deepEqual(
    rows.flatMap(seen).filter((one) => one === 'context.propOnce'),
    ['context.propOnce'],
    'once for every prop, not under each one',
  );
  assert.deepEqual(rows[0] && seen(rows[0]), ['context.propOnce']);
  // Each prop keeps its row, a locked chip with the reason as its tooltip.
  assert.deepEqual(rowKeys(rows), ['prop:variant', 'prop:size']);
});

test('a prop locked by an option says so with the option in the line', () => {
  const rows = drawn(envAt({ width: null, state: null, option: { id: 'theme', value: 'dark' } }));
  assert.deepEqual(
    rows.flatMap(seen).filter((one) => one.startsWith('context.propOnce')),
    ['context.propOnceOption'],
  );
});

test('at All widths, Default the props are edited and no line says they are locked', () => {
  const rows = drawn(envAt({ width: null, state: null, option: null }));
  assert.equal(
    rows.flatMap(seen).some((one) => one.startsWith('context.propOnce')),
    false,
  );
  assert.deepEqual(rowKeys(rows), ['prop:variant', 'prop:size']);
});

const CHIP: Inspect = {
  ...BUTTON,
  tag: 'Chip',
  props: [],
  component: {
    name: 'Chip',
    takesClassName: true,
    props: [
      { name: 'size', type: 'enum', values: ['sm', 'md'], open: true },
      { name: 'tags', type: 'union', values: ['a', 'b'] },
      { name: 'ranges', type: 'array' },
    ],
  },
} as unknown as Inspect;

const ANY: StyleContext = { width: null, state: null, option: null };

test('an open enum and a union with values have a row, written or not; an unwritten array has none', () => {
  const rows = drawn(envAt(ANY, CHIP));
  assert.deepEqual(rowKeys(rows), ['prop:size', 'prop:tags']);
});

test('an array prop the tag writes shows it as code and no Custom…', () => {
  const written: Inspect = {
    ...CHIP,
    props: [{ name: 'ranges', kind: 'expr', source: ' [1, 2] ' }],
  };
  const rows = drawn(envAt(ANY, written));
  const row = rows.find((one) => one.dataset.row === 'prop:ranges');
  assert.ok(row);
  assert.equal(
    seen(row).some((one) => one.startsWith('props.custom')),
    false,
  );
});

test('an open enum shows Custom…; a closed enum does not', () => {
  const rows = drawn(envAt(ANY, CHIP));
  const row = rows.find((one) => one.dataset.row === 'prop:size');
  assert.ok(row);
  assert.equal(
    seen(row).some((one) => one.startsWith('props.custom')),
    true,
  );
  const closed = drawn(envAt({ width: null, state: null, option: null }));
  assert.equal(
    closed.flatMap(seen).some((one) => one.startsWith('props.custom')),
    false,
  );
});

test('a value chip under the pointer or the focus shows on the element, and leaving it takes it back', () => {
  // Failed while a chip heard only its click: nothing was previewed.
  const shown: (readonly EditOp[] | null)[] = [];
  const env = { ...envAt(ANY), preview: (ops: readonly EditOp[] | null) => shown.push(ops) };
  const chip = drawn(env)
    .flatMap(all)
    .find((node) => node.dataset.control === 'opt-sm');
  assert.ok(chip);
  for (const type of ['pointerenter', 'pointerleave', 'focus', 'blur']) chip.heard.get(type)?.();
  const sizeSm = (ops: readonly EditOp[] | null | undefined): boolean => {
    const op = ops?.length === 1 ? ops[0] : undefined;
    return op?.op === 'setProp' && op.name === 'size' && op.value.value === 'sm';
  };
  assert.equal(shown.length, 4);
  assert.ok(sizeSm(shown[0]));
  assert.equal(shown[1], null);
  assert.ok(sizeSm(shown[2]));
  assert.equal(shown[3], null);
});

test('an element without a prop has no line at any width', () => {
  const div: Inspect = { ...BUTTON, tag: 'div', component: null, props: [], text: null };
  assert.deepEqual(drawn(envAt(AT_1280, div)), []);
});
