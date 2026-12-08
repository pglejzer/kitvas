// What a subtree's needs write into the file it lands in (plan 31, FX4): `bringInto` adds what
// the target lacks above the subtree, never twice, and refuses a name the target binds otherwise.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bringInto, relocate } from '../../../src/edit/domain/carry/bring.ts';
import { readNeeds } from '../../../src/edit/domain/carry/reads.ts';
import {
  ACCOUNT_ITEMS,
  BILLING,
  CARDS,
  CHANGE_TYPE,
  DELTA,
  exportedIn,
  KIT,
  MENU,
  OPEN_BUTTON,
  PAID,
  PAID_BADGE,
  PANEL,
  PROPS_TYPE,
  SEARCH,
  STATS,
  STATS_GRID,
  spanOf,
  TONES,
  TOPBAR,
  TOPBAR_FILE,
  TREND,
  thingWith,
} from './sections.ts';

const THING_FILE = 'src/tsx/board/Thing.tsx';

/** `element` of `source` carried into `target`, which holds it already where it lands. */
function bring(source: string, element: string, target: string) {
  const span = spanOf(source, element);
  const drawnWith = exportedIn(source);
  const needs = readNeeds({ text: source, span, path: undefined, kitNames: KIT, drawnWith });
  if ('refused' in needs) assert.fail(`refused: ${needs.refused}`);
  const at = spanOf(target, element).start;
  return bringInto({ text: target, at, needs, from: TOPBAR_FILE, to: THING_FILE });
}

/** The text `bring` writes; it fails on a refusal. */
function brought(source: string, element: string, target: string): string {
  const result = bring(source, element, target);
  if ('refused' in result) assert.fail(`refused: ${result.refused}`);
  return result.text;
}

test('a relative import is written from the folder of the file it goes into', () => {
  const into = (specifier: string, to: string): string => relocate(specifier, TOPBAR_FILE, to);
  assert.equal(into('../shared.ts', THING_FILE), '../shared.ts');
  assert.equal(into('./parts/price.ts', THING_FILE), '../sections/parts/price.ts');
  assert.equal(into('../../data/prices.ts', 'src/tsx/Thing.tsx'), '../data/prices.ts');
  assert.equal(into('./price.ts', 'src/tsx/sections/Other.tsx'), './price.ts');
  assert.equal(into('react', THING_FILE), 'react');
});

test("the menu goes into a thing with its module const, before the thing's function", () => {
  const target = thingWith('Menu1', MENU);
  assert.equal(brought(TOPBAR, MENU, target), `${ACCOUNT_ITEMS}\n\n${target}`);
});

test('the search goes into a thing with its type imports, the Props type and its props', () => {
  const target = thingWith('Search1', SEARCH);
  assert.equal(
    brought(TOPBAR, SEARCH, target),
    [
      "import type { ChangeEvent } from 'react';",
      "import type { Options } from '../options.ts';",
      "import type { SetShared, Shared } from '../shared.ts';",
      '',
      PROPS_TYPE,
      '',
      target.replace('Search1()', 'Search1({ shared, setShared }: Props)'),
    ].join('\n'),
  );
});

test("a hook's statement goes before the thing's return, the hook's import above it all", () => {
  assert.equal(
    brought(PANEL, OPEN_BUTTON, thingWith('Button1', OPEN_BUTTON)),
    [
      "import { useState } from 'react';",
      '',
      'export function Button1() {',
      '  const [open, setOpen] = useState(false);',
      `  return <div className="button1">${OPEN_BUTTON}</div>;`,
      '}',
      '',
    ].join('\n'),
  );
});

test("helpers that draw elements stand above the thing's function, in the order written", () => {
  // Nothing goes under the function to keep the root first in its file: a root is read as what
  // the component returns (ADR 0104), so `Delta`'s `div` may come before it.
  const target = thingWith('Stack1', STATS_GRID);
  assert.equal(
    brought(STATS, STATS_GRID, target),
    `${CHANGE_TYPE}\n\n${CARDS}\n\n${TREND}\n\n${DELTA}\n\n${target}`,
  );
});

test('what the thing has alike is not written again; the same name bound otherwise is scope', () => {
  const thing = thingWith('Badge1', PAID_BADGE);
  // After what the thing declares, which it may read.
  assert.equal(
    brought(BILLING, PAID_BADGE, `${TONES}\n\n${thing}`),
    `${TONES}\n\n${PAID}\n\n${thing}`,
  );
  assert.deepEqual(bring(BILLING, PAID_BADGE, `const PAID = 'neutral';\n\n${thing}`), {
    refused: 'scope',
  });
});

test('a kit name the thing binds itself, or an import it takes from elsewhere, is scope', () => {
  const local = `const Menu = () => null;\n\n${thingWith('Menu1', MENU)}`;
  assert.deepEqual(bring(TOPBAR, MENU, local), { refused: 'scope' });
  const elsewhere = `import { Shared } from './other.ts';\n\n${thingWith('Search1', SEARCH)}`;
  assert.deepEqual(bring(TOPBAR, SEARCH, elsewhere), { refused: 'scope' });
});

test('an import of the same module takes the new name beside its own; a package goes above the files', () => {
  const target = `import type { Shared } from '../shared.ts';\n\n${thingWith('Search1', SEARCH)}`;
  const text = brought(TOPBAR, SEARCH, target);
  assert.ok(
    text.startsWith(
      [
        "import type { ChangeEvent } from 'react';",
        "import type { SetShared, Shared } from '../shared.ts';",
        "import type { Options } from '../options.ts';",
        '',
        PROPS_TYPE,
        '',
      ].join('\n'),
    ),
    text,
  );
});

test('a field goes into the pattern the thing has of the same type, and a prop it has stays', () => {
  const own = thingWith('Search1', SEARCH).replace('Search1()', 'Search1({ shared }: Props)');
  const text = brought(TOPBAR, SEARCH, `${PROPS_TYPE}\n\n${own}`);
  assert.ok(text.includes('export function Search1({ shared, setShared }: Props) {'), text);
  assert.equal(text.split(PROPS_TYPE).length, 2);
  const typed = own.replace(': Props', ': { shared: string }');
  assert.deepEqual(bring(TOPBAR, SEARCH, typed), { refused: 'scope' });
});

test("props go only into an exported component, the one drawn with the draft's props", () => {
  const helper = `function Aside() {\n  return <div className="aside">${SEARCH}</div>;\n}\n`;
  assert.deepEqual(bring(TOPBAR, SEARCH, helper), { refused: 'scope' });
});
