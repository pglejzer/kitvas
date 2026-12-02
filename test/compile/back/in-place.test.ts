// What an example draws where it stands, alike in the copy and the original. An element hidden or
// empty there is not compared, and says why. A table part is drawn inside the table HTML keeps it
// in. A host loads every sheet with a selector that starts with it. A textarea's or an editable
// element's text is drawn with no warning.

import assert from 'node:assert/strict';
import { after, mock, test } from 'node:test';
import type { Compiled, CompiledExample } from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import { componentOf, irOf, noValues } from '../fixtures/ir.ts';
import {
  CLOSABLE,
  EDIT_TEXT,
  GRID,
  GRID_CELL,
  GRID_ROW,
  HIDDEN_PANE,
  MENU_ITEM,
  MENU_SHEETS,
  PICKER,
  POPUP,
  RULE,
  SPACER,
  TAB_LINK,
  TAB_OWNERS,
  TAB_PANEL,
  TEXT_FIELD,
} from '../fixtures/ir-in-place.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

const examplesOf = (component: IrComponent): CompiledExample[] =>
  componentOf(describeIr(irOf([component]), noValues), component.name).examples;

function titled(examples: CompiledExample[], title: string): CompiledExample {
  const found = examples.find((example) => example.title === title);
  assert.ok(found, `an example "${title}"`);
  return found;
}

test('a host hidden where it stands is not compared, and says so', () => {
  const pane = examplesOf(HIDDEN_PANE);
  assert.ok(pane.length > 0);
  for (const example of pane) {
    assert.equal(example.original, null);
    assert.match(example.notCompared ?? '', /hidden/);
  }
  const closable = examplesOf(CLOSABLE);
  const atRest = titled(closable, 'At rest');
  assert.equal(atRest.notCompared, null);
  assert.ok(atRest.original !== null, 'shown at rest, it is compared');
  const closed = titled(closable, 'closed');
  assert.equal(closed.original, null);
  assert.match(closed.notCompared ?? '', /hidden/);
});

test('an element of its own tag with nothing in it and no style is not compared, and says so', () => {
  for (const component of [PICKER, POPUP]) {
    const examples = examplesOf(component);
    assert.ok(examples.length > 0, `${component.name} has examples`);
    for (const example of examples) {
      assert.equal(example.original, null, component.name);
      assert.match(example.notCompared ?? '', /draws nothing/);
    }
  }
});

test('an empty template is still compared when a class or its sheet gives the host a box', () => {
  for (const component of [RULE, SPACER]) {
    const [atRest] = examplesOf(component);
    assert.equal(atRest?.notCompared, null, component.name);
    assert.ok(atRest?.original, `${component.name} has its original`);
  }
});

/** The parents HTML's parser keeps each table part in. */
const TABLE_PARENTS: Record<string, string[]> = {
  tbody: ['table'],
  thead: ['table'],
  tfoot: ['table'],
  tr: ['tbody', 'thead', 'tfoot'],
  td: ['tr'],
  th: ['tr'],
};
/** The table parts no text may stand in. */
const NO_TEXT = new Set(['table', 'tbody', 'thead', 'tfoot', 'tr']);

/** Each place in `markup` where a page's parser would drop or move a table part or a text. */
function misplaced(markup: string): string[] {
  const found: string[] = [];
  const open: string[] = [];
  for (const part of markup.match(/<[^>]*>|[^<]+/g) ?? []) {
    const parent = open.at(-1) ?? 'div';
    if (part.startsWith('</')) {
      open.pop();
      continue;
    }
    const tag = /^<([\w-]+)/.exec(part)?.[1]?.toLowerCase();
    if (tag === undefined) {
      if (part.trim() !== '' && NO_TEXT.has(parent)) found.push(`text in <${parent}>`);
      continue;
    }
    const parents = TABLE_PARENTS[tag];
    if (parents !== undefined && !parents.includes(parent)) found.push(`<${tag}> in <${parent}>`);
    open.push(tag);
  }
  return found;
}

