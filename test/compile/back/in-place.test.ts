// What an example draws where it stands, alike in the copy and the original. An element hidden or
// empty there is not compared, and says why. A table part is drawn inside the table HTML keeps it
// in, the example's content held in the parts the place of its slot needs, and an element the
// source draws in a table part stays there. A host loads every sheet with a selector that starts
// with it. A textarea's or an editable element's text is drawn with no warning.

import assert from 'node:assert/strict';
import { after, mock, test } from 'node:test';
import type { Compiled, CompiledExample } from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr, keptInPlace } from '../../../src/compile/index.ts';
import { componentOf, irOf, noValues } from '../fixtures/ir.ts';
import {
  CLOSABLE,
  DAY_ROWS,
  DAY_TABLE,
  EDIT_TEXT,
  FOLD,
  GRID,
  GRID_CELL,
  GRID_ROW,
  HIDDEN_PANE,
  MENU_ITEM,
  MENU_SHEETS,
  PICKER,
  POPUP,
  RULE,
  SHUT_MENU,
  SHUT_PICK,
  SIZED_STEPS,
  SPACER,
  SPLIT_TABLE,
  STEPS,
  TAB_LINK,
  TAB_OWNERS,
  TAB_PANEL,
  TEXT_FIELD,
  TINY_BODY,
  TINY_TABLE,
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

test('a host its own sheet hides where it stands, by its tag or its class, is not compared, and says so', () => {
  for (const component of [SHUT_MENU, SHUT_PICK]) {
    const examples = examplesOf(component);
    assert.ok(examples.length > 0, `${component.name} has examples`);
    for (const example of examples) {
      assert.equal(example.original, null, component.name);
      assert.match(example.notCompared ?? '', /hidden/, component.name);
    }
  }
});

test('a sheet that hides the host only with another class, an attribute or inside another element leaves it compared', () => {
  const [atRest] = examplesOf(FOLD);
  assert.equal(atRest?.notCompared, null);
  assert.match(atRest?.original ?? '', /^<wd-fold [^>]*class="wd-fold"/);
});

test('a style that sets only custom properties gives an empty element no box: it is not compared, and says so', () => {
  const examples = examplesOf(STEPS);
  assert.equal(examples.length, 2, 'at rest and the second tag');
  for (const example of examples) {
    assert.equal(example.original, null, example.title);
    assert.match(example.notCompared ?? '', /draws nothing/, example.title);
  }
});

test('a style that also sets a size gives an empty element its box: it is compared', () => {
  const [atRest] = examplesOf(SIZED_STEPS);
  assert.equal(atRest?.notCompared, null);
  assert.match(atRest?.original ?? '', /^<wd-sized-steps [^>]*style="[^"]*height: 8px/);
});

/** The parents HTML's parser keeps each table part in. */
const TABLE_PARENTS: Record<string, string[]> = {
  caption: ['table'],
  colgroup: ['table'],
  col: ['colgroup', 'table'],
  tbody: ['table'],
  thead: ['table'],
  tfoot: ['table'],
  tr: ['tbody', 'thead', 'tfoot'],
  td: ['tr'],
  th: ['tr'],
};
/** The table parts no text, and no element but a table part, may stand in. */
const NO_TEXT = new Set(['table', 'tbody', 'thead', 'tfoot', 'tr']);
/** The elements HTML's parser keeps where they stand, in a table part too. */
const ANYWHERE = new Set(['template', 'script', 'style']);

/**
 * Each place in `markup` where a page's parser would drop or move a table part, a text or another
 * element, and where React's client warns that HTML does.
 */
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
    if (parents === undefined && NO_TEXT.has(parent) && !ANYWHERE.has(tag))
      found.push(`<${tag}> in <${parent}>`);
    open.push(tag);
  }
  return found;
}

/**
 * The markup with each template empty: the copy's server render draws only the template where an
 * element HTML refuses stands, and the page draws that element beside it.
 */
const anchorsOnly = (markup: string): string =>
  markup.replace(/(<template\b[^>]*>)[\s\S]*?<\/template>/g, '$1</template>');

/**
 * Draws one example both ways and holds each to HTML's table, the part marked, the two alike.
 * Returns both markups.
 */
