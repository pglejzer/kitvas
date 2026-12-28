// The copy of a component that draws only when opened, beside its original. The package draws its
// parts where its trigger puts them, outside its own element, which its sheet hides: opened, both
// draw the parts in place of that element, the first with the mark, so both have a box. In every
// other state both draw the element. Opened, the copy's first part takes what a draft gives the
// element, so the editor still finds it by what it set there. The open example is the package's
// own word on the open state: what its instance held after the press answers in the copy's open
// state ahead of the behaviour, so a kept answer of a state at rest cannot draw it otherwise. A
// component whose element the package never draws is its parts in every state, on both sides.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled, CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../../src/compile/domain/back/measured.ts';
import { MEASURED_NOTE, selfOf } from '../../../../src/compile/domain/back/view-fields.ts';
import type { IrComponent, IrExpr } from '../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  classOn,
  component,
  componentOf,
  ENTRY,
  element,
  input,
  irOf,
  literal,
  member,
  noValues,
  open as openRead,
  prop,
  slot,
  when,
} from '../../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** A sheet whose own styles hide its element; a trigger opens its panel somewhere else. */
const SHEET = component('Sheet', {
  selector: 'wd-sheet',
  host: { tags: ['wd-sheet'], classes: ['wd-sheet'] },
  props: [input('open', 'boolean', 'false')],
  slots: CHILDREN,
  template: [when(prop('open'), [element('div', 'wd-sheet__panel', [slot()])])],
  styles: ['wd-sheet { display: none; }', '.wd-sheet__panel { padding: 8px; }'],
  stand: {
    from: ENTRY,
    opens: ['<wd-sheet'],
    gives: {},
    inside: null,
    trigger: { name: 'SheetTrigger', input: 'sheet' },
  },
});

const compiled = describeIr(irOf([SHEET]), noValues);

function titled(title: string): CompiledExample {
  const found = componentOf(compiled, 'Sheet').examples.find((one) => one.title === title);
  assert.ok(found, `an example "${title}"`);
  return found;
}

test('opened, the original is the panel in place of the hidden element, the first part carrying the mark', () => {
  const open = titled('open');
  // Compared: what it draws has a box.
  assert.equal(open.notCompared, null);
  assert.equal(open.original, '<div data-kv-scope="Sheet" class="wd-sheet__panel">Sheet</div>');
});

test('opened, the copy draws what the original draws, its panel in place of its element', async () => {
  const open = titled('open');
  const original = open.original ?? '';
  const copy = await drawCopy(compiled, 'Sheet', open);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
  // The element its sheet hides is not drawn, so the panel has a box.
  assert.doesNotMatch(copy, /<wd-sheet/);
});

test('opened, the panel takes what a draft gives the element: its class names and its other props', async () => {
  const open = titled('open');
  const given = { ...open, code: '<Sheet open className="wide" data-test="menu">Sheet</Sheet>' };
  const copy = await drawCopy(compiled, 'Sheet', given);
  const panel = '<div class="wd-sheet__panel wide" data-test="menu">Sheet</div>';
  assert.ok(sameMarkup(copy, panel), `copy:  ${copy}\npanel: ${panel}`);
});

test('opened, the view returns the parts themselves, and shut, its element holds none of them', () => {
  const view = compiled.files.find((file) => file.path === 'components/Sheet.tsx')?.text ?? '';
  const branch = '  if (open) return ';
  const at = view.indexOf(branch);
  assert.ok(at >= 0, view);
  assert.ok(view.startsWith('el("div", ', at + branch.length), view);
  // Nothing in the view asks the open state again.
  assert.doesNotMatch(view, /open \?/);
});

test('at rest, the copy draws the element, which its sheet hides', async () => {
  const atRest = { ...titled('open'), code: '<Sheet>Sheet</Sheet>' };
  const copy = await drawCopy(compiled, 'Sheet', atRest);
  assert.equal(copy, '<wd-sheet class="wd-sheet"></wd-sheet>');
});

const is = (left: IrExpr, right: IrExpr): IrExpr => ({ kind: 'binary', op: '===', left, right });

/**
 * A popup whose panel binds three classes: one to a state its open path changes (`void` at rest,
 * `enter` once opened), one to a state the open path leaves as it is, and one to a member left
 * open.
 */
