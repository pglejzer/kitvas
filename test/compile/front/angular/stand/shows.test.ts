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

/** A component whose host element is shown by code writing its display, once an input is true. */
const HOSTED = packageOf(
  '@tiny/hosted',
  [
    "import * as i0 from '@angular/core';",
    // The effect calls a method of the class that writes the host's display.
    declaration(
      'class TinyMask',
      'Component',
      [...drawn('wd-mask', '<ng-content></ng-content>'), ...model('active')],
      [
        'active = model(false);',
        'constructor() {',
        '  effect(() => {',
        '    const now = this.active();',
        '    if (now) this.reveal();',
        '  });',
        '}',
        'reveal() {',
        "  this.el.nativeElement.style.display = 'flex';",
        '}',
      ],
    ),
    // The effect itself writes the host's display.
    declaration(
      'class TinyVeil',
      'Component',
      [...drawn('wd-veil', '<ng-content></ng-content>'), ...model('covered')],
      [
        'covered = model(false);',
        'constructor() {',
        '  effect(() => {',
        '    const now = this.covered();',
        "    this.el.nativeElement.style.setProperty('display', now ? 'block' : 'none');",
        '  });',
        '}',
      ],
    ),
    // The effect reads its input and calls a method that writes no display.
    declaration(
      'class TinyCount',
      'Component',
      [...drawn('wd-count', '<ng-content></ng-content>'), ...model('counted')],
      [
        'counted = model(false);',
        'constructor() {',
        '  effect(() => {',
        '    const now = this.counted();',
        '    if (now) this.tally();',
        '  });',
        '}',
        'tally() {',
        '  this.total = 1;',
        '}',
      ],
    ),
  ],
  ['TinyCount', 'TinyMask', 'TinyVeil'],
);

test('an effect that calls a method writing the host display shows the component by its input', () => {
  // Failed while only a state the template tests counted: nothing showed the mask.
  assert.equal(componentIn(irOfPackage(HOSTED), 'TinyMask').stand.shows, 'active');
});

test('an effect that writes the host display itself shows the component by its input', () => {
  assert.equal(componentIn(irOfPackage(HOSTED), 'TinyVeil').stand.shows, 'covered');
});

test('an effect whose method writes no display shows nothing', () => {
  assert.equal(componentIn(irOfPackage(HOSTED), 'TinyCount').stand.shows, undefined);
});

/** Components whose display is written by a function of their module, not by a method. */
const BY_FUNCTION = packageOf(
  '@tiny/byfunction',
  [
    "import * as i0 from '@angular/core';",
    'function paint(el, on) {',
    "  el.style.display = on ? 'block' : 'none';",
    '}',
    'function tally(el) {',
    '  el.count = 1;',
    '}',
    // The effect calls a method that calls a function of the module that writes the display.
    declaration(
      'class TinyCurtain',
      'Component',
      [...drawn('wd-curtain', '<ng-content></ng-content>'), ...model('lowered')],
      [
        'lowered = model(false);',
        'constructor() {',
        '  effect(() => {',
        '    const now = this.lowered();',
        '    this.apply(now);',
        '  });',
        '}',
        'apply(now) {',
        '  paint(this.el.nativeElement, now);',
        '}',
      ],
    ),
    // The effect calls the function of the module itself.
    declaration(
      'class TinyShutter',
      'Component',
      [...drawn('wd-shutter', '<ng-content></ng-content>'), ...model('closed')],
      [
        'closed = model(false);',
        'constructor() {',
        '  effect(() => {',
        '    paint(this.el.nativeElement, this.closed());',
        '  });',
        '}',
      ],
    ),
    // The function it calls writes no display.
    declaration(
      'class TinyTotal',
      'Component',
      [...drawn('wd-total', '<ng-content></ng-content>'), ...model('summed')],
      [
        'summed = model(false);',
        'constructor() {',
        '  effect(() => {',
        '    tally(this.el.nativeElement, this.summed());',
        '  });',
        '}',
      ],
    ),
  ],
  ['TinyCurtain', 'TinyShutter', 'TinyTotal'],
);

test('an effect whose method calls a function of its module writing the display shows the component', () => {
  assert.equal(componentIn(irOfPackage(BY_FUNCTION), 'TinyCurtain').stand.shows, 'lowered');
});

test('an effect that calls a function of its module writing the display shows the component', () => {
  assert.equal(componentIn(irOfPackage(BY_FUNCTION), 'TinyShutter').stand.shows, 'closed');
});

test('an effect whose module function writes no display shows nothing', () => {
  assert.equal(componentIn(irOfPackage(BY_FUNCTION), 'TinyTotal').stand.shows, undefined);
});

/** A signal input `name` that the class's users bind as `alias`. */
const aliased = (name: string, alias: string): string =>
  `inputs: { ${name}: { classPropertyName: "${name}", publicName: "${alias}", isSignal: true, isRequired: false, transformFunction: null } }`;

/** Classes whose effect the framework runs after drawing writes their host's display. */
const AFTER_DRAW = packageOf(
  '@tiny/afterdraw',
  [
    "import * as i0 from '@angular/core';",
    'function conceal(el) {',
    "  el.style.display = 'none';",
    '}',
    // A directive hides its host through a function of its module until its aliased input is on.
    declaration(
      'class TinyFade',
      'Directive',
      ['selector: "[wdFade]"', aliased('on', 'wdFade')],
      [
        'on = input(false, { alias: "wdFade" });',
        'constructor() {',
        '  afterRenderEffect(() => {',
        '    if (!this.on()) conceal(this.el.nativeElement);',
        '  });',
        '}',
      ],
    ),
    // A component sets its host's display itself from a boolean input.
    declaration(
      'class TinyLamp',
      'Component',
      [...drawn('wd-lamp', '<ng-content></ng-content>'), aliased('lit', 'lit')],
      [
        'lit = input(false);',
        'constructor() {',
        '  afterRenderEffect(() => {',
        "    this.el.nativeElement.style.display = this.lit() ? 'block' : 'none';",
        '  });',
        '}',
      ],
    ),
  ],
  ['TinyFade', 'TinyLamp'],
);

// Failed while only an effect run at once counted: the effect run after drawing was not read.
test('an effect run after drawing that hides the host of a directive shows it by its aliased input', () => {
  const fade = componentIn(irOfPackage(AFTER_DRAW), 'TinyFade');
  assert.ok(fade.props.some(({ name, source }) => name === 'on' && source === 'wdFade'));
  assert.equal(fade.stand.shows, 'on');
});

// Failed while only an effect run at once counted.
test('an effect run after drawing that sets the host display of a component shows it by its input', () => {
  assert.equal(componentIn(irOfPackage(AFTER_DRAW), 'TinyLamp').stand.shows, 'lit');
});
