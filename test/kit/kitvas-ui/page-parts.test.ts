import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ComponentType, ReactNode } from 'react';
import { loadDep, PLUGIN_ROOT } from '../../../src/shared/index.ts';

// The parts that build a page, bundled from their source and drawn by React's server renderer, so
// the test reads what a person or a screen reader gets.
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
      "export { Band } from './tsx/layout/Band/Band.tsx';",
      "export { Container } from './tsx/layout/Container/Container.tsx';",
      "export { Grid } from './tsx/layout/Grid/Grid.tsx';",
      "export { Figures } from './tsx/display/Figures/Figures.tsx';",
      "export { Heading } from './tsx/typography/Heading/Heading.tsx';",
      "export { LineChart } from './tsx/display/LineChart/LineChart.tsx';",
      "export { SplitBar } from './tsx/display/SplitBar/SplitBar.tsx';",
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
type Part = 'Band' | 'Container' | 'Grid' | 'Figures' | 'Heading' | 'LineChart' | 'SplitBar';
const box = { exports: {} as Record<Part, ComponentType<Props>> };
new Function('module', 'exports', 'require', built.outputFiles[0]?.text ?? '')(
  box,
  box.exports,
  (id: string) => (id === 'react' ? React : jsxRuntime),
);
const { Band, Container, Grid, Figures, Heading, LineChart, SplitBar } = box.exports;

const html = (type: ComponentType<Props>, props: Props, ...children: ReactNode[]): string =>
  renderToStaticMarkup(React.createElement(type, props, ...children));

/** The classes of the first element that has a class attribute. */
const classesOf = (markup: string): string[] =>
  (/class="([^"]*)"/.exec(markup)?.[1] ?? '').split(' ');

test('a heading with a lead is one heading that holds the title and the lead after a space', () => {
  const markup = html(Heading, { level: 1, lead: 'Takings rose again.' }, 'Revenue');
  assert.equal(markup.match(/<h\d/g)?.length, 1);
  assert.ok(markup.includes('Revenue <span class="kit-heading__lead">Takings rose again.</span>'));
  assert.ok(classesOf(markup).includes('kit-heading--lead'));
});

test('a heading without a lead has no lead part and is not tracked as one', () => {
  const markup = html(Heading, { level: 2 }, 'Revenue');
  assert.ok(!markup.includes('kit-heading__lead'));
  assert.ok(!classesOf(markup).includes('kit-heading--lead'));
});

test('a dark Band carries the Inverse classes in its section, and its content stands in the column', () => {
  const markup = html(Band, { ground: 'dark', padding: '64' }, 'Inside');
  assert.ok(markup.startsWith('<section '));
  assert.deepEqual(classesOf(markup), [
    'kit-band',
    'kit-band--dark',
    'kit-inverse',
    'kit-inverse--dark',
  ]);
  assert.ok(markup.includes('--_band-pad:var(--kit-space-64)'));
  assert.ok(markup.endsWith('<div class="kit-band__column">Inside</div></section>'));
});

test('a Band is a panel section with 48 px of room by default, and takes another tag and no room', () => {
  const panel = html(Band, {}, 'x');
  assert.deepEqual(classesOf(panel), ['kit-band', 'kit-band--panel']);
  assert.ok(panel.includes('--_band-pad:var(--kit-space-48)'));
  const bare = html(Band, { as: 'footer', ground: 'canvas', padding: 'none' }, 'x');
  assert.ok(bare.startsWith('<footer '));
  assert.ok(bare.includes('kit-band--canvas'));
  assert.ok(bare.includes('--_band-pad:0px'));
});

test('a Band and a Container take the wide modifier on request and none by default', () => {
  assert.ok(!classesOf(html(Band, {}, 'x')).includes('kit-band--wide'));
  assert.ok(classesOf(html(Band, { width: 'wide' }, 'x')).includes('kit-band--wide'));
  assert.ok(!classesOf(html(Container, {}, 'x')).includes('kit-container--wide'));
  assert.ok(classesOf(html(Container, { width: 'wide' }, 'x')).includes('kit-container--wide'));
});

test('a Band and a Container take their width from one local variable that the modifier sets again', () => {
  const read = (component: string, file: string): string =>
    readFileSync(join(kitDir, 'tsx', 'layout', component, file), 'utf8');
  const band = read('Band', '_band.scss');
  const page = read('Container', '_container.scss');
  for (const sheet of [band, page]) {
    assert.ok(sheet.includes('--_width: var(--kit-size-page)'));
    assert.ok(sheet.includes('--_width: var(--kit-size-page-wide)'));
    assert.ok(!/max-width:[^;]*var\(--kit-size-page\)/.test(sheet));
  }
  assert.ok(band.includes('min(var(--_width), 100% - 2 * var(--kit-space-32))'));
});

test('on a phone the room of a Band is at most 24 px, and a smaller room stays', () => {
  const sheet = readFileSync(join(kitDir, 'tsx', 'layout', 'Band', '_band.scss'), 'utf8');
  const phone = /@media \(max-width: 768px\) \{([^@]*?)\n {4}\}/.exec(sheet)?.[1] ?? '';
  assert.ok(phone.includes('min(var(--_band-pad, var(--kit-space-48)), var(--kit-space-24))'));
});

