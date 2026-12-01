import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ActionFacts, FactNode } from '../../../src/checks/index.ts';
import { VISIT_RULES } from '../../../src/checks/index.ts';
import { node, page, visit } from './facts.ts';

function run(nodes: FactNode[]) {
  const rule = VISIT_RULES.find((entry) => entry.id === 'ux/same-name');
  assert.ok(rule, 'ux/same-name is registered');
  return rule.run(visit(page(nodes)));
}

function action(name: string, part: Partial<ActionFacts> = {}): ActionFacts {
  return {
    kind: 'button',
    name,
    text: '',
    href: null,
    submit: false,
    disabled: false,
    menu: true,
    current: null,
    lines: 1,
    ...part,
  };
}

/** A list (index 0) of `names.length` items, each holding one button named by its entry. */
function list(names: string[]): FactNode[] {
  const nodes = [node({ tag: 'ul', ks: 'sections/Schedule:ul' })];
  names.forEach((name, index) => {
    const item = nodes.length;
    nodes.push(
      node({ tag: 'li', parent: 0, box: [0, index * 30, 300, 30] }),
      node({
        tag: 'button',
        parent: item,
        ks: `sections/Schedule:ul/li/button${index}`,
        action: action(name),
      }),
    );
  });
  return nodes;
}

/** A table (index 0) with one row for each name, a button in each row. */
function table(names: string[]): FactNode[] {
  const nodes = [node({ tag: 'table', ks: 'sections/Patients:table' })];
  names.forEach((name, index) => {
    const row = nodes.length;
    nodes.push(
      node({ tag: 'tr', parent: 0, box: [0, index * 30, 300, 30] }),
      node({ tag: 'button', parent: row, action: action(name) }),
    );
  });
  return nodes;
}

test('same-name: sixty buttons named Options in a list are one finding with the name and the count', () => {
  const found = run(list(Array.from({ length: 60 }, () => 'Options')));
  assert.equal(found.length, 1);
  assert.equal(found[0]?.rule, 'ux/same-name');
  assert.equal(found[0]?.severity, 'review');
  assert.deepEqual(found[0]?.message.params, { name: 'Options', count: 60 });
});

test('same-name: the buttons of a table, one in each row, are one finding too', () => {
  const found = run(table(Array.from({ length: 10 }, () => 'Options')));
  assert.equal(found.length, 1);
  assert.deepEqual(found[0]?.message.params, { name: 'Options', count: 10 });
});

test('same-name: buttons named by their row give nothing', () => {
  const names = Array.from({ length: 60 }, (_, index) => `Actions for patient ${index}`);
  assert.deepEqual(run(list(names)), []);
  assert.deepEqual(run(table(names.slice(0, 10))), []);
});

test('same-name: two buttons with one name are not a list of sixty', () => {
  assert.deepEqual(run(list(['Options', 'Options'])), []);
});

test('same-name: buttons with one name that are not in a list or a table give nothing', () => {
  const buttons = Array.from({ length: 12 }, (_, index) =>
    node({ tag: 'button', box: [0, index * 30, 80, 30], action: action('Options') }),
  );
  assert.deepEqual(run(buttons), []);
});
