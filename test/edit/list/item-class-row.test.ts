// One row's own class for a part of a row component drawn by a list of another file (ADR 0072, the
// key from the page): the row's key names the class, and the key's code is the chain of property
// names the page found, read through the component's first parameter. Anything else is `item-key`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rowClassAt } from '../../../src/edit/domain/list/item-class-row.ts';
import type { RowEvidence } from '../../../src/shared/index.ts';

/** Spelt apart, so no plain string here reads like a template's placeholder. */
const DOLLAR = '$';

const ROW: RowEvidence = { key: 'm-7', read: ['member', 'id'], caller: 'sections/Roster:ul/Row' };
const BASE = 'roster__badge';

/** A row component whose badge reads the row's props; `params` is its parameter list. */
function rowFile(params: string, className = ` className="${BASE}"`): string {
  return [
    `export function RosterRow(${params}) {`,
    '  return (',
    '    <li>',
    `      <Badge${className} />`,
    '    </li>',
    '  );',
    '}',
    '',
  ].join('\n');
}

const at = (text: string): number => text.indexOf('<Badge');

test('the whole parameter reads the chain through its own name', () => {
  const text = rowFile('p');
  assert.deepEqual(rowClassAt(text, at(text), BASE, ROW), {
    className: 'roster__badge--m-7',
    expr: 'p.member.id',
    inTsx: false,
    component: 'RosterRow',
  });
  const typed = rowFile('p: RowProps');
  assert.equal((rowClassAt(typed, at(typed), BASE, ROW) as { expr: string }).expr, 'p.member.id');
});

test('a destructured parameter reads the chain through the local name of the prop', () => {
  const plain = rowFile('{ member, dense }');
  assert.equal((rowClassAt(plain, at(plain), BASE, ROW) as { expr: string }).expr, 'member.id');
  const renamed = rowFile('{ dense, member: person }');
  assert.equal((rowClassAt(renamed, at(renamed), BASE, ROW) as { expr: string }).expr, 'person.id');
});

test('no parameter, a rest, or a prop the parameter does not bind is item-key', () => {
  for (const params of ['', '...rest', '{ dense }']) {
    const text = rowFile(params);
    assert.equal(rowClassAt(text, at(text), BASE, ROW), 'item-key', params);
  }
});

test('a key or a chain that cannot be written is item-key', () => {
  const text = rowFile('p');
  for (const row of [
    { ...ROW, key: 'M-7' },
    { ...ROW, key: 'm.7' },
    { ...ROW, key: '' },
    { ...ROW, read: [] },
    { ...ROW, read: ['member', 'id()'] },
    { ...ROW, read: ['a', 'b', 'c', 'd', 'e'] },
  ]) {
    assert.equal(rowClassAt(text, at(text), BASE, row), 'item-key', JSON.stringify(row));
  }
});

test('a name the body binds again is not the prop: item-key', () => {
  const text = [
    'export function RosterRow({ member }) {',
    '  return [1].map((member) => <Badge className="roster__badge" />);',
    '}',
    '',
  ].join('\n');
  assert.equal(rowClassAt(text, at(text), BASE, ROW), 'item-key');
});

test('inTsx is true when the className gives the modifier already', () => {
  const written = ` className={\`${BASE} ${BASE}--${DOLLAR}{p.member.id}\`}`;
  const text = rowFile('p', written);
  assert.equal((rowClassAt(text, at(text), BASE, ROW) as { inTsx: boolean }).inTsx, true);
});
