// Which of a template's `<ng-content>`s is given the content, as the framework decides it from the
// template alone, drawn or not: the slots stand view by view (a view's own, then those of each view
// inside it, depth first), of those with one selector the first takes it, of those with none the
// last. Any other draws only its fallback. The package is invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { IrNode } from '../../../../../src/compile/domain/ir.ts';
import { childLists } from '../../../../../src/compile/domain/ir-walk.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../../helpers/parity.ts';

after(stopDrawing);

const ANY = '<ng-content></ng-content>';
const LEAD = '<ng-content select="[wdLead]"></ng-content>';

/** An element of the class `name` around `held`. */
const box = (name: string, held: string): string => `<b class="${name}">${held}</b>`;

/** A component `name` drawing `template`, with the inputs `one` and `two`. */
const component = (name: string, selector: string, template: string): string =>
  declaration(
    `class ${name}`,
    'Component',
    [...drawn(selector, template), 'inputs: { one: "one", two: "two" }'],
    ['one = false;', 'two = false;'],
  );

const IR = irOfPackage(
  packageOf(
    'wd-slots',
    [
      "import * as i0 from '@tiny/core';",
      component(
        'TinyShade',
        'wd-shade',
        `@if (one) {${box('wd-bare', ANY)}} @else {@if (two) {${box('wd-panel', ANY)}}}`,
      ),
      component(
        'TinyOrder',
        'wd-order',
        `@if (one) {${box('wd-nested', LEAD + ANY)}}${box('wd-after', LEAD + ANY)}`,
      ),
      component(
        'TinyDeep',
        'wd-deep',
        `@if (one) {@if (two) {${box('wd-inner', LEAD + ANY)}}}@if (two) {${box('wd-late', LEAD + ANY)}}`,
      ),
      component(
        'TinySpare',
        'wd-spare',
        box('wd-first', '<ng-content><i>None</i></ng-content>') + box('wd-last', ANY),
      ),
    ],
    ['TinyShade', 'TinyOrder', 'TinyDeep', 'TinySpare'],
  ),
);

/** Each slot of `nodes`, by its name, with the class of the element it stands in. */
const standing = (nodes: IrNode[], inside = ''): string[] =>
  nodes.flatMap((node) => {
    const within = node.kind === 'element' ? (node.attributes.class ?? '') : inside;
    return [
      ...(node.kind === 'slot' ? [`${node.name ?? 'any'} in ${inside}`] : []),
      ...childLists(node).flatMap((list) => standing(list, within)),
    ];
  });

const slotsOf = (name: string): string[] => standing(componentIn(IR, name).template);

// Failed while each `<ng-content>` was a slot of its own: the first branch drew the content too.
test('of two slots with no selector only the last is given the content, whichever is drawn', async () => {
  assert.deepEqual(slotsOf('TinyShade'), ['any in wd-panel']);
  const compiled = describeIr(IR, noValues);
  const [first] = componentOf(compiled, 'TinyShade').examples;
  assert.ok(first, 'TinyShade has an example');
  const copyOf = (code: string): Promise<string> =>
    drawCopy(compiled, 'TinyShade', { ...first, code, imports: ['TinyShade'] });
  const bare = await copyOf('<TinyShade one={true}>Inside</TinyShade>');
  assert.match(bare, /<b class="wd-bare"><\/b>/, bare);
  const panel = await copyOf('<TinyShade two={true}>Inside</TinyShade>');
  assert.match(panel, /<b class="wd-panel">Inside<\/b>/, panel);
});

test("a view's own slots stand before those of a view inside it, also one written earlier", () => {
  assert.deepEqual(slotsOf('TinyOrder'), ['any in wd-nested', 'wdLead in wd-after']);
  // The slots of the component stay those its template names, in the order it names them.
  assert.deepEqual(
    componentIn(IR, 'TinyOrder').slots.map(({ name }) => name),
    ['wdLead', null],
  );
});

test('the slots of a view inside a view stand before those of the next view', () => {
  assert.deepEqual(slotsOf('TinyDeep'), ['wdLead in wd-inner', 'any in wd-late']);
});

test('a slot that is never given the content is its fallback where it stands', () => {
  assert.deepEqual(slotsOf('TinySpare'), ['any in wd-last']);
  const [first] = componentIn(IR, 'TinySpare').template;
  assert.ok(first?.kind === 'element', 'the first box is an element');
  assert.deepEqual(
    first.children.map((node) => (node.kind === 'element' ? node.tag : node.kind)),
    ['i'],
  );
});