const POPUP = component('Popup', {
  selector: 'wd-popup',
  host: { tags: ['wd-popup'], classes: ['wd-popup'] },
  props: [input('open', 'boolean', 'false')],
  slots: CHILDREN,
  template: [
    when(prop('open'), [
      element('div', 'wd-popup__panel', [slot()], {
        bound: [
          classOn('wd-popup__panel--leaving', is(openRead('_state', 'void'), literal('void'))),
          classOn('wd-popup__panel--busy', openRead('_busy', false)),
          classOn('wd-popup__panel--above', is(openRead('_place'), literal('above'))),
        ],
      }),
    ]),
  ],
  open: [
    member('_state', 'class', false, {
      sets: 'wd-popup__panel--leaving',
      source: "_state = 'void'",
    }),
    member('_busy', 'class', false, { sets: 'wd-popup__panel--busy', source: '_busy = false' }),
    member('_place', 'class', true, { sets: 'wd-popup__panel--above', source: '_place = side()' }),
  ],
  styles: [
    'wd-popup { display: none; }',
    '.wd-popup__panel--leaving { opacity: 0; pointer-events: none; }',
    '.wd-popup__panel--busy { cursor: wait; }',
    '.wd-popup__panel--above { margin-bottom: 4px; }',
  ],
  stand: {
    from: ENTRY,
    opens: ['<wd-popup'],
    gives: {},
    inside: null,
    trigger: { name: 'PopupTrigger', input: 'popup' },
  },
});

/** What the package drew once its trigger opened the popup, and what its instance held then. */
const POPUP_OPENED: Drawn = {
  html: '<div data-kv-scope="Popup" class="wd-popup__panel wd-popup__panel--above">Popup</div>',
  values: { _place: 'above', _state: 'enter', _busy: false },
};

/** What a run of the package drew of the popup's one example, the open one. */
const drawnOfPopup = (name: string, index: number): Drawn | undefined =>
  name === 'Popup' && index === 0 ? POPUP_OPENED : undefined;

const popupCompiled = describeIr(irOf([POPUP]), noValues, drawnOfPopup);

/** A behaviour an agent filled and the kit keeps: each member answered as it stands at rest. */
const KEPT = [
  "import type { PopupProps } from '../Popup';",
  '',
  'export function usePopup(props: PopupProps) {',
  '  void props;',
  '  return {',
  "    /** At rest; the source sets it to 'enter' only when the popup opens. */",
  "    _state: 'void' as unknown,",
  '    _busy: false as unknown,',
  "    _place: 'below' as unknown,",
  '  };',
  '}',
  '',
].join('\n');

/** The popup's kit with the kept behaviour in place of its skeleton. */
const kept: Compiled = {
  ...popupCompiled,
  files: popupCompiled.files.map((file) =>
    file.path === 'components/Popup.behaviour.ts' ? { ...file, text: KEPT } : file,
  ),
};

function popupTitled(title: string): CompiledExample {
  const found = componentOf(popupCompiled, 'Popup').examples.find((one) => one.title === title);
  assert.ok(found, `an example "${title}"`);
  return found;
}

test('opened, the mount asks each member the look reads, then each state', () => {
  const read = (name: string) => ({ member: name, fields: [], args: null, as: name });
  assert.deepEqual(popupTitled('open').mount.reads, [
    read('_place'),
    read('_state'),
    read('_busy'),
  ]);
});

test('opened, the copy draws what the package drew, though the kept behaviour answers each state at rest', async () => {
  const copy = await drawCopy(kept, 'Popup', popupTitled('open'));
  const original = POPUP_OPENED.html;
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
});

test('opened, the view answers ahead of the behaviour, marked as measured, what changed on the press or is open', () => {
  const view = popupCompiled.files.find((file) => file.path === 'components/Popup.tsx')?.text;
  const answers = (view ?? '').split('\n').find((line) => line.includes('(open ? {'));
  assert.ok(answers, view ?? 'no view');
  assert.ok(answers.includes(`${MEASURED_NOTE} _state: "enter"`), answers);
  assert.ok(answers.includes(`${MEASURED_NOTE} _place: "above"`), answers);
  // A state the press left at its value at rest stays the behaviour's.
  assert.doesNotMatch(answers, /_busy/);
});

test('opened, what was measured is handed to the reader of a carried class beside its answers', () => {
  const lines = selfOf('Popup', 'open', { _shown: [] }, [], new Map(), {
    skeleton: false,
    carried: ['_shown: undefined as unknown'],
  });
  assert.deepEqual(lines, [
    '  const self = {',
    `    ...carry($made, { _shown: undefined as unknown }, open ? { ${MEASURED_NOTE} _shown: [] } : {}),`,
    '  };',
  ]);
});

