// Where the run stands an example its parent draws only once opened. A part that stands in a
// component a trigger opens stands in it opened: the component marked as its own open example marks
// it, after its trigger, which the run presses or which is given it while the run calls its method.
// A directive on a lazy template stands in its parent given true in the input that shows it, or
// marked with the method that opens it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type CompiledMount, mountOf } from '../../../../src/compile/domain/back/mount.ts';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { CHILDREN, component, ENTRY, element, input, prop, slot, when } from '../../fixtures/ir.ts';

/** A stand of its own tag, with no input and no part to stand in, and `more`. */
const alone = (tag: string, more: Partial<IrComponent['stand']> = {}): IrComponent['stand'] => ({
  from: ENTRY,
  opens: [`<${tag}`],
  gives: {},
  inside: null,
  ...more,
});

/** A directive on `tag` (a `div` when none) whose one input, `given`, is bound by `attr`. */
function trigger(name: string, attr: string, tags: string[], given: string): IrComponent {
  const tag = tags[0] ?? 'div';
  return component(name, {
    selector: `[${attr}]`,
    origin: { file: 'dist/widgets.mjs', kind: 'directive' },
    host: { tags },
    props: [input(given, 'unknown')],
    stand: alone(tag, { opens: [`<${tag} ${attr}`], gives: { [given]: [` [${attr}]="`, '"'] } }),
  });
}

/** A component of its own tag that takes content, its stand as its tag opens it with `more`. */
const holding = (
  name: string,
  tag: string,
  more: Partial<IrComponent['stand']> = {},
): IrComponent =>
  component(name, {
    selector: tag,
    host: { tags: [tag], classes: [tag] },
    slots: CHILDREN,
    template: [element('div', `${tag}__body`, [slot()])],
    stand: alone(tag, more),
  });

/** A directive opened by its attribute alone, with `more` of its stand. */
const onAttribute = (
  name: string,
  attr: string,
  more: Partial<IrComponent['stand']>,
): IrComponent =>
  component(name, {
    selector: `[${attr}]`,
    origin: { file: 'dist/widgets.mjs', kind: 'directive' },
    host: { tags: [] },
    stand: alone('div', { opens: [`<div ${attr}`], ...more }),
  });

/** A picker that takes no content: the run calls `open` once its field stands. */
const PICKER = component('Picker', {
  selector: 'wd-picker',
  host: { tags: ['wd-picker'], classes: ['wd-picker'] },
  props: [input('open', 'boolean', 'false')],
  template: [when(prop('open'), [element('div', 'wd-picker__panel')])],
  stand: alone('wd-picker', { trigger: { name: 'PickerField', input: 'picker' }, call: 'open' }),
});
const PICKER_FIELD = trigger('PickerField', 'wdPickerFor', ['input'], 'picker');
/** Actions the picker draws once opened, and a button that stands in them. */
const ACTIONS = holding('PickerActions', 'wd-picker-actions', { inside: 'Picker' });
const APPLY = onAttribute('PickerApply', 'wdPickerApply', { inside: 'PickerActions' });

/** A menu a press of its trigger opens, and its lazy content. */
const MENU = holding('Menu', 'wd-menu', { trigger: { name: 'MenuTrigger', input: 'menu' } });
const MENU_TRIGGER = trigger('MenuTrigger', 'wdMenuFor', [], 'menu');
const MENU_CONTENT = onAttribute('MenuContent', 'wdMenuContent', {
  inside: 'Menu',
  template: true,
});

/** A panel that draws its lazy content once expanded, and that content. */
const PANEL = component('Panel', {
  selector: 'wd-panel',
  host: { tags: ['wd-panel'], classes: ['wd-panel'] },
  props: [input('expanded', 'boolean', 'false')],
  slots: CHILDREN,
  template: [element('div', 'wd-panel__body', [slot()])],
  stand: alone('wd-panel', { gives: { expanded: [' [expanded]="', '"'] } }),
});
const PANEL_CONTENT = onAttribute('PanelContent', 'wdPanelContent', {
  inside: 'Panel',
  template: true,
  shownWhen: 'expanded',
});

