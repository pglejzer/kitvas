// The Angular front end's reading of a component a person's event opens: its template draws nothing
// until a state of its class is true, and a method of its class, given the event, reads where or on
// what it happened and sets that state true, or, given a number, sets it once that number passes an
// input. It gains the open state, shown in each example, and the run calls that method. A method
// that takes no event, one that compares its number with no input, or a template that draws by more
// than that state, opens nothing so. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OPEN_PROP } from '../../../../../src/compile/domain/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';

const EVENTS = packageOf(
  '@tiny/events',
  [
    "import * as i0 from '@angular/core';",
    // Placed by the element the event happened on, the toggle opening through the method that does.
    declaration(
      'class TinyBubble',
      'Component',
      drawn('wd-bubble', '@if (shown()) {<div class="wd-bubble"><ng-content></ng-content></div>}'),
      [
        'shown = signal(false);',
        'target = null;',
        'toggle(event) {',
        '  this.show(event);',
        '}',
        'show(event, target) {',
        '  this.target = target || event.currentTarget || event.target;',
        '  this.shown.set(true);',
        '}',
      ],
    ),
    // Placed where the pointer is, in a field.
    declaration(
      'class TinyCorner',
      'Component',
      drawn('wd-corner', '@if (visible()) {<ul class="wd-corner"></ul>}'),
      [
        'visible = signal(false);',
        'left = 0;',
        'show(event) {',
        '  this.left = event.pageX;',
        '  this.visible.set(true);',
        '}',
      ],
    ),
    // Its method takes no event.
    declaration(
      'class TinyShade',
      'Component',
      drawn('wd-shade', '@if (shown()) {<div class="wd-shade"></div>}'),
      ['shown = signal(false);', 'reveal() { this.shown.set(true); }'],
    ),
    // Its template draws once an input is set too: it draws without the method.
    declaration(
      'class TinyMenu',
      'Component',
      [
        ...drawn('wd-menu', '@if (shown() || !popup) {<ul class="wd-menu"></ul>}'),
        'inputs: { popup: "popup" }',
      ],
      [
        'shown = signal(false);',
        'popup = false;',
        'show(event) {',
        '  this.target = event.currentTarget;',
        '  this.shown.set(true);',
        '}',
      ],
    ),
  ],
  ['TinyBubble', 'TinyCorner', 'TinyMenu', 'TinyShade'],
);

test('a component a method opens with an event gains the open state, shown in each example, and that method', () => {
  // Failed while only a method named like the open state that takes no argument opened one: the
  // bubble had no open state and its examples drew nothing.
  const ir = irOfPackage(EVENTS);
  for (const name of ['TinyBubble', 'TinyCorner']) {
    const one = componentIn(ir, name);
    assert.equal(one.props[0]?.name, OPEN_PROP, name);
    assert.equal(one.stand.call, 'show', name);
    assert.equal(one.stand.shows, OPEN_PROP, name);
    assert.equal(one.stand.trigger, undefined, name);
  }
});

const NUMBERS = packageOf(
  '@tiny/numbers',
  [
    "import * as i0 from '@angular/core';",
    // Drawn once a number its method is given passes a signal input.
    declaration(
      'class TinyRise',
      'Component',
      [
        ...drawn('wd-rise', '@if (render()) {<button class="wd-rise"></button>}'),
        'inputs: { threshold: { classPropertyName: "threshold", publicName: "threshold", isSignal: true, isRequired: false, transformFunction: null } }',
      ],
      [
        'threshold = input(400);',
        'render = signal(false);',
        'shown = signal(false);',
        'check(depth) {',
        '  if (depth > this.threshold()) {',
        '    this.shown.set(true);',
        '    if (!this.render()) this.render.set(true);',
        '  } else this.shown.set(false);',
        '}',
      ],
    ),
    // Drawn once a number its method is given reaches a plain input.
    declaration(
      'class TinyDock',
      'Component',
      [
        ...drawn('wd-dock', '@if (docked()) {<nav class="wd-dock"></nav>}'),
        'inputs: { offset: "offset" }',
      ],
      [
        'offset = 0;',
        'docked = signal(false);',
        'place(top) {',
        '  if (top >= this.offset) this.docked.set(true);',
        '}',
      ],
    ),
    // Its method compares the number with a field that is no input.
    declaration(
      'class TinyGauge',
      'Component',
      drawn('wd-gauge', '@if (over()) {<i class="wd-gauge"></i>}'),
      [
        'limit = 10;',
        'over = signal(false);',
        'pass(count) {',
        '  if (count > this.limit) this.over.set(true);',
        '}',
      ],
    ),
  ],
  ['TinyDock', 'TinyGauge', 'TinyRise'],
);