async function drawnInTable(
  component: IrComponent,
  title: string,
  tag: string,
): Promise<{ copy: string; original: string }> {
  const compiled = describeIr(irOf([component]), noValues);
  const example = titled(componentOf(compiled, component.name).examples, title);
  assert.equal(example.notCompared, null, `${component.name}, "${title}" is compared`);
  const original = example.original ?? '';
  const copy = await drawCopy(compiled, component.name, example);
  assert.deepEqual(misplaced(copy), [], `the copy keeps HTML's table: ${copy}`);
  assert.deepEqual(misplaced(original), [], `the original keeps HTML's table: ${original}`);
  assert.match(original, new RegExp(`<${tag} [^>]*data-kv-scope="${component.name}"`));
  assert.ok(sameMarkup(copy, anchorsOnly(original)), `copy:     ${copy}\noriginal: ${original}`);
  return { copy, original };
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

test("a slot drawn in a table's head, body and foot holds the example's text in a row's cell there", async () => {
  const { copy } = await drawnInTable(TINY_TABLE, 'tag: table', 'table');
  for (const part of ['thead', 'tbody', 'tfoot'])
    assert.match(copy, new RegExp(`<${part} [^>]*><tr><td>Tiny table</td></tr></${part}>`), part);
});

test('a slot drawn in the host itself keeps the text as it is, with no row or cell', () => {
  const atRest = titled(examplesOf(TINY_TABLE), 'At rest');
  assert.equal(atRest.notCompared, null);
  assert.doesNotMatch(atRest.code, /<t[rd][\s>]/);
  assert.match(atRest.original ?? '', /^<wd-table [^>]*>Tiny table<\/wd-table>$/);
});

test('a slot that stands in places needing different parts leaves the example not compared, and empty', async () => {
  const compiled = describeIr(irOf([SPLIT_TABLE]), noValues);
  const atRest = titled(componentOf(compiled, 'SplitTable').examples, 'At rest');
  assert.equal(atRest.original, null);
  assert.match(atRest.notCompared ?? '', /different parts/);
  assert.equal(atRest.code, '<SplitTable />', 'no text that HTML would move out of one of them');
  const copy = await drawCopy(compiled, 'SplitTable', atRest);
  assert.deepEqual(misplaced(copy), [], copy);
});

test('an element its source draws in a table part stays there, in a template both sides keep', async () => {
  const { copy, original } = await drawnInTable(TINY_BODY, 'tag: tbody', 'tbody');
  // The original holds it in the template, and its page puts it in place before the template.
  const label = '<span class="wd-body-label">Week</span>';
  const row = '<tr><td>Tiny body</td></tr>';
  assert.ok(
    original.includes(`${row}<template data-kv-in-place>${label}</template></tbody>`),
    original,
  );
  // The copy's server render draws the template only; the page makes the element beside it. A
  // later render and an unmount move nothing React owns; they need a page, which no test here has.
  assert.ok(copy.includes(`${row}<template></template></tbody>`), copy);
});

test('an element its source draws in a host of its own tag is written as it stands', async () => {
  const compiled = describeIr(irOf([TINY_BODY]), noValues);
  const atRest = titled(componentOf(compiled, 'TinyBody').examples, 'At rest');
  assert.equal(atRest.notCompared, null);
  const original = atRest.original ?? '';
  assert.match(
    original,
    /^<wd-body [^>]*>Tiny body<span class="wd-body-label">Week<\/span><\/wd-body>$/,
  );
  const copy = await drawCopy(compiled, 'TinyBody', atRest);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
});

test('an element drawn in a host whose tag its parent gives stays there, in a template both sides keep', async () => {
  const compiled = describeIr(irOf([DAY_TABLE, DAY_ROWS]), noValues);
  const atRest = titled(componentOf(compiled, 'DayTable').examples, 'At rest');
  assert.equal(atRest.notCompared, null);
  const original = atRest.original ?? '';
  const copy = await drawCopy(compiled, 'DayTable', atRest);
  assert.deepEqual(misplaced(copy), [], `the copy keeps HTML's table: ${copy}`);
  assert.deepEqual(misplaced(original), [], `the original keeps HTML's table: ${original}`);
  const label = '<span class="wd-day-rows-label">Week</span>';
  assert.ok(original.includes(`<template data-kv-in-place>${label}</template></tbody>`), original);
  assert.ok(copy.includes('<template></template></tbody>'), copy);
  assert.ok(sameMarkup(copy, anchorsOnly(original)), `copy:     ${copy}\noriginal: ${original}`);
});

test('a host with no tag of its own keeps the element beside only where its given tag refuses it', () => {
  const compiled = describeIr(irOf([DAY_TABLE, DAY_ROWS]), noValues);
  const view = compiled.files.find((file) => file.path === 'components/DayRows.tsx')?.text ?? '';
  assert.match(view, /beside\(\[[^\]]*"tbody"[^\]]*\]\.includes\(tag\), "span"/, view);
  const row = /beside\((\[[^\]]*\])\.includes\(tag\), "tr"/.exec(view)?.[1] ?? '';
  assert.doesNotMatch(row, /"tbody"/, 'a row stands in a table body as written');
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

test('markup a page gave keeps in a template each element HTML refuses in a table part, and the rest as it is', () => {
  const place = '<template data-kv-in-place>';
  const row = '<tr><!--row--><td title="a > b">One<br><span>kept in a cell</span></td></tr>';
  assert.equal(
    keptInPlace(
      `<div><table><tbody>${row}<span id="from">From <b>here</b></span><input></tbody></table></div>`,
    ),
    `<div><table><tbody>${row}${place}<span id="from">From <b>here</b></span></template>${place}<input></template></tbody></table></div>`,
  );
  // A template the page holds there, and what stands in it, stay.
  const held = `<table><tbody><template><span>Held</span></template>${row}</tbody></table>`;
  assert.equal(keptInPlace(held), held);
  // Markup that already keeps its element in a template is not kept twice.
  const once = keptInPlace(`<table><tbody>${row}<span>To</span></tbody></table>`);
  assert.equal(keptInPlace(once), once);
});
