// Pieces of a template the Angular front end reads as the nearest case it already reads: a keyed
// read with a literal key as a property read, an `@if` alias as a local of its block that reads the
// test's value, and an outlet bound to any value that is no literal as the node that value holds.
// The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent, IrNode } from '../../../../src/compile/domain/ir.ts';
import { childLists } from '../../../../src/compile/domain/ir-walk.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';

const signalInput = (name: string): string =>
  `${name}: { classPropertyName: "${name}", publicName: "${name}", isSignal: true, isRequired: false, transformFunction: null }`;

/**
 * A box labelled by the first id of a list its class fills; a step whose label is read through an
 * `@if` alias; a stepper that draws a template given by an input; tabs whose labels an outlet
 * directive draws from each tab.
 */
const PIECES = packageOf(
  '@tiny/pieces',
  [
    declaration(
      'class TinyBox',
      'Component',
      drawn('wd-box', '<div class="wd-box" [attr.aria-labelledby]="_labelledBy[0]"></div>'),
      ['_labelledBy = [];', '_add(id) {', '  this._labelledBy.push(id);', '}'],
    ),
    declaration(
      'class TinyStep',
      'Component',
      [
        ...drawn(
          'wd-step',
          '<div class="wd-step">@if (label(); as given) {<span class="wd-step__text">{{ given.text }}</span>}</div>',
        ),
        `inputs: { ${signalInput('label')} }`,
      ],
      ['label = input(null);'],
    ),
    declaration(
      'class TinyStepper',
      'Component',
      [
        ...drawn(
          'wd-stepper',
          '<header class="wd-stepper__head"><ng-container [ngTemplateOutlet]="prefix()" /></header>',
        ),
        `inputs: { ${signalInput('prefix')} }`,
      ],
      ['prefix = input(null);'],
    ),
    declaration(
      'class TinyPortalHost',
      'Directive',
      ['selector: "[tinyPortalHost]"', 'inputs: { portal: ["tinyPortalHost", "portal"] }'],
      ['_viewContainer = inject(ViewContainerRef);', 'portal = null;'],
    ),
    declaration(
      'class TinyTabs',
      'Component',
      [
        ...drawn(
          'wd-tabs',
          '@for (tab of tabs; track tab) {<span class="wd-tabs__label"><ng-template [tinyPortalHost]="tab.label"></ng-template></span>}',
        ),
        'inputs: { tabs: "tabs" }',
      ],
      ['tabs = [];'],
    ),
  ],
  ['TinyBox', 'TinyStep', 'TinyStepper', 'TinyPortalHost', 'TinyTabs'],
);

const IR = irOfPackage(PIECES);

/** Every node of a list, at any depth. */
const everyNode = (list: IrNode[]): IrNode[] =>
  list.flatMap((node) => [node, ...childLists(node).flatMap(everyNode)]);

/** The component, with nothing in its template left unknown. */
function read(name: string): IrComponent {
  const component = componentIn(IR, name);
  const unread = everyNode(component.template).filter((node) => node.kind === 'unknown');
  assert.deepEqual(unread, [], `${name} reads its whole template`);
  return component;
}

const openNames = (component: IrComponent): string[] => [
  ...new Set(component.open.map((entry) => entry.name)),
];

test('a keyed read with a literal key is read as a property read of its value', () => {
  const box = read('TinyBox');
  const [root] = box.template;
  assert.ok(root?.kind === 'element');
  assert.deepEqual(root.bound, [
    {
      target: 'attribute',
      name: 'aria-labelledby',
      value: {
        kind: 'member',
        object: { kind: 'read', from: 'open', name: '_labelledBy' },
        name: '0',
      },
    },
  ]);
  // The list the class fills is open by its name, never by the text of the read.
  assert.deepEqual(openNames(box), ['_labelledBy']);
});

test("an `@if` alias is a local of its block that reads the test's value", () => {
  const step = read('TinyStep');
  const label = { kind: 'read', from: 'prop', name: 'label' } as const;
  const branch = everyNode(step.template).find((node) => node.kind === 'if');
  assert.ok(branch?.kind === 'if');
  assert.deepEqual(branch.branches[0]?.test, label);
  const values = everyNode(step.template).filter((node) => node.kind === 'value');
  assert.deepEqual(values, [
    { kind: 'value', expr: { kind: 'member', object: label, name: 'text' } },
  ]);
  assert.deepEqual(openNames(step), []);
});

test('a template outlet bound to an input draws the node the input holds', () => {
  const stepper = read('TinyStepper');
  const outlets = everyNode(stepper.template).filter((node) => node.kind === 'outlet');
  assert.deepEqual(outlets, [
    { kind: 'outlet', expr: { kind: 'read', from: 'prop', name: 'prefix' } },
  ]);
  assert.deepEqual(openNames(stepper), []);
});

test("an outlet directive bound to a member of a loop's item draws the node that member holds", () => {
  const tabs = read('TinyTabs');
  const outlets = everyNode(tabs.template).filter((node) => node.kind === 'outlet');
  assert.deepEqual(outlets, [
    {
      kind: 'outlet',
      expr: { kind: 'member', object: { kind: 'read', from: 'local', name: 'tab' }, name: 'label' },
    },
  ]);
  assert.deepEqual(openNames(tabs), []);
  assert.deepEqual(tabs.slots, [], 'the outlet takes no content of the parent');
});
