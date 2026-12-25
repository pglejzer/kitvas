// A template that stands on a directive of the package whose class draws views in its place, read
// by the Angular front end: the directive, what the template gives its inputs, on the element's own
// line or bound, the template's `let-` names as keys of the context its view gives, and a named
// template of the component handed to it. The packages are invented (`fixtures/views.ts`).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Ir, IrExpr, IrNode } from '../../../../../src/compile/domain/ir.ts';
import { childLists } from '../../../../../src/compile/domain/ir-walk.ts';
import { SAYS_IR, WHEN_IR } from '../../../fixtures/views.ts';
import { componentIn } from '../../../helpers/inline-package.ts';

type Views = Extract<IrNode, { kind: 'views' }>;

/** Every node of a list, at any depth. */
const everyNode = (list: IrNode[]): IrNode[] =>
  list.flatMap((node) => [node, ...childLists(node).flatMap(everyNode)]);

/** The one template of `name` a directive draws. */
function viewsIn(ir: Ir, name: string): Views {
  const [only, more] = everyNode(componentIn(ir, name).template).filter(
    (node): node is Views => node.kind === 'views',
  );
  assert.ok(only !== undefined && more === undefined, `${name} holds one such template`);
  return only;
}

const prop = (name: string): IrExpr => ({ kind: 'read', from: 'prop', name });

/** The value a node draws as text, the first inside `views`. */
const drawnValue = (views: Views): IrExpr | undefined =>
  everyNode(views.children).flatMap((node) => (node.kind === 'value' ? [node.expr] : []))[0];

test("a directive on a container's own line is kept with its input, its template reading the name it gives from the context", () => {
  const views = viewsIn(SAYS_IR, 'TinyTag');
  // Failed while such a template was not read: the node was unknown and its input open.
  assert.equal(views.directive, 'TinySays');
  assert.deepEqual(views.inputs, { wdSays: prop('label') });
  assert.deepEqual(drawnValue(views), {
    kind: 'member',
    object: { kind: 'read', from: 'local', name: views.given },
    name: '$implicit',
  });
  assert.deepEqual(componentIn(SAYS_IR, 'TinyTag').open, []);
});

test('a directive bound on a template is kept with each of its inputs, a context written as an object too', () => {
  const views = viewsIn(SAYS_IR, 'TinyCell');
  // Failed while such a template was not read: the node was unknown.
  assert.deepEqual(views.inputs, {
    wdSays: prop('render'),
    wdSaysContext: { kind: 'object', entries: { $implicit: prop('value') } },
  });
  assert.deepEqual(componentIn(SAYS_IR, 'TinyCell').open, []);
});

test('a named template of the component a directive is given is handed as the function that draws it', () => {
  const views = viewsIn(WHEN_IR, 'TinyDoor');
  // Failed while such a template was not read: nothing drew the named template.
  assert.deepEqual(views.inputs, {
    wdWhen: prop('ready'),
    wdWhenElse: { kind: 'read', from: 'local', name: '$shut' },
  });
  assert.deepEqual(views.fragments, ['shut']);
  assert.deepEqual(componentIn(WHEN_IR, 'TinyDoor').open, []);
});

test('a directive handed a named template that takes names from its context stays not read', () => {
  const nodes = everyNode(componentIn(WHEN_IR, 'TinyGate').template);
  assert.ok(nodes.some((node) => node.kind === 'unknown'));
});
