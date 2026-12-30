import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ComponentType } from 'react';
import { loadDep, PLUGIN_ROOT } from '../../../src/shared/index.ts';

// The parts of a shop, bundled from their source and drawn by React's server renderer.
const ROOTS = [PLUGIN_ROOT];
const esbuild = await loadDep<typeof import('esbuild')>('esbuild', ROOTS);
const React = await loadDep<typeof import('react')>('react', ROOTS);
const jsxRuntime = await loadDep<typeof import('react/jsx-runtime')>('react/jsx-runtime', ROOTS);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  ROOTS,
);

type Props = Record<string, unknown>;

const kitDir = join(PLUGIN_ROOT, 'kits', 'kitvas-ui');
const built = await esbuild.build({
  stdin: {
    contents: [
      "export { ScaleRange } from './tsx/display/ScaleRange/ScaleRange.tsx';",
      "export { ProductCard } from './tsx/display/ProductCard/ProductCard.tsx';",
      "export { ProductRow } from './tsx/display/ProductRow/ProductRow.tsx';",
      "export { Stepper } from './tsx/input/Stepper/Stepper.tsx';",
    ].join('\n'),
    resolveDir: kitDir,
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'cjs',
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime'],
  logLevel: 'silent',
});
type Part = 'ScaleRange' | 'ProductCard' | 'ProductRow' | 'Stepper';
const box = { exports: {} as Record<Part, ComponentType<Props>> };
new Function('module', 'exports', 'require', built.outputFiles[0]?.text ?? '')(
  box,
  box.exports,
  (id: string) => (id === 'react' ? React : jsxRuntime),
);
const { ScaleRange, ProductCard, ProductRow, Stepper } = box.exports;

const html = (type: ComponentType<Props>, props: Props): string =>
  renderToStaticMarkup(React.createElement(type, props));

const sheet = (...path: string[]): string => readFileSync(join(kitDir, 'tsx', ...path), 'utf8');

const scale = { label: 'Grind', steps: ['Fine', 'Medium', 'Coarse', 'Extra coarse'] };
const product = { title: 'Hand mill', href: '#mill', price: '48 EUR' };

test('ScaleRange names its reach, also when it is one step', () => {
  const markup = html(ScaleRange, { ...scale, from: 1, to: 2 });
  assert.ok(markup.includes('role="img"'));
  assert.ok(markup.includes('aria-label="Grind: Medium to Coarse"'));
  assert.ok(html(ScaleRange, { ...scale, from: 2, to: 2 }).includes('aria-label="Grind: Coarse"'));
});

test('ScaleRange draws one bar over its columns and marks the covered names', () => {
  const markup = html(ScaleRange, { ...scale, from: 1, to: 2 });
  assert.equal(markup.match(/kit-scale-range__bar/g)?.length, 1);
  assert.ok(markup.includes('--_reach:2 / 4'));
  assert.ok(markup.includes('--_steps:4'));
  assert.deepEqual(
    [...markup.matchAll(/kit-scale-range__step--covered">([^<]*)</g)].map((match) => match[1]),
    ['Medium', 'Coarse'],
  );
});

test('ScaleRange with hideSteps draws no names', () => {
  const markup = html(ScaleRange, { ...scale, from: 0, to: 1, hideSteps: true });
  assert.ok(!markup.includes('kit-scale-range__step'));
  assert.ok(!markup.includes('>Fine'));
});

test('ProductRow holds one link that covers it, and shows its facts, children and action', () => {
  const markup = html(ProductRow, {
    ...product,
    facts: [{ term: 'Burrs', value: 'Steel' }],
    children: 'Under the facts',
    action: React.createElement('button', { type: 'button' }, 'Add to cart'),
  });
  assert.equal(markup.match(/<a /g)?.length, 1);
  assert.ok(markup.includes('kit-link--cover'));
  assert.ok(markup.includes('Burrs') && markup.includes('Steel'));
  assert.ok(markup.includes('Under the facts'));
  assert.ok(markup.includes('Add to cart'));
});

test('ProductRow draws no badge line without badges', () => {
  assert.ok(!html(ProductRow, product).includes('kit-product-row__badges'));
  assert.ok(!html(ProductRow, { ...product, badges: [] }).includes('kit-product-row__badges'));
  assert.ok(html(ProductRow, { ...product, badges: [{ label: 'New' }] }).includes('New'));
});

test('ProductRow marks the picture of goods that are sold out', () => {
  assert.ok(!html(ProductRow, product).includes('--sold-out'));
  assert.ok(
    html(ProductRow, { ...product, soldOut: true }).includes('kit-product-row__picture--sold-out'),
  );
});

test('a neutral delivery line of ProductRow is ink, not green', () => {
  const delivery = { ...product, delivery: 'Arrives on Monday' };
  assert.ok(!html(ProductRow, delivery).includes('kit-product-row__delivery--neutral'));
  assert.ok(
    html(ProductRow, { ...delivery, deliveryTone: 'neutral' }).includes(
      'kit-product-row__delivery--neutral',
    ),
  );
  assert.match(
    sheet('display', 'ProductRow', '_product-row.scss'),
    /&--neutral \{\s*color: var\(--kit-color-ink\);/,
  );
});

test('a neutral delivery line of ProductCard is ink, not green', () => {
  const delivery = {
    title: 'Kettle',
    href: '/kettle',
    price: '89.00',
    delivery: 'Arrives on Monday',
  };
  assert.ok(!html(ProductCard, delivery).includes('kit-product-card__line--neutral'));
  assert.ok(
    html(ProductCard, { ...delivery, deliveryTone: 'neutral' }).includes(
      'kit-product-card__line--neutral',
    ),
  );
});

test('a narrow ProductRow shows the first four facts', () => {
  assert.match(
    sheet('display', 'ProductRow', '_product-row.scss'),
    /@container not \(min-width: 40rem\) \{\s*&__facts \.kit-facts__item:nth-child\(n \+ 5\) \{\s*display: none;/,
  );
});

test('a chosen outline Button takes the accent edge on the soft accent', () => {
  assert.match(
    sheet('action', 'Button', '_button.scss'),
    /&--outline#\{&\}\[aria-pressed="true"\] \{\s*--_edge: var\(--kit-color-accent\);\s*background: var\(--kit-color-accent-soft\);/,
  );
});

test('a dark Card draws the lines it holds in a mix of ink', () => {
  assert.match(
    sheet('layout', 'Card', '_card.scss'),
    /&:where\(\[data-opt-theme\^="dark"\] \*, \.kit-inverse \*\) \{\s*--kit-color-line: color-mix\(in srgb, var\(--kit-color-ink\) 16%, transparent\);/,
  );
});

test('Stepper hides its label to the eye only, and takes the touch height', () => {
  const markup = html(Stepper, { label: 'Quantity', hideLabel: true, size: 'touch' });
  assert.match(markup, /class="kit-field__label kit-visually-hidden"[^>]*>Quantity</);
  assert.ok(markup.includes('kit-stepper__box--touch'));
});

test('the row of Nav starts its columns at the start', () => {
  assert.match(
    sheet('navigation', 'Nav', '_nav.scss'),
    /&--row &__list \{[^}]*justify-content: start;/,
  );
});
