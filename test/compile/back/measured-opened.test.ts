// What the package's code adds to a component's elements once it is open: the classes and
// attributes its open example holds beyond the compiler's drawing and beyond what every example
// holds. The copy of a component a trigger opens draws them in its open state; one a service draws
// has its open example alone, whose copy holds them.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Drawn } from '../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../src/compile/domain/back/original.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  componentOf,
  ENTRY,
  element,
  input,
  irOf,
  noValues,
  prop,
  slot,
  when,
} from '../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

/** A toast a service of the package draws: its open state is the one the service draws it in. */
const TOAST = component('Toast', {
  selector: 'wd-toast',
  host: { tags: ['wd-toast'], classes: ['wd-toast'] },
  props: [input('open', 'boolean', 'false')],
  slots: CHILDREN,
  template: [element('div', 'wd-toast__label', [slot()])],
  stand: {
    from: ENTRY,
    opens: ['<wd-toast'],
    gives: {},
    inside: null,
    service: { name: 'Toaster', from: ENTRY, method: 'show', gives: 'content' },
  },
});

const MARK = `${SCOPE_MARK}="Toast"`;
/**
 * What the service drew: its code adds a class to the root, and a class and a role to the label,
 * once the toast is open.
 */
const OPENED = `<wd-toast ${MARK} class="wd-toast wd-toast--open"><div class="wd-toast__label wd-toast__label--shown" role="status">Toast</div></wd-toast>`;

const drew = (name: string, index: number): Drawn | undefined =>
  name === 'Toast' && index === 0 ? { html: `${OPENED}\n`, values: {} } : undefined;

test("a component a service draws has its open example alone, and its copy holds what the package's code adds once open", async () => {
  const compiled = describeIr(irOf([TOAST]), noValues, drew);
  const { examples } = componentOf(compiled, 'Toast');
  // The service draws it only opened: no example stands alone.
  assert.deepEqual(
    examples.map((one) => one.title),
    ['open'],
  );
  const [open] = examples;
  assert.ok(open !== undefined, 'Toast has its open example');
  const copy = await drawCopy(compiled, 'Toast', open);
  assert.ok(sameMarkup(copy, OPENED), `copy:    ${copy}\npackage: ${OPENED}`);
});

/** A drawer a trigger opens: the package draws its panel where the trigger puts it. */
const DRAWER = component('Drawer', {
  selector: 'wd-drawer',
  host: { tags: ['wd-drawer'], classes: ['wd-drawer'] },
  props: [input('open', 'boolean', 'false')],
  slots: CHILDREN,
  template: [when(prop('open'), [element('div', 'wd-drawer__panel', [slot()])])],
  styles: ['wd-drawer { display: none; }'],
  stand: {
    from: ENTRY,
    opens: ['<wd-drawer'],
    gives: {},
    inside: null,
    trigger: { name: 'DrawerTrigger', input: 'drawer' },
  },
});

/** What the press drew: the panel, with a class and a role the package's code adds once open. */
const DRAWER_OPENED = [
  `<div ${SCOPE_MARK}="Drawer" class="wd-drawer__panel wd-drawer__panel--shown" role="dialog">`,
  'Drawer</div>',
].join('');

test("opened by its trigger, the copy's parts hold what the package's code adds to them once open", async () => {
  // The run drew only the open example: the press is what draws the panel.
  const pressed = (name: string, index: number): Drawn | undefined =>
    name === 'Drawer' && index === 1 ? { html: `${DRAWER_OPENED}\n`, values: {} } : undefined;
  const compiled = describeIr(irOf([DRAWER]), noValues, pressed);
  const open = componentOf(compiled, 'Drawer').examples.find((one) => one.title === 'open');
  assert.ok(open, 'Drawer has an open example');
  const copy = await drawCopy(compiled, 'Drawer', open);
  assert.ok(sameMarkup(copy, DRAWER_OPENED), `copy:    ${copy}\npackage: ${DRAWER_OPENED}`);
});
