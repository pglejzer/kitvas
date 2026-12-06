// The Angular front end's reading of the input that shows a component whose template draws nothing
// until a state of its class is true: an effect of its code reads the input and sets that state
// true. A component whose template is one such component, given that input from a prop of its own,
// is shown by that prop. The package is invented.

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

/** A constructor with one effect that reads the input `input` and sets the state `state` true. */
const effectOn = (input: string, state: string): string[] => [
  'constructor() {',
  '  effect(() => {',
  `    const now = this.${input}();`,
  '    untracked(() => {',
  `      if (now) this.${state}.set(true);`,
  '    });',
  '  });',
  '}',
];

const SHOWN = packageOf(
  '@tiny/shown',
  [
    "import * as i0 from '@angular/core';",
    // Draws nothing until its shade is set, which its effect sets once `visible` is true.
    declaration(
      'class TinySheet',
      'Component',
      [
        ...drawn(
          'wd-sheet',
          '@if (shade()) {<div class="wd-sheet"><ng-content></ng-content></div>}',
        ),
        ...model('visible'),
      ],
      ['shade = signal(false);', 'visible = model(false);', ...effectOn('visible', 'shade')],
    ),
    // Its template is the sheet, given `visible` from its own.
    declaration(
      'class TinyAsk',
      'Component',
      [
        ...drawn(
          'wd-ask',
          '<wd-sheet [visible]="visible()"><p class="wd-ask">Sure?</p></wd-sheet>',
        ),
        ...model('visible'),
      ],
      ['visible = model(false);'],
    ),
    // Its effect reads `shown` but sets another state than the one its template tests.
    declaration(
      'class TinyNote',
      'Component',
      [...drawn('wd-note', '@if (shade()) {<div class="wd-note"></div>}'), ...model('shown')],
      [
        'shade = signal(false);',
        'seen = signal(false);',
        'shown = model(false);',
        ...effectOn('shown', 'seen'),
        'reveal() { this.shade.set(true); }',
      ],
    ),
  ],
  ['TinyAsk', 'TinyNote', 'TinySheet'],
);

test('the input an effect turns into the state its template tests shows the component', () => {
  // Failed while nothing read the effect: the sheet had no input that shows it.
  const ir = irOfPackage(SHOWN);
  assert.equal(componentIn(ir, 'TinySheet').stand.shows, 'visible');
});

test('a component whose template is a shown one is shown by the prop it gives that input', () => {
  // Failed while only a component's own effect counted: the ask had none.
  const ir = irOfPackage(SHOWN);
  assert.equal(componentIn(ir, 'TinyAsk').stand.shows, 'visible');
});

test('an effect that sets a state its template does not test shows nothing', () => {
  const ir = irOfPackage(SHOWN);
  assert.equal(componentIn(ir, 'TinyNote').stand.shows, undefined);
});
