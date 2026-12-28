// A template a base package's directive hands on to be shown somewhere else in the page, read by the
// Angular front end: that directive with what the template gives its inputs, the directives beside
// it, the names an export name gives, and what the template holds, none of it a look at rest. The
// styles in that directive's module are the kit's. The packages are invented (`fixtures/elsewhere.ts`).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrNode } from '../../../../../src/compile/domain/ir.ts';
import { stateOf } from '../../../../../src/compile/domain/ir-walk.ts';
import { PICKS_IR } from '../../../fixtures/elsewhere.ts';
import { componentIn } from '../../../helpers/inline-package.ts';

type Views = Extract<IrNode, { kind: 'views' }>;

const viewsIn = (name: string): Views | undefined =>
  componentIn(PICKS_IR, name).template.find((node): node is Views => node.kind === 'views');

test('a template handed on is kept with the directive that hands it on, its inputs and the directives beside it', () => {
  const views = viewsIn('TinyPick');
  // Failed while such a template was read as nothing: the component held no trace of its list.
  assert.equal(views?.directive, 'TinyFloat');
  assert.deepEqual(Object.keys(views.inputs), ['origin', 'open']);
  assert.deepEqual(views.elsewhere?.beside, { TinyPlaced: {} });
  assert.deepEqual(
    views.children.map((node) => (node.kind === 'element' ? node.tag : node.kind)),
    ['ul'],
  );
});

test('a name given by an export name is that directive, on an element and on such a template', () => {
  const [button] = componentIn(PICKS_IR, 'TinyPick').template;
  // Failed while a name with an export name was dropped: what the template read by it was open.
  assert.deepEqual(button?.kind === 'element' && button.reads, { origin: 'TinyOrigin' });
  assert.deepEqual(viewsIn('TinyBubble')?.elsewhere?.reads, { float: 'TinyFloat' });
});

test('a component whose whole template is such a template compiles, and nothing of it is a look at rest', () => {
  const bubble = componentIn(PICKS_IR, 'TinyBubble');
  // Failed while a named template of a directive was unknown: the component was not compiled.
  assert.equal(stateOf(bubble), 'behaviour');
  assert.deepEqual(
    bubble.open.filter((entry) => entry.look),
    [],
  );
});

test("the styles in the module of a base's directive that hands a template on are sheets of the kit", () => {
  // Failed while only a style loader with nothing on its host was one: the pane had no styles.
  assert.deepEqual(PICKS_IR.sheets, [
    { name: 'TinyFloatStyles', css: '.wd-pane { position: fixed; }' },
  ]);
});
