// A kit export's own properties are read as data. A design system may define an accessor on a
// component (a warning on a deprecated property); reading the kit must never call one. A file of
// its own: the runtime reads the kit once, at the first element it records.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadDep } from '../../src/shared/deps/deps.ts';
import { PLUGIN_ROOT } from '../../src/shared/env/paths.ts';

const scope = globalThis as Record<string, unknown>;
scope.__KITVAS_IDS__ = {
  'src/tsx/a.tsx:1:1': 'a:main/Panel',
  'src/tsx/a.tsx:2:1': 'a:main/Panel.Item',
};

const React = await loadDep<typeof import('react')>('react', [PLUGIN_ROOT]);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  [PLUGIN_ROOT],
);

function Item({ children }: { children?: import('react').ReactNode }) {
  return React.createElement('li', null, children);
}
function Panel({ children }: { children?: import('react').ReactNode }) {
  return React.createElement('ul', null, children);
}

const warnings: unknown[][] = [];
let reads = 0;
const Parted = Object.assign(Panel, { Item });
Object.defineProperty(Parted, 'Legacy', {
  enumerable: true,
  get() {
    reads += 1;
    console.error('deprecated: Legacy');
    return Item;
  },
});
Object.defineProperty(Parted, 'Broken', {
  enumerable: true,
  get() {
    reads += 1;
    throw new Error('this property is gone');
  },
});

// A bundle's namespace object exposes its exports through getters: the top level is read as it is.
const kit: Record<string, unknown> = {};
Object.defineProperty(kit, 'Panel', { enumerable: true, get: () => Parted });
scope.__KITVAS_KIT__ = kit;

const { jsxDEV } = await import('../../client/jsx/jsx-dev-runtime.ts');
const at = (line: number) => ({ fileName: 'src/tsx/a.tsx', lineNumber: line, columnNumber: 1 });
const render = (type: unknown, line: number): void => {
  const element = jsxDEV(type, { children: 'x' }, undefined, false, at(line), undefined);
  renderToStaticMarkup(element as import('react').ReactElement);
};
const recorded = (): string[] =>
  [...((scope.__KITVAS_USAGE__ as Map<string, unknown> | undefined)?.values() ?? [])].map(
    (usage) => (usage as { component: string }).component,
  );

test("a kit export's accessor is never called, and a part held as a value is still named", () => {
  const original = console.error;
  console.error = (...args: unknown[]) => {
    warnings.push(args);
  };
  try {
    render(Parted.Item, 2);
  } finally {
    console.error = original;
  }
  assert.deepEqual(warnings, []);
  assert.equal(reads, 0);
  assert.deepEqual(recorded(), ['Panel.Item']);
});

test('an accessor that throws does not stop the render', () => {
  scope.__KITVAS_USAGE__ = undefined;
  assert.doesNotThrow(() => render(Parted, 1));
  assert.equal(reads, 0);
  assert.deepEqual(recorded(), ['Panel']);
});