test('a component a method opens given a number above an input gains the open state and that method', () => {
  // Failed while only a method that reads an event opened one: the rise had no open state and its
  // examples drew nothing.
  const ir = irOfPackage(NUMBERS);
  for (const [name, method] of [
    ['TinyRise', 'check'],
    ['TinyDock', 'place'],
  ] as const) {
    const one = componentIn(ir, name);
    assert.equal(one.props[0]?.name, OPEN_PROP, name);
    assert.equal(one.stand.call, method, name);
    assert.equal(one.stand.shows, OPEN_PROP, name);
  }
});

/** A component that draws once what `read` answers passes `compared`, with one input, `least`. */
const passing = (name: string, turn: string, compared: string): string =>
  declaration(
    `class ${name}`,
    'Component',
    [
      ...drawn(`wd-${name.toLowerCase()}`, '@if (shown()) {<a class="wd-up"></a>}'),
      'inputs: { least: { classPropertyName: "least", publicName: "least", isSignal: true, isRequired: false, transformFunction: null } }',
    ],
    [
      'least = input(400);',
      'height = settled("least", this.least, 400);',
      'most = 10;',
      'shown = signal(false);',
      'read() { return window.scrollY; }',
      'look() {',
      `  if (this.shown() === this.read() > this.${compared}) return;`,
      `  ${turn}`,
      '}',
    ],
  );

test('a component its own code draws once the page scrolled past an input is given one below its top', () => {
  const ir = irOfPackage(
    packageOf(
      '@tiny/scrolled',
      [
        "import * as i0 from '@angular/core';",
        passing('TinyUp', 'this.shown.update((on) => !on);', 'height()'),
        passing('TinyNear', 'this.shown.set(true);', 'least()'),
        passing('TinyMost', 'this.shown.set(true);', 'most'),
        passing('TinyDown', 'this.shown.set(false);', 'least()'),
      ],
      ['TinyDown', 'TinyMost', 'TinyNear', 'TinyUp'],
    ),
  );
  // Failed while only a method given the depth was read: these read it themselves, at a page's top.
  assert.deepEqual(componentIn(ir, 'TinyUp').stand.starts, { least: '-1' });
  assert.deepEqual(componentIn(ir, 'TinyNear').stand.starts, { least: '-1' });
  // One compared with no input, and one the method only hides, start with nothing.
  assert.equal(componentIn(ir, 'TinyMost').stand.starts, undefined);
  assert.equal(componentIn(ir, 'TinyDown').stand.starts, undefined);
});

test('a method that compares its number with no input opens nothing so', () => {
  const gauge = componentIn(irOfPackage(NUMBERS), 'TinyGauge');
  assert.equal(gauge.stand.call, undefined);
  assert.equal(
    gauge.props.some((prop) => prop.name === OPEN_PROP),
    false,
  );
});

test('a method that takes no event, or a template that draws without the state, opens nothing so', () => {
  const ir = irOfPackage(EVENTS);
  for (const name of ['TinyShade', 'TinyMenu']) {
    const one = componentIn(ir, name);
    assert.equal(one.stand.call, undefined, name);
    assert.equal(
      one.props.some((prop) => prop.name === OPEN_PROP),
      false,
      name,
    );
  }
});