test('the words of a mark stand before the line from the middle of the plot on', () => {
  const sideAt = (count: number, index: number): boolean => {
    const points = Array.from({ length: count }, (_, value) => ({ label: `P${value}`, value }));
    const markup = html(LineChart, {
      label: 'Orders',
      points,
      marks: [{ at: `P${index}`, label: 'Sale' }],
    });
    return markup.includes('kit-line-chart__mark--end');
  };
  assert.equal(sideAt(6, 2), false);
  assert.equal(sideAt(5, 2), true);
  assert.equal(sideAt(5, 3), true);
});

test('Figures while loading holds a skeleton in each value, keeps the labels and says it is busy', () => {
  const items = [
    { label: 'Takings', value: '12,480', unit: 'USD', note: 'after refunds' },
    { label: 'Orders', value: '1,284', change: '+12%', trend: 'up' },
  ];
  const markup = html(Figures, { label: 'Last month', items, loading: true });
  assert.ok(markup.includes('aria-busy="true"'));
  assert.equal(markup.match(/kit-stat__value"><span class="kit-skeleton/g)?.length, 2);
  assert.ok(markup.includes('Takings') && markup.includes('Orders'));
  for (const gone of ['12,480', 'USD', 'after refunds', '+12%', 'kit-stat__trend']) {
    assert.ok(!markup.includes(gone), gone);
  }
  // The change and the note an item has are held by a line each, so the row keeps its height.
  assert.equal(markup.match(/kit-stat__(change|note)"><span class="kit-skeleton/g)?.length, 2);
  assert.equal(markup.match(/kit-stat__hold/g)?.length, 4);
  assert.ok(!html(Figures, { label: 'Last month', items }).includes('aria-busy'));
});

test('a LineChart while loading keeps its frame and its labels, fills the plot with one skeleton and writes no value', () => {
  const points = ['Jan', 'Feb', 'Mar', 'Apr'].map((label, index) => ({
    label,
    value: 70001 + index,
  }));
  const format = (value: number): string => `$${value}`;
  for (const size of ['sm', 'md', 'hero']) {
    const props = { label: 'Revenue', size, points, format, level: { value: 70002, label: 'Aim' } };
    const loaded = html(LineChart, props);
    const markup = html(LineChart, { ...props, loading: true });
    assert.ok(markup.includes('aria-busy="true"'), size);
    assert.ok(!markup.includes('7000'), size);
    assert.ok(!markup.includes('kit-line-chart__svg') && !markup.includes('<table'), size);
    assert.ok(!markup.includes('kit-line-chart__level') && !markup.includes('kit-line-chart__dot'));
    assert.equal(markup.match(/kit-skeleton--block/g)?.length, 1, size);
    assert.deepEqual(classesOf(markup), classesOf(loaded), size);
    assert.equal(markup.includes('Feb'), size !== 'sm', size);
  }
  assert.ok(!html(LineChart, { label: 'Revenue', points }).includes('aria-busy'));
});

test('a SplitBar while loading keeps its names and its height classes, holds a skeleton in the bar and each value, share and note, and writes none', () => {
  const parts = [
    { label: 'Business', value: 41380, note: '+$3,310' },
    { label: 'Team', value: 29470 },
  ];
  for (const size of ['md', 'lg']) {
    const props = { label: 'By plan', parts, size, format: (value: number) => `$${value}` };
    const markup = html(SplitBar, { ...props, loading: true });
    assert.ok(markup.includes('aria-busy="true"'), size);
    assert.ok(markup.includes('Business') && markup.includes('Team'), size);
    for (const gone of ['$41380', '$29470', '58%', '42%', '+$3,310', 'kit-split-bar__part']) {
      assert.ok(!markup.includes(gone), `${size} ${gone}`);
    }
    assert.equal(markup.match(/kit-skeleton--block/g)?.length, 1, size);
    assert.deepEqual(classesOf(markup), classesOf(html(SplitBar, props)), size);
    // md: a value, a share and a note on the first part, a value and a share on the second; lg: a value and a line each.
    const blanks = markup.match(/kit-split-bar__blank/g)?.length;
    assert.equal(blanks, size === 'md' ? 5 : 4, size);
  }
});

test('a skeleton line is as high as a line of the text around it, and its bar stands in the middle', () => {
  const sheet = readFileSync(join(kitDir, 'tsx', 'feedback', 'Skeleton', '_skeleton.scss'), 'utf8');
  assert.ok(sheet.includes('height: 1lh;'));
  assert.ok(!sheet.includes('gap: var(--kit-space-8)'));
});

test('a small SegmentedControl track is as high as the other small controls: its padding is one local', () => {
  const sheet = readFileSync(
    join(kitDir, 'tsx', 'input', 'SegmentedControl', '_segmented-control.scss'),
    'utf8',
  );
  assert.ok(!sheet.includes('- 6px'));
  assert.ok(/--_pad: 1px;/.test(sheet));
  assert.ok(sheet.includes('padding: var(--_pad);'));
  assert.ok(sheet.includes('calc(var(--_control) - 2 * (var(--_pad) + 1px))'));
});