test('at rest, the copy with the kept behaviour draws the element as before', async () => {
  const atRest = { ...popupTitled('open'), code: '<Popup>Popup</Popup>' };
  const copy = await drawCopy(kept, 'Popup', atRest);
  assert.equal(copy, '<wd-popup class="wd-popup"></wd-popup>');
});

/** A picker that draws nothing of what its element holds, and the field its method opens it by. */
const PICKER = component('Picker', {
  selector: 'wd-picker',
  host: { tags: ['wd-picker'], classes: ['wd-picker'] },
  props: [input('open', 'boolean', 'false')],
  template: [when(prop('open'), [element('div', 'wd-picker__panel')])],
  stand: {
    from: ENTRY,
    opens: ['<wd-picker'],
    gives: {},
    inside: null,
    trigger: { name: 'PickerField', input: 'picker' },
    call: 'open',
  },
});
const PICKER_FIELD = component('PickerField', {
  selector: '[wdPickerFor]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: [] },
  props: [input('picker', 'unknown')],
  stand: {
    from: ENTRY,
    opens: ['<div wdPickerFor'],
    gives: { picker: [' [wdPickerFor]="', '"'] },
    inside: null,
  },
});

/** A component whose template is a row its parent's code draws, with `more` of its stand. */
const row = (name: string, tag: string, more: Partial<IrComponent['stand']>): IrComponent =>
  component(name, {
    selector: tag,
    host: { tags: [tag] },
    slots: CHILDREN,
    template: [element('div', `${tag}__row`, [slot()])],
    styles: [`.${tag}__row { display: flex; }`],
    stand: { from: ENTRY, opens: [`<${tag}`], gives: {}, inside: null, trigger: null, ...more },
  });

/** Actions the picker draws in its panel: the package never draws their own element. */
const ACTIONS = row('PickerActions', 'wd-picker-actions', { inside: 'Picker', alone: true });
/** A foot whose own element the package draws where it stands. */
const FOOT = row('PanelFoot', 'wd-panel-foot', {});

const rows = describeIr(irOf([PICKER, PICKER_FIELD, ACTIONS, FOOT]), noValues);

/** The one example of `name`, at rest. */
function rowOf(name: string): CompiledExample {
  const [found] = componentOf(rows, name).examples;
  assert.ok(found, `an example of ${name}`);
  return found;
}

test('one whose element the package never draws: its original is its parts, the first carrying the mark, and the run opens the part it stands in', () => {
  const actions = rowOf('PickerActions');
  assert.equal(actions.code, '<PickerActions>Picker actions</PickerActions>');
  assert.equal(actions.notCompared, null);
  assert.equal(
    actions.original,
    '<div data-kv-scope="PickerActions" class="wd-picker-actions__row">Picker actions</div>',
  );
  // The package draws those parts only once the picker is open: the run finds them there.
  assert.equal(
    actions.mount.markup,
    '<div [wdPickerFor]="kvOpened"></div><wd-picker #kvOpened data-kv-open="open"><wd-picker-actions data-kv-scope="PickerActions">Picker actions</wd-picker-actions></wd-picker>',
  );
});

test('one whose element the package never draws: the copy draws its parts alone, the first taking what a draft gives it', async () => {
  const actions = rowOf('PickerActions');
  const original = actions.original ?? '';
  const copy = await drawCopy(rows, 'PickerActions', actions);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
  assert.doesNotMatch(copy, /<wd-picker-actions/);
  const code = '<PickerActions className="wide" data-test="row">Picker actions</PickerActions>';
  const given = await drawCopy(rows, 'PickerActions', { ...actions, code });
  const part = '<div class="wd-picker-actions__row wide" data-test="row">Picker actions</div>';
  assert.ok(sameMarkup(given, part), `copy: ${given}\npart: ${part}`);
});

test('one with such a template whose element the package draws keeps its element, on both sides', async () => {
  const foot = rowOf('PanelFoot');
  const original = foot.original ?? '';
  assert.match(original, /^<wd-panel-foot /);
  const copy = await drawCopy(rows, 'PanelFoot', foot);
  assert.match(copy, /^<wd-panel-foot[ >]/);
  assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
});
