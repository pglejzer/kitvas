// The blank pieces of a bound text of a template: which of them a copy draws. The package and its
// names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrNode } from '../../../../../src/compile/domain/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';

/** What a component's template of `text` holds: a text as it is, a value as its name in braces. */
function heldBy(text: string): string {
  const tally = declaration('class TinyTally', 'Component', [
    ...drawn('wd-tally', text),
    'inputs: { done: "done", all: "all" }',
  ]);
  const lines = ["import * as i0 from '@tiny/core';", tally];
  const ir = irOfPackage(packageOf('wd-tally', lines, ['TinyTally']));
  const shown = (node: IrNode): string => {
    if (node.kind === 'text') return node.value;
    if (node.kind === 'value' && node.expr.kind === 'read') return `{${node.expr.name}}`;
    return node.kind === 'element' ? `<${node.children.map(shown).join('')}>` : '?';
  };
  return componentIn(ir, 'TinyTally').template.map(shown).join('');
}

test('the space between two values, or between a value and the node beside it, is kept', () => {
  // Failed while a blank piece was left out: the copy wrote "3of" and "310".
  assert.equal(heldBy('<b>{{ done }} {{ all }}</b>'), '<{done} {all}>');
  assert.equal(heldBy('{{ done }} <i>of</i> {{ all }}'), '{done} <of> {all}');
});

test('a space at each end of a bound text is kept, one for a line break and its indent', () => {
  // Failed while a blank end was left out: "<{done}>", narrower by a space where a sheet draws a
  // box after the text.
  assert.equal(heldBy('<b> {{ done }} </b>'), '< {done} >');
  assert.equal(heldBy('<b>\n    {{ done }}\n  </b>'), '< {done} >');
});
