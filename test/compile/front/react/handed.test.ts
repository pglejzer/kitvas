// A part whose required value no example can write takes it from the component of its family that
// hands it to a render function. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { ExportFacts, PropFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const WORDS = prop('children', {
  fromReact: true,
  type: typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] }),
});

/** Optional children: a node, or a function of a scope. */
const SCOPED = prop('children', {
  type: typeFacts({
    kinds: ['callable', 'object', 'string'],
    returns: 'node',
    takesElement: true,
    handed: { named: '', fits: [] },
  }),
});

/** A required prop of a class the package does not export, with what hands a value of it on. */
const classy = (name: string, handedBy: PropFacts['handedBy']): PropFacts =>
  prop(name, {
    optional: false,
    type: typeFacts({ kinds: ['object'] }),
    ...(handedBy === undefined ? {} : { handedBy }),
  });

const from = (holder: string, slot: string, member: string) => ({
  key: `key:${holder}`,
  prop: slot,
  member,
});

function componentOf(exports: ExportFacts[], name: string) {
  const found = describeReact(readOf(exports), NPM_SOURCE).components.find((c) => c.name === name);
  assert.ok(found, `component ${name}`);
  return found;
}

test('a value the children function of the holder is handed is given to the part inside it', () => {
  const exports = [
    exported('Month', { signatures: [[SCOPED]] }),
    exported('MonthCell', {
      signatures: [[classy('day', [from('Month', 'children', 'day')]), WORDS]],
    }),
    // Two values, one member: it is taken once.
    exported('MonthCellPick', {
      signatures: [
        [
          classy('day', [from('Month', 'children', 'day')]),
          classy('month', [from('Month', 'children', 'day')]),
          WORDS,
        ],
      ],
    }),
  ];
  const holder = {
    name: 'Month',
    opening: '<Month>{({ day }) => ',
    closing: '}</Month>',
    imports: ['Month'],
  };
  const cell = componentOf(exports, 'MonthCell');
  assert.equal(cell.alone, null);
  assert.deepEqual(cell.handed, {
    holder,
    part: {
      title: 'Default',
      code: '<MonthCell day={day}>Month cell</MonthCell>',
      imports: ['MonthCell'],
    },
  });
  const pick = componentOf(exports, 'MonthCellPick').handed;
  assert.deepEqual(pick?.holder, holder);
  assert.equal(
    pick?.part.code,
    '<MonthCellPick day={day} month={day}>Month cell pick</MonthCellPick>',
  );
  assert.equal(componentOf(exports, 'Month').handed, undefined);
});

test('a render prop hands it on too, beside what its holder requires; a member of the name of the prop goes first', () => {
  const exports = [
    exported('Sheet', {
      signatures: [
        [
          prop('label', { optional: false, type: typeFacts({ kinds: ['string'] }) }),
          prop('renderLine', {
            type: typeFacts({
              kinds: ['callable'],
              returns: 'element',
              handed: { named: '', fits: [] },
            }),
          }),
        ],
      ],
    }),
    exported('SheetLine', {
      signatures: [
        [
          classy('line', [
            from('Sheet', 'renderLine', 'first'),
            from('Sheet', 'renderLine', 'line'),
          ]),
        ],
      ],
    }),
  ];
  assert.deepEqual(componentOf(exports, 'SheetLine').handed, {
    holder: {
      name: 'Sheet',
      opening: '<Sheet label="label" renderLine={({ line }) => ',
      closing: '} />',
      imports: ['Sheet'],
    },
    part: { title: 'Default', code: '<SheetLine line={line} />', imports: ['SheetLine'] },
  });
});

test('no example is made in a holder of another family, or in one that gives only some of the values', () => {
  const exports = [
    exported('Month', { signatures: [[SCOPED]] }),
    exported('YearCell', { signatures: [[classy('day', [from('Month', 'children', 'day')])]] }),
    exported('MonthSpan', {
      signatures: [[classy('day', [from('Month', 'children', 'day')]), classy('zone', undefined)]],
    }),
  ];
  assert.equal(componentOf(exports, 'YearCell').handed, undefined);
  assert.equal(componentOf(exports, 'MonthSpan').handed, undefined);
});
