import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UI_TABLES_RULES } from '../../../src/checks/domain/rules/ui-tables.ts';
import type { FactNode, RawFinding } from '../../../src/checks/index.ts';
import { node, page, text, visit } from './facts.ts';

function run(id: string, nodes: FactNode[]): RawFinding[] {
  const rule = UI_TABLES_RULES.find((entry) => entry.id === id);
  assert.ok(rule, id);
  return rule.run(visit(page(nodes)));
}

test('broken-word: a text whose line break cuts a word is reported with the word', () => {
  const cell = node({
    tag: 'td',
    ks: 'sections/Docs:td',
    text: { ...text('/kitvas:compose and more', 2, 12), broken: 'compo|se' },
  });
  const found = run('ui/broken-word', [cell]);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.rule, 'ui/broken-word');
  assert.equal(found[0]?.severity, 'review');
  assert.equal(found[0]?.element, 'sections/Docs:td');
  assert.deepEqual(found[0]?.hint.params, { word: 'compo|se' });
});

test('broken-word: lines that end at a hyphen or at a space give nothing', () => {
  const hyphen = node({ tag: 'td', text: text('security/request-checks and more', 2, 14) });
  assert.deepEqual(run('ui/broken-word', [hyphen]), []);
  assert.deepEqual(run('ui/broken-word', [node({ tag: 'p', text: text('Plain words') })]), []);
});

/**
 * A table of two columns and `rows` rows: a column of `a` px at x = 0, then one of `b` px. Each
 * cell is `[text, lines, longest]`.
 */
function table(
  a: number,
  b: number,
  first: [string, number, number],
  second: [string, number, number],
  rows = 3,
): FactNode[] {
  const nodes = [node({ tag: 'table', ks: 'sections/Docs:table', box: [0, 0, a + b, rows * 60] })];
  for (let row = 0; row < rows; row += 1) {
    nodes.push(
      node({
        tag: 'td',
        parent: 0,
        box: [0, row * 60, a, 60],
        text: text(first[0], first[1], first[2]),
      }),
      node({
        tag: 'td',
        parent: 0,
        box: [a, row * 60, b, 60],
        text: text(second[0], second[1], second[2]),
      }),
    );
  }
  return nodes;
}

test('squeezed-column: a wide column of short cells beside one that wraps every few words is reported once', () => {
  const nodes = table(600, 80, ['No', 1, 2], ['Words that wrap every few words', 6, 8]);
  const found = run('ui/squeezed-column', nodes);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.rule, 'ui/squeezed-column');
  assert.equal(found[0]?.severity, 'review');
  assert.equal(found[0]?.element, 'sections/Docs:table');
});

test('squeezed-column: an even table gives nothing', () => {
  const nodes = table(300, 300, ['A cell of some words', 1, 20], ['Another cell of words', 1, 21]);
  assert.deepEqual(run('ui/squeezed-column', nodes), []);
});

test('squeezed-column: a wide column that holds its text, beside a wrapping one, gives nothing', () => {
  const nodes = table(
    400,
    80,
    ['A long description that fills the wide column well enough', 1, 58],
    ['Words that wrap every few words', 6, 8],
  );
  assert.deepEqual(run('ui/squeezed-column', nodes), []);
});
