// The Angular front end's reading of the input that shows a component whose effect reads a member
// the class computes, which reads the input (directly or by another computed member). The package
// is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';

/** A two-way signal input `name`. */
const model = (name: string): string[] => [
  `inputs: { ${name}: { classPropertyName: "${name}", publicName: "${name}", isSignal: true, isRequired: false, transformFunction: null } }`,
  `outputs: { ${name}: "${name}Change" }`,
];

/** A constructor with one effect that reads the member `read` and sets the state `shade` true. */
const effectReading = (read: string): string[] => [
  'constructor() {',
  '  effect(() => {',
  `    const now = this.${read}();`,
  '    untracked(() => {',
  '      if (now) this.shade.set(true);',
  '    });',
  '  });',
  '}',
];

/** A component that draws nothing until its shade is set, by an effect reading `read`. */
const sheet = (name: string, input: string, members: string[], read: string): string =>
  declaration(
    `class ${name}`,
    'Component',
    [
      ...drawn(`wd-${name.toLowerCase()}`, '@if (shade()) {<div class="wd-sheet"></div>}'),
      ...model(input),
    ],
    ['shade = signal(false);', `${input} = model(false);`, ...members, ...effectReading(read)],
  );

const PACKAGE = packageOf(
  '@tiny/computed',
  [
    "import * as i0 from '@angular/core';",
    // The effect reads a member computed from the input.
    sheet('TinyOne', 'open', ['isOpen = computed(() => this.open() && true);'], 'isOpen'),
    // The effect reads a member computed from a member computed from the input.
    sheet(
      'TinyTwo',
      'open',
      ['inner = computed(() => !this.open());', 'outer = computed(() => !this.inner());'],
      'outer',
    ),
    // The members read each other and neither reads the input.
    sheet(
      'TinyLoop',
      'open',
      ['left = computed(() => this.right());', 'right = computed(() => this.left());'],
      'left',
    ),
    // The member it reads computes from nothing the input holds.
    sheet('TinyPlain', 'open', ['count = computed(() => 1);'], 'count'),
  ],
  ['TinyLoop', 'TinyOne', 'TinyPlain', 'TinyTwo'],
);

test('an effect reading a computed member that reads the input shows the component by it', () => {
  // Failed while an effect counted only the inputs it read itself: nothing showed the component.
  assert.equal(componentIn(irOfPackage(PACKAGE), 'TinyOne').stand.shows, 'open');
});

test('an effect reading a chain of computed members that ends in the input shows the component', () => {
  // Failed while an effect counted only the inputs it read itself: nothing showed the component.
  assert.equal(componentIn(irOfPackage(PACKAGE), 'TinyTwo').stand.shows, 'open');
});

test('computed members that read each other and no input show nothing', () => {
  assert.equal(componentIn(irOfPackage(PACKAGE), 'TinyLoop').stand.shows, undefined);
});

test('a computed member that reads no input shows nothing', () => {
  assert.equal(componentIn(irOfPackage(PACKAGE), 'TinyPlain').stand.shows, undefined);
});
