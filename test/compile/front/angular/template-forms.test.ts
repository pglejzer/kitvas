// The Angular front end's reading of two template forms: an outlet with a context whose template is
// a value the class is given is that value where the outlet stands, and a container of a column's
// definition that holds only the templates of its cells draws nothing where it stands. The package
// is invented (`fixtures/template-forms.ts`).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { childLists, type IrNode, stateOf } from '../../../../src/compile/domain/ir.ts';
import { FORMS } from '../../fixtures/template-forms.ts';
import { componentIn, irOfPackage } from '../../helpers/inline-package.ts';

const IR = irOfPackage(FORMS);

/** Every node of a list, at any depth. */
const everyNode = (list: IrNode[]): IrNode[] =>
  list.flatMap((node) => [node, ...childLists(node).flatMap(everyNode)]);

test('an outlet with a context whose template is a value the class is given is that value, read where it stands', () => {
  const head = componentIn(IR, 'TinyStepHead');
  const nodes = everyNode(head.template);
  assert.deepEqual(
    nodes.filter((node) => node.kind === 'unknown'),
    [],
  );
  const outlets = nodes.flatMap((node) => (node.kind === 'outlet' ? [node.expr.kind] : []));
  // An input map read by a key, and a field of an input, whichever input the template binds first.
  assert.deepEqual(outlets, ['index', 'member']);
});

test("a container of a column's definition holding only its cells' templates draws nothing where it stands", () => {
  const column = componentIn(IR, 'TinyTextColumn');
  assert.deepEqual(column.template, []);
  assert.notEqual(stateOf(column), 'not-compiled');
});
