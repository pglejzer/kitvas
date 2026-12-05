// The usage record of a part of a kit component. A file of its own: the runtime reads
// the kit once, at the first element it records, so a test with another kit needs a fresh process.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadDep } from '../../src/shared/deps/deps.ts';
import { PLUGIN_ROOT } from '../../src/shared/env/paths.ts';

const scope = globalThis as Record<string, unknown>;
scope.__KITVAS_IDS__ = {
  'src/tsx/a.tsx:1:1': 'a:main/Panel',
  'src/tsx/a.tsx:2:1': 'a:main/Panel.Row',
  'src/tsx/a.tsx:3:1': 'a:main/Tab',
  'src/tsx/a.tsx:4:1': 'a:main/Panel.helper',
};

const React = await loadDep<typeof import('react')>('react', [PLUGIN_ROOT]);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  [PLUGIN_ROOT],
);

function Row({ children }: { children?: import('react').ReactNode }) {
  return React.createElement('li', null, children);
}
function Panel({ children }: { children?: import('react').ReactNode }) {
  return React.createElement('ul', null, children);
}
function helper() {
  return React.createElement('i');
}
function Tab({ children }: { children?: import('react').ReactNode }) {
  return React.createElement('li', null, children);
}
const Parted = Object.assign(Panel, { Row, Tab, helper });
// `Tab` is a top-level export and a part of `Panel` too: the export's name wins.
scope.__KITVAS_KIT__ = { Panel: Parted, Tab, ICONS: {} };

const { jsxDEV } = await import('../../client/jsx/jsx-dev-runtime.ts');
const at = (line: number) => ({ fileName: 'src/tsx/a.tsx', lineNumber: line, columnNumber: 1 });
const render = (type: unknown, line: number): void => {
  const element = jsxDEV(type, { children: 'x' }, undefined, false, at(line), undefined);
  renderToStaticMarkup(element as import('react').ReactElement);
};
const recorded = (): unknown[] => [
  ...((scope.__KITVAS_USAGE__ as Map<string, unknown> | undefined)?.values() ?? []),
];

test('a part of a kit component is recorded under its dotted name', () => {
  render(Parted.Row, 2);
  assert.deepEqual(recorded(), [
    { id: 'a:main/Panel.Row', component: 'Panel.Row', props: { children: 'x' } },
  ]);
});

test('a top-level export keeps its own name', () => {
  scope.__KITVAS_USAGE__ = undefined;
  render(Parted, 1);
  render(Parted.Tab, 3);
  assert.deepEqual(
    recorded().map((usage) => (usage as { component: string }).component),
    ['Panel', 'Tab'],
  );
});

test('a property that is not a capitalised component is not a part', () => {
  scope.__KITVAS_USAGE__ = undefined;
  render(Parted.helper, 4);
  assert.deepEqual(recorded(), []);
});
