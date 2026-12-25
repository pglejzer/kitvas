// A part that only the template of the part it stands in draws, whatever stands inside that one's
// element: it is shown at rest and in each value that template passes on, never in one that could
// not reach it. Where that template draws it for each item of a list its code fills, the run may
// hold it in that part given such a list. The components are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { type Drawn, describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  classOn,
  component,
  componentOf,
  ENTRY,
  input,
  irOf,
  local,
  member,
  noValues,
  open,
  prop,
  property,
  slot,
} from '../../fixtures/ir.ts';

const plain = component('Leaf', {
  selector: 'wd-leaf',
  host: {
    tags: ['wd-leaf'],
    classes: ['wd-leaf'],
    bound: [classOn('wd-leaf--busy', prop('busy')), classOn('wd-leaf--flat', prop('flat'))],
  },
  props: [input('busy', 'boolean', 'false'), input('flat', 'boolean', 'false')],
});
/** A leaf, which stands in an arbor. */
const LEAF: IrComponent = { ...plain, stand: { ...plain.stand, inside: 'Arbor' } };

/**
 * An arbor that takes no content and draws a leaf for each of its rows: `busy` bound from the row,
 * `flat` from an input of its own.
 */
const arbor = (stand: Partial<IrComponent['stand']> = {}): IrComponent => {
  const made = component('Arbor', {
    selector: 'wd-arbor',
    host: { tags: ['wd-arbor'], classes: ['wd-arbor'] },
    props: [input('data', 'unknown'), input('level', 'boolean', 'false')],
    open: [member('rows', 'list', true)],
    // A slot of its own that asks for something else takes no leaf.
    slots: [{ name: 'mark', select: '[wdMark]' }],
    template: [
      slot('mark'),
      {
        kind: 'for',
        item: 'row',
        of: open('rows'),
        named: {},
        children: [
          {
            kind: 'component',
            name: 'Leaf',
            tag: 'wd-leaf',
            attributes: {},
            bound: [property('busy', local('row')), property('flat', prop('level'))],
            listeners: [],
            children: [],
          },
        ],
        empty: [],
      },
    ],
  });
  return { ...made, stand: { ...made.stand, ...stand } };
};

const ITEMS = { data: "[{ title: 'a' }]" };

const leavesOf = (
  parent: IrComponent,
  drawn?: (name: string, index: number) => Drawn | undefined,
) => componentOf(describeIr(irOf([LEAF, parent]), noValues, drawn), 'Leaf').examples;

test('a part only the template of the part it stands in draws is shown in the values that template passes on', () => {
  // Failed while each value its look reads had an example: a busy leaf never stood anywhere, and
  // the run refused it.
  assert.deepEqual(
    leavesOf(arbor()).map(({ title }) => title),
    ['At rest', 'flat'],
  );
});

test('one whose parent holds what stands inside it keeps an example of each value', () => {
  const holding = arbor();
  const slots = [...CHILDREN, ...holding.slots];
  const parent = { ...holding, slots, template: [slot(), ...holding.template] };
  assert.deepEqual(
    leavesOf(parent).map(({ title }) => title),
    ['At rest', 'busy', 'flat'],
  );
});

test('a part drawn for each item of a list is held in the part that draws it, given such a list', () => {
  const [atRest, flat] = leavesOf(arbor({ items: ITEMS }));
  // Failed while a part that stands in another was held nowhere: it was handed to an arbor that
  // draws nothing of it, and with no rows no leaf of its own either.
  assert.deepEqual(atRest?.mount.held, {
    markup: `<wd-arbor [data]="[{ title: 'a' }]"></wd-arbor>`,
    imports: [
      { name: 'Leaf', from: ENTRY },
      { name: 'Arbor', from: ENTRY },
    ],
  });
  const markup = flat?.mount.held?.markup ?? '';
  assert.match(markup, /\[level\]="true"/);
  assert.match(markup, /\[data\]="\[\{ title: 'a' \}\]"/);
  // With no such list it stays where it stood.
  assert.equal(leavesOf(arbor())[0]?.mount.held, undefined);
});

test('a part such a part draws in turn is held in the one that draws them both, given the list', () => {
  const vein = component('Vein', {
    selector: 'wd-vein',
    host: {
      tags: ['wd-vein'],
      classes: ['wd-vein'],
      bound: [classOn('wd-vein--thin', prop('thin')), classOn('wd-vein--dry', prop('dry'))],
    },
    props: [input('thin', 'boolean', 'false'), input('dry', 'boolean', 'false')],
  });
  const leaf: IrComponent = {
    ...LEAF,
    template: [
      {
        kind: 'component',
        name: 'Vein',
        tag: 'wd-vein',
        attributes: {},
        bound: [property('thin', prop('flat')), property('dry', prop('busy'))],
        listeners: [],
        children: [],
      },
    ],
  };
  const drawing = irOf([vein, leaf, arbor({ items: ITEMS })]);
  const [atRest, ...others] = componentOf(describeIr(drawing, noValues), 'Vein').examples;
  // Failed while it was held in the leaf alone, which stands in an arbor that draws none of it.
  assert.deepEqual(atRest?.mount.held, {
    markup: `<wd-arbor [data]="[{ title: 'a' }]"></wd-arbor>`,
    imports: [
      { name: 'Vein', from: ENTRY },
      { name: 'Arbor', from: ENTRY },
    ],
  });
  // What the leaf takes from an input of the arbor reaches the vein; what it takes from its row does not.
  const held = Object.fromEntries(others.map((one) => [one.title, one.mount.held?.markup]));
  assert.match(held.thin ?? '', /\[level\]="true"/);
  assert.equal(held.dry, undefined);
});

test('held whole there by the run, its copy is that part given the same list', () => {
  const whole = (name: string, index: number): Drawn | undefined =>
    name === 'Leaf' && index === 0
      ? { html: '<wd-arbor><wd-leaf></wd-leaf></wd-arbor>', values: {}, whole: true, held: true }
      : undefined;
  const [atRest] = leavesOf(arbor({ items: ITEMS }), whole);
  // Failed while the copy stood as a child of an arbor with no rows, which draws none.
  assert.equal(atRest?.code, "<Arbor data={[{ title: 'a' }]} />");
  assert.deepEqual(atRest?.imports, ['Arbor']);
});