test('Figures is a list with a name, each item reads its label before its value', () => {
  const markup = html(Figures, {
    label: 'Last month in numbers',
    items: [
      { label: 'Takings', value: '12,480' },
      { label: 'Orders', value: '1,284' },
    ],
  });
  assert.ok(markup.startsWith('<ul '));
  assert.ok(markup.includes('aria-label="Last month in numbers"'));
  assert.ok(markup.includes('--_columns:2'));
  const items = markup.split('<li>').slice(1);
  assert.equal(items.length, 2);
  for (const item of items) {
    assert.ok(item.indexOf('kit-stat__label') < item.indexOf('kit-stat__value'));
  }
});

test('three marks of a line chart stand on three different rows, and the room over the plot grows with them', () => {
  const points = ['Jan', 'Feb', 'Mar', 'Apr', 'May'].map((label, value) => ({ label, value }));
  const marks = [
    { at: 'Feb', label: 'Launch' },
    { at: 'Mar', label: 'Sale' },
    { at: 'Apr', label: 'Fix' },
  ];
  const markup = html(LineChart, { label: 'Orders', points, marks });
  const rows = [...markup.matchAll(/kit-line-chart__mark[" ][^>]*--_row:(\d+)/g)].map((m) => m[1]);
  assert.deepEqual(rows, ['0', '1', '2']);
  assert.ok(markup.includes('--_top:calc(var(--kit-space-16) * 3 + var(--kit-space-8))'));
  assert.ok(!html(LineChart, { label: 'Orders', points }).includes('--_top'));
});

test('a hero chart keeps up to seven labels when the chart is 56rem wide, and the labels of a phone as they were', () => {
  const chart = (count: number, size: string): string =>
    html(LineChart, {
      label: 'Revenue',
      size,
      points: Array.from({ length: count }, (_, value) => ({ label: `P${value}`, value })),
    });
  const count = (markup: string, part: string): number =>
    markup.split(`kit-line-chart__tick--${part}`).length - 1;
  const seven = chart(7, 'hero');
  assert.equal(seven.match(/class="kit-line-chart__tick[" ]/g)?.length, 7);
  assert.equal(count(seven, 'wide-only'), 3);
  assert.equal(count(seven, 'narrow-only'), 0);
  const twelve = chart(12, 'hero');
  assert.equal(count(twelve, 'wide-only'), 4);
  assert.equal(count(twelve, 'narrow-only'), 2);
  // The first label of the narrow set is not an inner one, so a phone keeps it.
  const first = /class="([^"]*)"[^>]*>P2</.exec(twelve)?.[1] ?? '';
  assert.ok(first.includes('kit-line-chart__tick') && !first.includes('--inner'));
  const plain = chart(12, 'md');
  assert.equal(count(plain, 'wide-only') + count(plain, 'narrow-only'), 0);
  const sheet = readFileSync(
    join(kitDir, 'tsx', 'display', 'LineChart', '_line-chart.scss'),
    'utf8',
  );
  const wideBlock = /@container \(min-width: 56rem\) \{[\s\S]*?\n {2}\}/.exec(sheet)?.[0] ?? '';
  assert.ok(wideBlock.includes('calc(1lh + var(--kit-space-8))'));
  assert.ok(!sheet.includes('@media (min-width: 48rem) {\n    &--hero &__axis'));
});

test('a large SplitBar puts the share and the note on one line under the name, and reads the share once', () => {
  const parts = [
    { label: 'Business', value: 41380, note: '+$3,310' },
    { label: 'Team', value: 29470 },
    { label: 'Starter', value: 13360, note: '+$335' },
  ];
  const large = html(SplitBar, { label: 'By plan', parts, size: 'lg' });
  assert.ok(classesOf(large).includes('kit-split-bar--lg'));
  assert.ok(large.includes('<span class="kit-split-bar__sub">49%, +$3,310</span>'));
  assert.ok(large.includes('<span class="kit-split-bar__sub">35%</span>'));
  assert.ok(!large.includes('kit-split-bar__share'));
  assert.ok(!large.includes('kit-split-bar__note'));
  const medium = html(SplitBar, { label: 'By plan', parts });
  assert.ok(!classesOf(medium).includes('kit-split-bar--lg'));
  assert.ok(medium.includes('kit-split-bar__share'));
  assert.ok(!medium.includes('kit-split-bar__sub'));
});

test('Grid lines adds the lines class with a number of columns and with parts, and nothing without it', () => {
  assert.ok(classesOf(html(Grid, { columns: 3, lines: true })).includes('kit-grid--lines'));
  const parts = classesOf(html(Grid, { columns: [7, 5], lines: true }));
  assert.ok(parts.includes('kit-grid--lines'));
  assert.ok(parts.includes('kit-grid--parts'));
  assert.ok(!classesOf(html(Grid, { columns: 3 })).includes('kit-grid--lines'));
});
