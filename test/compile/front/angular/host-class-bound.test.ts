// A class the host's static class list holds and a host class binding also names (its own or an
// inherited one) is decided by the binding: with the binding false the element lacks it. So the
// component's host never lists it as a static class.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';

const PACKAGE = packageOf(
  'wd-chips',
  [
    declaration(
      'class ChipBase',
      'Directive',
      ['inputs: { plain: "plain" }', 'host: { properties: { "class.wd-chip-framed": "!plain" } }'],
      ['plain = false;'],
    ),
    declaration(
      'class Chip extends ChipBase',
      'Component',
      [
        ...drawn(
          'wd-chip',
          '<span class="wd-chip-label"></span>',
          '.wd-chip-framed { display: inline-flex; }',
        ),
        'usesInheritance: true',
        'host: { properties: { "class.wd-chip-tall": "tall" }, classAttribute: "wd-chip wd-chip-framed wd-chip-tall" }',
      ],
      ['tall = false;'],
    ),
  ],
  ['Chip', 'ChipBase'],
);

test('a static host class an inherited host class binding names is no static class of the host', () => {
  const chip = componentIn(irOfPackage(PACKAGE), 'Chip');
  assert.deepEqual(chip.host.classes, ['wd-chip']);
  const bound = chip.host.bound.filter((one) => one.target === 'class').map((one) => one.name);
  assert.ok(bound.includes('wd-chip-framed'), 'the inherited binding decides it');
  assert.ok(bound.includes('wd-chip-tall'), "so does the class's own binding");
});