const ALL = new Map(
  [
    PICKER,
    PICKER_FIELD,
    ACTIONS,
    APPLY,
    MENU,
    MENU_TRIGGER,
    MENU_CONTENT,
    PANEL,
    PANEL_CONTENT,
  ].map((one): [string, IrComponent] => [one.name, one]),
);

/** The mount of `one` at rest, holding `text`. */
const atRest = (one: IrComponent, text: string): CompiledMount =>
  mountOf(one, { tag: null, values: {}, text }, ALL);

const from = (...names: string[]): { name: string; from: string }[] =>
  names.map((name) => ({ name, from: ENTRY }));

test('a part that stands in a component its own method opens stands in it opened, after the trigger that registers it', () => {
  const actions = atRest(ACTIONS, 'Picker actions');
  assert.equal(
    actions.markup,
    '<input [wdPickerFor]="kvOpened"><wd-picker #kvOpened data-kv-open="open"><wd-picker-actions data-kv-scope="PickerActions">Picker actions</wd-picker-actions></wd-picker>',
  );
  // The part first, then the component it stands in, then what opens that one.
  assert.deepEqual(actions.imports, from('PickerActions', 'Picker', 'PickerField'));
});

test('one that stands in a part of the opened component stands there, the component opened around both', () => {
  const apply = atRest(APPLY, 'Picker apply');
  assert.equal(
    apply.markup,
    '<input [wdPickerFor]="kvOpened"><wd-picker #kvOpened data-kv-open="open"><wd-picker-actions><div wdPickerApply data-kv-scope="PickerApply">Picker apply</div></wd-picker-actions></wd-picker>',
  );
  assert.deepEqual(apply.imports, from('PickerApply', 'PickerActions', 'Picker', 'PickerField'));
});

test('a lazy template stands in the component a press of its trigger opens, the trigger marked for the press', () => {
  const content = atRest(MENU_CONTENT, 'Menu content');
  assert.equal(
    content.markup,
    '<div [wdMenuFor]="kvOpened" data-kv-press></div><wd-menu #kvOpened><ng-template wdMenuContent><div data-kv-scope="MenuContent">Menu content</div></ng-template></wd-menu>',
  );
  assert.deepEqual(content.imports, from('MenuContent', 'Menu', 'MenuTrigger'));
});

test('a lazy template stands in its parent given true in the input that shows it', () => {
  const content = atRest(PANEL_CONTENT, 'Panel content');
  assert.equal(
    content.markup,
    '<wd-panel [expanded]="true"><ng-template wdPanelContent><div data-kv-scope="PanelContent">Panel content</div></ng-template></wd-panel>',
  );
  assert.deepEqual(content.imports, from('PanelContent', 'Panel'));
});

test('a lazy template stands in its parent marked with the method that opens it', () => {
  const crate = holding('Crate', 'wd-crate');
  const content = onAttribute('CrateContent', 'wdCrateContent', {
    inside: 'Crate',
    template: true,
    openedBy: 'open',
  });
  const all = new Map([crate, content].map((one): [string, IrComponent] => [one.name, one]));
  // Failed while nothing opened the parent: the package drew no element of the part.
  assert.equal(
    mountOf(content, { tag: null, values: {}, text: 'Held' }, all).markup,
    '<wd-crate data-kv-open="open"><ng-template wdCrateContent><div data-kv-scope="CrateContent">Held</div></ng-template></wd-crate>',
  );
});

test('a component a trigger opens stands at rest as before when its own example sets nothing', () => {
  // Only what stands in it opens it: its own example at rest has no trigger.
  assert.equal(atRest(MENU, 'Menu').markup, '<wd-menu data-kv-scope="Menu">Menu</wd-menu>');
});
