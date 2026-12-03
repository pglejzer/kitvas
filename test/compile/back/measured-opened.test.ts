// What the package's code adds to a component's elements once it is open: the classes and
// attributes its open example holds beyond the compiler's drawing and beyond what every example
// holds. The copy draws them in its open state only, whether a service draws the component or its
// trigger opens it.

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
/** What the package drew at rest: what the compiler draws. */
const AT_REST = `<wd-toast ${MARK} class="wd-toast"><div class="wd-toast__label">Toast</div></wd-toast>`;
/**
 * What the service drew: its code adds a class to the root, and a class and a role to the label,
 * once the toast is open.
 */
const OPENED = `<wd-toast ${MARK} class="wd-toast wd-toast--open"><div class="wd-toast__label wd-toast__label--shown" role="status">Toast</div></wd-toast>`;

const DRAWN: Drawn[] = [
  { html: `${AT_REST}\n`, values: {} },
  { html: `${OPENED}\n`, values: {} },
];
const drew = (name: string, index: number): Drawn | undefined =>
  name === 'Toast' ? DRAWN[index] : undefined;

test("the classes and attributes the package's code adds once open are drawn in the open state only", async () => {
  const compiled = describeIr(irOf([TOAST]), noValues, drew);
  const { examples } = componentOf(compiled, 'Toast');
  assert.deepEqual(
    examples.map((one) => one.title),
    ['At rest', 'open'],
  );
  // At rest the copy holds neither; open, it holds both, as the package drew them.
  for (const [index, example] of examples.entries()) {
    const copy = await drawCopy(compiled, 'Toast', example);
    const html = DRAWN[index]?.html ?? '';
    assert.ok(sameMarkup(copy, html), `${example.title}\ncopy:    ${copy}\npackage: ${html}`);
  }
});

test('the open state takes its facts when the package drew only the open example', async () => {
  // The package refused the toast at rest: nothing is known of the rest state.
  const openOnly = (name: string, index: number): Drawn | undefined =>
    index === 0 ? undefined : drew(name, index);
  const compiled = describeIr(irOf([TOAST]), noValues, openOnly);
  const [rest, open] = componentOf(compiled, 'Toast').examples;
  assert.ok(rest !== undefined && open !== undefined, 'Toast has both examples');
  // At rest the copy holds neither, as the compiler draws it.
  const still = await drawCopy(compiled, 'Toast', rest);
  assert.ok(sameMarkup(still, AT_REST), `copy:     ${still}\ncompiler: ${AT_REST}`);
  // Open, it holds both, as the package drew them.
  const shown = await drawCopy(compiled, 'Toast', open);
  assert.ok(sameMarkup(shown, OPENED), `copy:    ${shown}\npackage: ${OPENED}`);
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
