// The Angular front end's reading of a directive a component's own template writes: that view gives
// it what it needs, so its stand names the first such component, and its example is that one's when
// alone it throws or draws nothing. On an element or on a template, bound or not. One no template
// writes names none, nor does a component, which a view's own nodes name. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';

const PEGS = packageOf(
  '@tiny/pegs',
  [
    "import * as i0 from '@tiny/core';",
    ...['Hook', 'Peg', 'Spare'].map((name) =>
      declaration(
        `class Tiny${name}`,
        'Directive',
        [`selector: "[wd${name}]"`, `inputs: { held: "wd${name}" }`],
        ['held;'],
      ),
    ),
    declaration('class TinyCap', 'Component', drawn('wd-cap', '<i class="wd-cap"></i>')),
    declaration(
      'class TinyRail',
      'Component',
      drawn(
        'wd-rail',
        '<span wdPeg></span><ng-template [wdHook]="given"></ng-template><wd-cap></wd-cap>',
      ),
      ['given = null;'],
    ),
    declaration('class TinyWall', 'Component', drawn('wd-wall', '<b wdPeg></b>')),
  ],
  ['TinyCap', 'TinyHook', 'TinyPeg', 'TinyRail', 'TinySpare', 'TinyWall'],
);

const IR = irOfPackage(PEGS);

test('a directive a template of the package writes names the first component whose template does', () => {
  // Failed while only the components a view draws were known: the hook had nowhere else to stand.
  assert.equal(componentIn(IR, 'TinyHook').stand.view, 'TinyRail');
  assert.equal(componentIn(IR, 'TinyPeg').stand.view, 'TinyRail');
  for (const name of ['TinySpare', 'TinyCap', 'TinyRail'])
    assert.equal(Object.hasOwn(componentIn(IR, name).stand, 'view'), false, name);
});

test('its first example may be held in that component, as that one stands', () => {
  const [atRest] = componentOf(describeIr(IR, noValues), 'TinyHook').examples;
  assert.match(atRest?.mount.held?.markup ?? '', /^<wd-rail\b[^>]*>/);
  assert.deepEqual(
    atRest?.mount.held?.imports.map(({ name }) => name),
    ['TinyHook', 'TinyRail'],
  );
});
