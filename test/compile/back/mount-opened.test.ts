// What a run of the package's own code is handed for a component that draws only when opened: its
// open example stands with the directive that opens it, marked for the run to press and given the
// component by a reference, and the open state is no input of the package. A component that nothing
// opens draws its parts where it stands, and its description says so.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample, CompiledMount } from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  BUTTON,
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

/** The directive a person opens a component with, by name, and the input it takes it by. */
type Trigger = { name: string; input: string } | null;

/** The component with how a person opens it, as the front end reads a package's declared types. */
function opening(made: IrComponent, trigger: Trigger): IrComponent {
  const stand = { ...made.stand, trigger };
  return { ...made, stand };
}

/** A directive on `tag` (null: a div) whose one input, `given`, is bound by the attribute `attr`. */
function directive(name: string, attr: string, tag: string | null, given: string): IrComponent {
  return component(name, {
    selector: `${tag ?? ''}[${attr}]`,
    origin: { file: 'dist/widgets.mjs', kind: 'directive' },
    host: { tags: tag === null ? [] : [tag] },
    props: [input(given, 'unknown')],
    stand: {
      from: ENTRY,
      opens: [`<${tag ?? 'div'} ${attr}`],
      gives: { [given]: [` [${attr}]="`, '"'] },
      inside: null,
    },
  });
}

/** A component of its own tag whose template draws `panel`, holding its content, only when open. */
function drawsWhenOpen(name: string, tag: string, panel: string, trigger: Trigger): IrComponent {
  const made = component(name, {
    selector: tag,
    host: { tags: [tag], classes: [tag] },
    props: [input('open', 'boolean', 'false')],
    slots: CHILDREN,
    template: [when(prop('open'), [element('div', panel, [slot()])])],
    styles: [`.${panel} { padding: 8px; }`],
    // The open state is no input of the package: nothing gives it.
    stand: { from: ENTRY, opens: [`<${tag}`], gives: {}, inside: null },
  });
  return opening(made, trigger);
}

const SHEET_TRIGGER = directive('SheetTrigger', 'wdSheetFor', null, 'sheet');
const SHEET = drawsWhenOpen('Sheet', 'wd-sheet', 'wd-sheet__panel', {
  name: 'SheetTrigger',
  input: 'sheet',
});
/** Opened through a field: the trigger is a void element. */
const CLOCK_FIELD = directive('ClockField', 'wdClockFor', 'input', 'clock');
const CLOCK = drawsWhenOpen('Clock', 'wd-clock', 'wd-clock__face', {
  name: 'ClockField',
  input: 'clock',
});

/** A component that draws only when opened and that nothing opens: its parts stand in place. */
const TIP = opening(
  component('Tip', {
    selector: 'wd-tip',
    host: { tags: ['wd-tip'], classes: ['wd-tip'] },
    slots: CHILDREN,
    template: [element('div', 'wd-tip__bubble', [slot()])],
    stand: { from: ENTRY, opens: ['<wd-tip'], gives: {}, inside: null },
  }),
  null,
);

const PACKAGE = [SHEET, SHEET_TRIGGER, CLOCK, CLOCK_FIELD, TIP, BUTTON];

/** The examples of `name` the back end writes from the package. */
const examplesIn = (name: string): CompiledExample[] =>
  componentOf(describeIr(irOf(PACKAGE), noValues), name).examples;

/** The mount of the example of `name` titled `title`. */
const mountIn = (name: string, title: string): CompiledMount | undefined =>
  examplesIn(name).find((example) => example.title === title)?.mount;

test('the open example stands with its trigger, which the run presses and which is given the component', () => {
  assert.deepEqual(
    examplesIn('Sheet').map((example) => example.title),
    ['At rest', 'open'],
  );
  assert.deepEqual(mountIn('Sheet', 'open'), {
    markup:
      '<div [wdSheetFor]="kvOpened" data-kv-press></div><wd-sheet #kvOpened data-kv-scope="Sheet">Sheet</wd-sheet>',
    // The component first, then its trigger.
    imports: [
      { name: 'Sheet', from: ENTRY },
      { name: 'SheetTrigger', from: ENTRY },
    ],
    frame: ['', ''],
    reads: [],
  });
  // A field opens it: the trigger is a void element.
  assert.equal(
    mountIn('Clock', 'open')?.markup,
    '<input [wdClockFor]="kvOpened" data-kv-press><wd-clock #kvOpened data-kv-scope="Clock">Clock</wd-clock>',
  );
});

test('the open state is no input of the package: the example at rest stands alone and asks nothing of it', () => {
  assert.deepEqual(mountIn('Sheet', 'At rest'), {
    markup: '<wd-sheet data-kv-scope="Sheet">Sheet</wd-sheet>',
    imports: [{ name: 'Sheet', from: ENTRY }],
    frame: ['', ''],
    reads: [],
  });
});

test('a component that draws only when opened and that nothing opens is described as drawn in place', () => {
  const described = describeIr(irOf(PACKAGE), noValues);
  assert.equal(Reflect.get(componentOf(described, 'Tip'), 'inPlace'), true);
  // Its example stands alone, with nothing to press.
  assert.doesNotMatch(
    componentOf(described, 'Tip')
      .examples.map((example) => example.mount.markup)
      .join(''),
    /data-kv-press/,
  );
  // One a trigger opens, and one that draws where it stands, have no such entry.
  for (const name of ['Sheet', 'Button']) {
    assert.equal(Object.hasOwn(componentOf(described, name), 'inPlace'), false, name);
  }
});
