import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ComponentType } from 'react';
import { loadDep, PLUGIN_ROOT } from '../../../src/shared/index.ts';

// What the pages of a site ask of the parts, bundled from source and drawn by the server renderer.
const ROOTS = [PLUGIN_ROOT];
const esbuild = await loadDep<typeof import('esbuild')>('esbuild', ROOTS);
const React = await loadDep<typeof import('react')>('react', ROOTS);
const jsxRuntime = await loadDep<typeof import('react/jsx-runtime')>('react/jsx-runtime', ROOTS);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  ROOTS,
);

type Props = Record<string, unknown>;
type Part = 'NavDrawer' | 'Heading' | 'Grid' | 'List' | 'Link' | 'Table';

const kitDir = join(PLUGIN_ROOT, 'kits', 'kitvas-ui');
const built = await esbuild.build({
  stdin: {
    contents: [
      "export { NavDrawer } from './tsx/navigation/NavDrawer/NavDrawer.tsx';",
      "export { Heading } from './tsx/typography/Heading/Heading.tsx';",
      "export { Grid } from './tsx/layout/Grid/Grid.tsx';",
      "export { List } from './tsx/display/List/List.tsx';",
      "export { Link } from './tsx/action/Link/Link.tsx';",
      "export { Table } from './tsx/display/Table/Table.tsx';",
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
const box = { exports: {} as Record<Part, ComponentType<Props>> };
new Function('module', 'exports', 'require', built.outputFiles[0]?.text ?? '')(
  box,
  box.exports,
  (id: string) => (id === 'react' ? React : jsxRuntime),
);
const { NavDrawer, Heading, Grid, List, Link, Table } = box.exports;

const html = (type: ComponentType<Props>, props: Props): string =>
  renderToStaticMarkup(React.createElement(type, props));

const sheet = (...path: string[]): string => readFileSync(join(kitDir, ...path), 'utf8');

test('a dark block gives what floats inside it a ground of its own colours', () => {
  assert.match(
    sheet('tsx', 'layout', 'Inverse', '_inverse.scss'),
    /--kit-color-pop: var\(--kit-inverse-raised\);/,
  );
});

test('NavDrawer names its close button and can show its button up to a tablet', () => {
  const markup = html(NavDrawer, { children: 'Places', closeLabel: 'Shut', upTo: 'tablet' });
  assert.ok(markup.includes('kit-nav-drawer--tablet') && markup.includes('aria-label="Shut"'));
  assert.ok(!html(NavDrawer, { children: 'Places' }).includes('kit-nav-drawer--tablet'));
  assert.match(
    sheet('scss', 'shared', '_nav-phone.scss'),
    /@media \(max-width: 1024px\) \{[\s\S]*?:root:has\(\.kit-nav-drawer--tablet\) \.kit-nav--row \{\s*display: none;/,
  );
});

test('Heading takes a size for a phone and one for a wide screen at once', () => {
  const markup = html(Heading, { level: 1, size: '4xl', phoneSize: '2xl', wideSize: '7xl' });
  assert.ok(markup.includes('kit-heading--phone') && markup.includes('kit-heading--wide'));
  assert.ok(markup.includes('--_phone-size:var(--kit-font-size-2xl)'));
  assert.ok(markup.includes('--_wide-size:var(--kit-font-size-7xl)'));
  assert.match(
    sheet('scss', 'shared', '_type-scale.scss'),
    /@media \(min-width: 1280px\) \{\s*\.kit-heading--wide \{\s*font-size: var\(--_wide-size\);/,
  );
});

test('Grid keeps three columns on a phone and its own number on a tablet', () => {
  const markup = html(Grid, { columns: 6, phoneColumns: 3, tabletColumns: 4 });
  assert.ok(markup.includes('--_phone:3') && markup.includes('--_tablet:4'));
  assert.ok(markup.includes('kit-grid--tablet'));
  assert.ok(!html(Grid, { columns: 6 }).includes('kit-grid--tablet'));
  assert.match(
    sheet('tsx', 'layout', 'Grid', '_grid.scss'),
    /@media \(min-width: 769px\) and \(max-width: 1024px\) \{\s*\.kit-grid--tablet \{\s*--_now: var\(--_tablet\);/,
  );
});

test('a List without marks draws none and stays a list', () => {
  const markup = html(List, { marker: 'none', items: ['One', 'Two'] });
  assert.ok(markup.includes('role="list"'));
  assert.ok(!markup.includes('kit-list__mark'));
});

test('Carousel takes the keyboard while there is more, and has a wide item', () => {
  assert.match(
    sheet('tsx', 'display', 'Carousel', 'Carousel.tsx'),
    /tabIndex=\{behind \|\| ahead \? 0 : undefined\}/,
  );
  const styles = sheet('tsx', 'display', 'Carousel', '_carousel.scss');
  // With no arrows on a phone, the head has the whole line.
  assert.match(styles, /max-width: 767px\) \{\s+grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(styles, /&--xl \{\s*--_item: calc\(var\(--kit-space-40\) \* 9\);/);
  assert.match(styles, /&:focus-visible \{\s*@include mixins\.focus-ring;/);
});

test('an external Link says its note in the words of the page', () => {
  const link = { href: 'https://example.com', external: true, children: 'Docs' };
  assert.ok(html(Link, link).includes('> (opens in a new tab)</span>'));
  assert.ok(
    html(Link, { ...link, externalNote: '(nouvel onglet)' }).includes('> (nouvel onglet)</span>'),
  );
});

const hours = {
  caption: 'Hours',
  columns: [
    { id: 'day', label: 'Day' },
    { id: 'shop', label: 'Shop' },
  ],
  rows: [{ id: 'mon', day: 'Monday', shop: '10 to 18' }],
};

test('a stacked Table heads its rows, labels its cells once and is no Tab stop', () => {
  const markup = html(Table, { ...hours, stacked: true });
  assert.ok(!markup.includes('tabindex'));
  assert.match(markup, /<th scope="row" role="rowheader"[^>]*>Monday<\/th>/);
  assert.ok(markup.includes('<span class="kit-table__label" aria-hidden="true">Shop</span>'));
  assert.equal(markup.match(/kit-table__label/g)?.length, 1);
  assert.ok(markup.includes('role="table"') && markup.includes('role="cell"'));
  const plain = html(Table, hours);
  assert.ok(plain.includes('tabindex="0"'));
  assert.ok(!plain.includes('role=') && !plain.includes('scope="row"'));
});

test('a column marked rowHeader names the rows of a plain Table', () => {
  const [day, shop] = hours.columns;
  const markup = html(Table, { ...hours, columns: [{ ...day, rowHeader: true }, shop] });
  assert.match(markup, /<th scope="row"[^>]*>Monday<\/th>/);
  assert.match(markup, /<td[^>]*>10 to 18<\/td>/);
});

test("a Table's head is filled only in a box that scrolls under it, so any ground shows", () => {
  const styles = sheet('tsx', 'display', 'Table', '_table.scss');
  assert.doesNotMatch(styles, /^ {2}&__head \{[^}]*background/m);
  assert.match(
    styles,
    /&--sticks &__head \{\s*background: var\(--_ground, var\(--kit-color-canvas\)\);/,
  );
  assert.match(
    sheet('tsx', 'display', 'Table', 'Table.tsx'),
    /setSticks\(box\.scrollHeight > box\.clientHeight\)/,
  );
});

test("a Table's rows light up only where they can be selected or opened", () => {
  assert.ok(!html(Table, hours).includes('kit-table--pick'));
  const selection = { selected: [], onChange: () => {}, rowLabel: () => 'Monday' };
  assert.ok(html(Table, { ...hours, selection }).includes('kit-table--pick'));
  assert.ok(html(Table, { ...hours, currentId: 'mon' }).includes('kit-table--pick'));
  assert.match(
    sheet('tsx', 'display', 'Table', '_table.scss'),
    /:where\(\.kit-table--pick\) &__row:hover \{/,
  );
});
