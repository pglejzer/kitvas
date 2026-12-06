// The Angular front end's reading of a component a person's event opens: its template draws nothing
// until a state of its class is true, and a method of its class, given the event, reads where or on
// what it happened and sets that state true. It gains the open state, shown in each example, and
// the run calls that method. A method that takes no event, or a template that draws by more than
// that state, opens nothing so. The package is invented.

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
