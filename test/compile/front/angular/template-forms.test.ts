// The Angular front end's reading of three template forms: an outlet with a context whose template
// is a value the class is given is that value where the outlet stands; a container of a column's
// definition that holds only the templates of its cells draws nothing where it stands, each cell
// kept as a part nothing draws by name; and a
// template no directive of which draws it in place (a base package's directive hands it to a
// portal) draws nothing where it stands, its bindings and listeners left to that directive. A
// template a directive makes its view of in place is not read so. The packages are invented
// (`fixtures/template-forms.ts`).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrNode } from '../../../../src/compile/domain/ir.ts';
import { childLists, stateOf } from '../../../../src/compile/domain/ir-walk.ts';
import { FORMS_IR } from '../../fixtures/template-forms.ts';
import { componentIn } from '../../helpers/inline-package.ts';

/** Every node of a list, at any depth. */
const everyNode = (list: IrNode[]): IrNode[] =>
  list.flatMap((node) => [node, ...childLists(node).flatMap(everyNode)]);

test('an outlet with a context whose template is a value the class is given is that value, read where it stands', () => {
  const head = componentIn(FORMS_IR, 'TinyStepHead');
  const nodes = everyNode(head.template);
  assert.deepEqual(
    nodes.filter((node) => node.kind === 'unknown'),
    [],
  );
  const outlets = nodes.flatMap((node) => (node.kind === 'outlet' ? [node.expr.kind] : []));
  // An input map read by a key, and a field of an input, whichever input the template binds first.
  assert.deepEqual(outlets, ['index', 'member']);
});

// Failed while the container's templates were dropped: the view held nothing of the cells, so a
// copy that stands for the column had none to draw in the rows.
test("a container of a column's definition holding only its cells' templates draws nothing where it stands, and keeps each cell as a part named by its definition's attribute", () => {
  const column = componentIn(FORMS_IR, 'TinyTextColumn');
  assert.deepEqual(
    column.template.map((node) => (node.kind === 'fragment' ? node.name : node.kind)),
    ['wdHeadCellDef', 'wdCellDef'],
  );
  const nodes = everyNode(column.template);
  // Nothing draws a part by name, and each holds its cell as the template wrote it.
  assert.deepEqual(
    nodes.filter((node) => node.kind === 'draw' || node.kind === 'unknown'),
    [],
  );
  assert.deepEqual(
    nodes.flatMap((node) => (node.kind === 'element' ? [node.tag] : [])),
    ['th', 'td'],
  );
  assert.notEqual(stateOf(column), 'not-compiled');
});

test('a template a directive hands to a portal draws nothing where it stands, and leaves nothing open', () => {
  const pick = componentIn(FORMS_IR, 'TinyPick');
  assert.deepEqual(
    everyNode(pick.template).filter((node) => node.kind === 'unknown'),
    [],
  );
  assert.deepEqual(
    pick.template.map((node) => node.kind),
    ['element'],
  );
  assert.deepEqual(pick.open, []);
  assert.equal(stateOf(pick), 'done');
});

test('a template a directive makes its view of in place is not read as drawn somewhere else', () => {
  const [only] = componentIn(FORMS_IR, 'TinyShown').template;
  assert.equal(only?.kind, 'unknown');
});

test('a template bound to an input no source declares is not read as drawn somewhere else', () => {
  const [only] = componentIn(FORMS_IR, 'TinyGuess').template;
  assert.equal(only?.kind, 'unknown');
});
