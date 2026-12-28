// The Angular front end's reading of what a component that draws a part for each item of a list its
// code fills is given to draw one: the first input that takes a list of objects of the package's
// own type, with the simplest such object. None for a component that draws parts from no such list,
// nor for one whose object needs what has no simplest value. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  componentIn,
  declaration,
  declared,
  drawn,
  irOfPackage,
  packageWith,
  typesOf,
} from '../../../helpers/inline-package.ts';

const NAMES = ['TinyArbor', 'TinyHedge', 'TinyLeaf', 'TinyRow'];

/** A component that draws a leaf for each of its `rows`, which its code fills from its `data`. */
const filling = (name: string, selector: string): string =>
  declaration(
    `class ${name}`,
    'Component',
    [
      ...drawn(selector, '@for (row of rows; track row) {<wd-leaf></wd-leaf>}'),
      'inputs: { marks: "marks", data: "data" }',
    ],
    ['marks;', 'data;', 'rows = [];', 'ngOnChanges() {', '  this.rows = this.data.slice();', '}'],
  );

const IR = irOfPackage(
  packageWith(
    '@tiny/arbor',
    'tiny-arbor',
    [
      "import * as i0 from '@angular/core';",
      declaration('class TinyLeaf', 'Component', drawn('wd-leaf', '<i class="wd-leaf__in"></i>')),
      filling('TinyArbor', 'wd-arbor'),
      filling('TinyHedge', 'wd-hedge'),
      declaration(
        'class TinyRow',
        'Component',
        [
          ...drawn('wd-row', '@for (one of data; track one) {<wd-leaf></wd-leaf>}'),
          'inputs: { data: "data" }',
        ],
        ['data;'],
      ),
    ],
    NAMES,
    typesOf(
      [
        'interface TinyKeyed {',
        '    key: string;',
        '}',
        'interface TinyLeafOptions extends TinyKeyed {',
        '    title: string;',
        '    icon?: string;',
        '    [key: string]: unknown;',
        '}',
        'interface TinyOwned {',
        '    title: string;',
        '    owner: TinyLeaf;',
        '}',
        ...declared('TinyLeaf', [], 'cmp', 'wd-leaf'),
        // A bundler numbers a name it imports from another file.
        ...declared(
          'TinyArbor',
          ['marks: string[];', 'data: TinyLeaf$1[] | TinyLeafOptions$1[];'],
          'cmp',
          'wd-arbor',
        ),
        ...declared('TinyHedge', ['marks: string[];', 'data: TinyOwned[];'], 'cmp', 'wd-hedge'),
        ...declared('TinyRow', ['data: TinyLeafOptions[];'], 'cmp', 'wd-row'),
      ],
      NAMES,
    ),
  ),
);

test('a component that draws a part for each item of a list its code fills is given one simplest object', () => {
  // Failed while nothing said what fills the list: empty at rest, the component drew no leaf, and
  // the leaf that stands only there had no original.
  assert.deepEqual(componentIn(IR, 'TinyArbor').stand.items, {
    data: "[{ title: 'a', key: 'a' }]",
  });
});

test('one whose object needs what has no simplest value, or that draws parts from its own input, is given none', () => {
  assert.equal(componentIn(IR, 'TinyHedge').stand.items, undefined);
  assert.equal(componentIn(IR, 'TinyRow').stand.items, undefined);
});