/** Draws one example both ways and holds each to HTML's table, the part marked, the two alike. */
async function drawnInTable(component: IrComponent, title: string, tag: string): Promise<void> {
  const compiled = describeIr(irOf([component]), noValues);
  const example = titled(componentOf(compiled, component.name).examples, title);
  assert.equal(example.notCompared, null, `${component.name}, "${title}" is compared`);
  const original = example.original ?? '';
  const copy = await drawCopy(compiled, component.name, example);
  assert.deepEqual(misplaced(copy), [], `the copy keeps HTML's table: ${copy}`);
  assert.deepEqual(misplaced(original), [], `the original keeps HTML's table: ${original}`);
  assert.match(original, new RegExp(`<${tag} [^>]*data-kv-scope="${component.name}"`));
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
}

test('a table row stands in a table body and its text in a cell, in the copy and the original', async () => {
  await drawnInTable(GRID_ROW, 'tag: tr', 'tr');
  const atRest = titled(examplesOf(GRID_ROW), 'At rest');
  assert.doesNotMatch(atRest.code, /<table/, 'an element of its own tag needs no table');
});

test('a table cell stands in a row of a table, in the copy and the original', async () => {
  await drawnInTable(GRID_CELL, 'tag: td', 'td');
});

test('a directive on a table holds its text in a cell of a row, in the copy and the original', async () => {
  await drawnInTable(GRID, 'At rest', 'table');
});

/** The sheets a view imports, in its order. */
function importedSheets(compiled: Compiled, name: string): string[] {
  const view = compiled.files.find((file) => file.path === `components/${name}.tsx`)?.text ?? '';
  return [...view.matchAll(/^import '\.\/(\w+)\.css';$/gm)].map(([, sheet = '']) => sheet);
}

test('a part loads its own sheet and every sheet with a selector that starts with its host', () => {
  const compiled = describeIr(irOf([TAB_LINK, ...TAB_OWNERS, TAB_PANEL]), noValues);
  const owners = TAB_OWNERS.map((one) => one.name);
  const [own, ...others] = importedSheets(compiled, 'TabLink');
  assert.equal(own, 'TabLink');
  assert.deepEqual(others.sort(), [...owners].sort());
  const { uses } = componentOf(compiled, 'TabLink');
  for (const owner of owners) assert.ok(uses.includes(owner), `TabLink uses ${owner}`);
  assert.equal(uses.includes('TabPanel'), false, 'a sheet that names it inside another element');
});

test('a part with no sheet of its own loads the one that styles it, however many name it', () => {
  const compiled = describeIr(irOf([MENU_ITEM, ...MENU_SHEETS]), noValues);
  assert.deepEqual(importedSheets(compiled, 'MenuItem'), ['Menu']);
  const { uses } = componentOf(compiled, 'MenuItem');
  assert.ok(uses.includes('Menu'), 'MenuItem uses Menu');
  for (const name of ['ButtonBase', 'IconBox', 'OptionRow'])
    assert.equal(uses.includes(name), false, `MenuItem does not use ${name}`);
});

/** The copy of one example, drawn with the console's errors caught, and those errors. */
async function drawnQuietly(
  compiled: Compiled,
  name: string,
  example: CompiledExample,
): Promise<{ copy: string; errors: string[] }> {
  const caught = mock.method(console, 'error', () => undefined);
  try {
    const copy = await drawCopy(compiled, name, example);
    return { copy, errors: caught.mock.calls.map((call) => String(call.arguments[0])) };
  } finally {
    caught.mock.restore();
  }
}

test("a textarea's text is its first value, drawn with no warning, as the original", async () => {
  const compiled = describeIr(irOf([TEXT_FIELD]), noValues);
  const example = titled(componentOf(compiled, 'TextField').examples, 'tag: textarea');
  const original = example.original ?? '';
  assert.match(original, /^<textarea [^>]*>Text field<\/textarea>$/);
  const { copy, errors } = await drawnQuietly(compiled, 'TextField', example);
  assert.deepEqual(errors, []);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
});

test("an editable element's text is drawn with no warning, as the original", async () => {
  const compiled = describeIr(irOf([EDIT_TEXT]), noValues);
  const example = titled(componentOf(compiled, 'EditText').examples, 'At rest');
  const original = example.original ?? '';
  assert.match(original, /contenteditable="true"[^>]*>Edit text</);
  const { copy, errors } = await drawnQuietly(compiled, 'EditText', example);
  assert.deepEqual(errors, []);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
});
