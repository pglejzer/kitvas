// What the back end gives a list the view iterates that holds nothing at rest: three items, the
// same in the run and in the copy, each holding the text in each member the loop draws as text, or
// the text itself where it draws none. A list with a first value is left as it is.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { CompiledExample } from '../../../src/compile/domain/back/describe.ts';
import type { IrExpr, IrNode } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  component,
  componentOf,
  element,
  input,
  irOf,
  local,
  noValues,
  prop,
  when,
} from '../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

const field = (object: IrExpr, name: string): IrExpr => ({ kind: 'member', object, name });

/** A loop over the prop `of`, each item named `item`. */
const loop = (item: string, of: string, children: IrNode[]): IrNode => ({
  kind: 'for',
  item,
  of: prop(of),
  named: {},
  children,
  empty: [],
});

/** A stepper that draws a step for each item of its list: its label, unless the item is hidden. */
const STEPPER = component('Stepper', {
  selector: 'wd-stepper',
  host: { tags: ['wd-stepper'], classes: ['wd-stepper'] },
  props: [input('steps', 'unknown')],
  template: [
    element('ol', 'wd-stepper__list', [
      loop('step', 'steps', [
        when({ kind: 'unary', op: '!', arg: field(local('step'), 'hidden') }, [
          element('li', 'wd-stepper__step', [
            { kind: 'value', expr: field(local('step'), 'label') },
          ]),
        ]),
      ]),
    ]),
  ],
});

/** A ribbon that draws a mark for each item of its list, and reads nothing of an item. */
const RIBBON = component('Ribbon', {
  selector: 'wd-ribbon',
  host: { tags: ['wd-ribbon'], classes: ['wd-ribbon'] },
  props: [input('events', 'unknown')],
  template: [loop('event', 'events', [element('span', 'wd-ribbon__mark')])],
});

/** A garland, as the ribbon, whose list starts at null. */
const GARLAND = component('Garland', {
  selector: 'wd-garland',
  host: { tags: ['wd-garland'], classes: ['wd-garland'] },
  props: [input('lamps', 'unknown', 'null')],
  template: [loop('lamp', 'lamps', [element('span', 'wd-garland__lamp')])],
});

/** A gauge whose list starts with a value of its own. */
const GAUGE = component('Gauge', {
  selector: 'wd-gauge',
  host: { tags: ['wd-gauge'], classes: ['wd-gauge'] },
  props: [input('marks', 'unknown', "['low']")],
  template: [loop('mark', 'marks', [element('span', 'wd-gauge__mark')])],
});

/** A grid that draws a cell for each item of each row, the rows a list that holds nothing. */
const GRID = component('Grid', {
  selector: 'wd-grid',
  host: { tags: ['wd-grid'], classes: ['wd-grid'] },
  props: [input('rows', 'unknown')],
  template: [
    loop('row', 'rows', [
      {
        kind: 'for',
        item: 'cell',
        of: local('row'),
        named: {},
        children: [element('span', 'wd-grid__cell')],
        empty: [],
      },
    ]),
  ],
});

const compiled = () => describeIr(irOf([STEPPER, RIBBON, GARLAND, GAUGE, GRID]), noValues);

function atRest(name: string): CompiledExample {
  const found = componentOf(compiled(), name).examples.find((one) => one.title === 'At rest');
  assert.ok(found, `${name} has an example at rest`);
  return found;
}

// Failed while the list held nothing at rest: the run drew an empty list, an original with no box.
test('a list the view iterates that holds nothing at rest is given three items in the run, each with the text its loop draws', () => {
  const stepper = atRest('Stepper');
  assert.equal(
    stepper.mount.markup,
    `<wd-stepper [steps]="[{'label':'Stepper 1'},{'label':'Stepper 2'},{'label':'Stepper 3'}]" data-kv-scope="Stepper"></wd-stepper>`,
  );
  // What the example gives is set: it is not read back.
  assert.ok(stepper.mount.reads.every(({ member }) => member !== 'steps'));
});

// Failed while the copy was given no list: it drew none of the items the run drew.
test('its copy is given the same items, and its original draws a step for each', async () => {
  const stepper = atRest('Stepper');
  assert.equal(
    stepper.code,
    '<Stepper steps={[{"label":"Stepper 1"},{"label":"Stepper 2"},{"label":"Stepper 3"}]} />',
  );
  const steps = [1, 2, 3].map((at) => `<li class="wd-stepper__step">Stepper ${at}</li>`).join('');
  assert.ok(stepper.original?.includes(steps), `original: ${stepper.original}`);
  const expected = `<wd-stepper class="wd-stepper"><ol class="wd-stepper__list">${steps}</ol></wd-stepper>`;
  const copy = await drawCopy(compiled(), 'Stepper', stepper);
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
});

// Failed while the list held nothing at rest: the ribbon drew no mark.
test('an item whose loop draws no text of it is the text itself, in the run and in the copy', () => {
  const ribbon = atRest('Ribbon');
  assert.equal(
    ribbon.mount.markup,
    `<wd-ribbon [events]="['Ribbon 1','Ribbon 2','Ribbon 3']" data-kv-scope="Ribbon"></wd-ribbon>`,
  );
  assert.equal(ribbon.code, '<Ribbon events={["Ribbon 1","Ribbon 2","Ribbon 3"]} />');
  assert.equal(ribbon.original?.match(/wd-ribbon__mark/g)?.length, 3);
});

// Failed while a default of null counted as a first value: the run drew the garland with no lamp.
test('a list that starts at null holds nothing at rest too', () => {
  assert.equal(atRest('Garland').code, '<Garland lamps={["Garland 1","Garland 2","Garland 3"]} />');
});

// Failed while the items were the texts: the loop inside walked the characters of each text.
test('a list whose items a loop inside it iterates is given no items', () => {
  const grid = atRest('Grid');
  assert.equal(grid.mount.markup, '<wd-grid data-kv-scope="Grid"></wd-grid>');
  assert.equal(grid.code, '<Grid />');
});

test('a list with a first value of its own is given no items', () => {
  const gauge = atRest('Gauge');
  assert.equal(gauge.mount.markup, '<wd-gauge data-kv-scope="Gauge"></wd-gauge>');
  assert.equal(gauge.code, '<Gauge />');
});
