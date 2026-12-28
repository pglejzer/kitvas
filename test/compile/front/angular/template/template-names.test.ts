// Where the name of a template's own `<ng-template #name>` is seen: anywhere in the view it is
// declared in and in the views inside it, never in a view around it, where the name reads the
// class's member. `this.name` and the class's own code read the member everywhere. The package is
// invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent, IrExpr, IrNode } from '../../../../../src/compile/domain/ir.ts';
import { childLists } from '../../../../../src/compile/domain/ir-walk.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';

/** A card drawing `template`, which may hold a frame, with `inputs` and the class's `members`. */
const cardOf = (template: string, inputs: string[], members: string[] = []): IrComponent =>
  componentIn(
    irOfPackage(
      packageOf(
        'wd-names',
        [
          "import * as i0 from '@tiny/core';",
          declaration(
            'class TinyFrame',
            'Component',
            [...drawn('wd-frame', '<b>{{ heading }}</b>'), 'inputs: { heading: "heading" }'],
            ["heading = '';"],
          ),
          declaration(
            'class TinyCard',
            'Component',
            [
              ...drawn('wd-card', template),
              `inputs: { ${inputs.map((one) => `${one}: "${one}"`).join(', ')} }`,
            ],
            [...inputs.map((one) => `${one} = null;`), ...members],
          ),
        ],
        ['TinyFrame', 'TinyCard'],
      ),
    ),
    'TinyCard',
  );

/** Every node of a list, at any depth. */
const everyNode = (list: IrNode[]): IrNode[] =>
  list.flatMap((node) => [node, ...childLists(node).flatMap(everyNode)]);

/** What each binding of the card's elements reads, in the template's order. */
const boundIn = (card: IrComponent): IrExpr[] =>
  everyNode(card.template).flatMap((node) =>
    node.kind === 'element' || node.kind === 'component' ? node.bound.map((one) => one.value) : [],
  );

const PLAIN: IrExpr = { kind: 'literal', value: 'Plain' };
const OWN: IrExpr = { kind: 'read', from: 'template', name: 'heading' };

test("a name read outside the view of the template that has it is the class's member", () => {
  // Failed while the name was the template's at any depth: the frame was given the template.
  const card = cardOf(
    '<wd-frame [heading]="heading">@if (open) {<ng-template #heading><i>Own</i></ng-template>}</wd-frame>',
    ['open'],
    ["heading = 'Plain';"],
  );
  assert.deepEqual(boundIn(card), [PLAIN]);
});

test("an outlet outside the view of the template it names draws the class's member", () => {
  // Failed while each outlet drew the template: by its name, and in place with a context.
  const card = cardOf(
    [
      '@if (open) {<ng-template #mark let-at><i>{{ at }}</i></ng-template>}',
      '<ng-container *ngTemplateOutlet="mark"></ng-container>',
      '<ng-container *ngTemplateOutlet="mark; context: { $implicit: open }"></ng-container>',
    ].join(''),
    ['open', 'mark'],
  );
  assert.deepEqual(
    card.template.map((node) => (node.kind === 'outlet' ? node.expr : node.kind)),
    [
      'if',
      { kind: 'read', from: 'prop', name: 'mark' },
      { kind: 'read', from: 'prop', name: 'mark' },
    ],
  );
});

test('a name is the template in all of its view, also before it, and in the views inside, whatever the class holds by it', () => {
  // Failed while an input of that name was read first.
  const card = cardOf(
    '<b [attr.data-at]="heading"></b><div><ng-template #heading><i>Own</i></ng-template></div>@if (open) {<u [attr.data-at]="heading"></u>}',
    ['open', 'heading'],
  );
  assert.deepEqual(boundIn(card), [OWN, OWN]);
});

test("`this.name` and a member the class works out read the class's member beside a template of that name", () => {
  // Failed while both read the template.
  const card = cardOf(
    '<b [attr.data-at]="this.heading" [attr.data-in]="worked"></b><ng-template #heading><i>Own</i></ng-template>',
    ['open'],
    ["heading = 'Plain';", 'get worked() {', '  return this.heading;', '}'],
  );
  assert.deepEqual(boundIn(card), [PLAIN, PLAIN]);
});
