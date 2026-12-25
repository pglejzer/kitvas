// The Angular front end's reading of components the package's own code opens. A component whose
// template draws nothing gains an open state that draws the component its class's code draws (not
// one it only injects), and the run opens it by calling its own method when that method asks for no
// argument, after the trigger that registers it stands. A part only another component's code draws
// stands inside the first that draws it. A component a service of the package draws is opened
// through that service's method: with text for the one its answer names, with content for the one
// its answer holds. Read from the class's code and the declared types: nothing of the package runs.
// The packages are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import type { PackageSource } from '../../../../src/compile/ports/source.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  modulesOf,
} from '../../helpers/inline-package.ts';

/** What a stand gains for a component the package's code opens, by its name; undefined for none. */
const standField = (stand: IrComponent['stand'], name: string): unknown => Reflect.get(stand, name);

/**
 * A package `name` of one module, `fesm2022/<file>.mjs`, holding `lines` and exporting `exported`.
 * Its manifest's main entry names `types/<file>.d.ts`; `types` holds every declaration file by its
 * path in the package.
 */
function typedPackage(
  name: string,
  file: string,
  lines: string[],
  exported: string[],
  types: Record<string, string>,
): PackageSource {
  const text = [...lines, `export { ${exported.join(', ')} };`, ''].join('\n');
  const source = modulesOf(name, { [`${file}.mjs`]: text });
  const main = { types: `./types/${file}.d.ts`, default: `./fesm2022/${file}.mjs` };
  const manifest = JSON.stringify({ name, version: '1.0.0', exports: { '.': main } });
  return {
    ...source,
    read: (path) => (path === 'package.json' ? manifest : (types[path] ?? source.read(path))),
  };
}

/** The static field of a component's declared class. */
const componentField = (type: string, selector: string): string =>
  `    static ɵcmp: i0.ɵɵComponentDeclaration<${type}, "${selector}", never, {}, {}, never, never, true, never>;`;

/** The static field of a directive's declared class, with its one input under `alias`. */
const directiveField = (type: string, selector: string, input: string, alias: string): string =>
  `    static ɵdir: i0.ɵɵDirectiveDeclaration<${type}, ${selector}, never, { "${input}": { "alias": "${alias}"; "required": false; }; }, {}, never, never, true, never>;`;

const PICKERS = '@tiny/pickers';

/**
 * A picker and a range picker whose templates draw nothing: their base's code draws the panel (and
 * only injects a list); a field (a directive) registers the picker and a range field (a component)
 * the range picker. A dial draws its face by a method that asks for an argument. A sheet's template
 * is a part drawn somewhere else, opened by its trigger. A toaster, a service, draws a toast shell
 * holding a text or a given component.
 */
const PICKER_LINES = [
  'class TinyPortal {',
  '  constructor(type, owner) {',
  '    this.type = type;',
  '    this.owner = owner;',
  '  }',
  '}',
  declaration(
    'class TinyPickerPanel',
    'Component',
    drawn('wd-picker-panel', '<div class="wd-picker-panel__grid">{{ picker.label }}</div>'),
    ['picker = null;'],
  ),
  declaration(
    'class TinyPickerList',
    'Component',
    drawn('wd-picker-list', '<ul class="wd-picker-list"></ul>'),
  ),
  declaration(
    'class TinyPickerBase',
    'Directive',
    ['inputs: { label: "label" }'],
    [
      'label = "May";',
      '_list = inject(TinyPickerList, { optional: true });',
      'open() {',
      '  this._shown = new TinyPortal(TinyPickerPanel, this);',
      '}',
    ],
  ),
  declaration('class TinyPicker extends TinyPickerBase', 'Component', drawn('wd-picker', '')),
  declaration('class TinyPickerField', 'Directive', [
    'selector: "input[wdPickerFor]"',
    'inputs: { picker: "wdPickerFor" }',
  ]),
  declaration(
    'class TinyRangePicker extends TinyPickerBase',
    'Component',
    drawn('wd-range-picker', ''),
  ),
  declaration('class TinyRangeField', 'Component', [
    ...drawn('wd-range-field', '<ng-content></ng-content>'),
    'inputs: { rangePicker: "rangePicker" }',
  ]),
  declaration(
    'class TinyDialFace',
    'Component',
    drawn('wd-dial-face', '<span class="wd-dial-face__hand"></span>'),
  ),
  declaration('class TinyDial', 'Component', drawn('wd-dial', ''), [
    'open(at) {',
    '  this._shown = new TinyPortal(TinyDialFace, at);',
    '}',
  ]),
  declaration('class TinyDialField', 'Directive', [
    'selector: "input[wdDialFor]"',
    'inputs: { dial: "wdDialFor" }',
  ]),
  declaration(
    'class TinySheet',
    'Component',
    drawn(
      'wd-sheet',
      '<ng-template><div class="wd-sheet__panel"><ng-content></ng-content></div></ng-template>',
    ),
  ),
  declaration('class TinySheetTrigger', 'Directive', [
    'selector: "[wdSheetFor]"',
    'inputs: { sheet: "wdSheetFor" }',
  ]),
  declaration(
    'class TinyToastShell',
    'Component',
    drawn('wd-toast-shell', '<div class="wd-toast-shell__surface"><ng-content></ng-content></div>'),
  ),
  declaration(
    'class TinyToastText',
    'Component',
    drawn('wd-toast-text', '<span class="wd-toast-text__label">{{ message }}</span>'),
    ['message = "";'],
  ),
  'class TinyToaster {',
  '  show(message) {',
  '    return this._open(TinyToastText, message);',
  '  }',
  '  showFrom(component) {',
  '    return this._open(component, null);',
  '  }',
  '  static ɵprov = i0.ɵɵngDeclareInjectable({',
  '    minVersion: "12.0.0",',
  '    version: "22.0.0",',
  '    ngImport: i0,',
  '    type: TinyToaster,',
  '    providedIn: "root"',
  '  });',
  '}',
];

const PICKER_EXPORTED = [
  'TinyPickerPanel',
  'TinyPickerList',
  'TinyPicker',
  'TinyPickerField',
  'TinyRangePicker',
  'TinyRangeField',
  'TinyDialFace',
  'TinyDial',
  'TinyDialField',
  'TinySheet',
  'TinySheetTrigger',
  'TinyToastShell',
  'TinyToastText',
  'TinyToaster',
];

/** The declaration file of the pickers' main entry point. */
const PICKER_TYPES = [
  "import * as i0 from '@angular/core';",
  'interface TinyType<T> {',
  '    new (...args: unknown[]): T;',
  '}',
  'interface TinyFieldLike<D> {',
  '    readonly value: D | null;',
  '}',
  'interface TinyRangeLike<D> {',
  '    readonly start: D | null;',
  '}',
  'declare class TinyRange<D> {',
  '    readonly start: D | null;',
  '}',
  'interface TinyPickerHost<S> {',
  '    open(): void;',
  '}',
  'declare abstract class TinyPickerBase<C, S> implements TinyPickerHost<S> {',
  '    label: string;',
  '    open(): void;',
  '    close(): void;',
  directiveField('TinyPickerBase<unknown, unknown>', 'never', 'label', 'label'),
  '}',
  'declare class TinyPickerPanel<D> {',
  '    picker: TinyPickerBase<unknown, D>;',
  componentField('TinyPickerPanel<unknown>', 'wd-picker-panel'),
  '}',
  'declare class TinyPickerList {',
  componentField('TinyPickerList', 'wd-picker-list'),
  '}',
  'declare class TinyPicker<D> extends TinyPickerBase<TinyFieldLike<D>, D | null> {',
  componentField('TinyPicker<unknown>', 'wd-picker'),
  '}',
  'declare class TinyPickerField<D> implements TinyFieldLike<D> {',
  '    readonly value: D | null;',
  '    set picker(picker: TinyPickerHost<D | null>);',
  directiveField('TinyPickerField<unknown>', '"input[wdPickerFor]"', 'picker', 'wdPickerFor'),
  '}',
  'declare class TinyRangePicker<D> extends TinyPickerBase<TinyRangeLike<D>, TinyRange<D>> {',
  componentField('TinyRangePicker<unknown>', 'wd-range-picker'),
  '}',
  'declare class TinyRangeField<D> implements TinyRangeLike<D> {',
  '    readonly start: D | null;',
  '    set rangePicker(picker: TinyPickerHost<TinyRange<D>>);',
  componentField('TinyRangeField<unknown>', 'wd-range-field'),
  '}',
  'declare class TinyDialFace {',
  componentField('TinyDialFace', 'wd-dial-face'),
  '}',
  'declare class TinyDial {',
  '    open(at: number): void;',
  componentField('TinyDial', 'wd-dial'),
  '}',
  'declare class TinyDialField {',
  '    dial: TinyDial;',
  directiveField('TinyDialField', '"input[wdDialFor]"', 'dial', 'wdDialFor'),
  '}',
  'declare class TinySheet {',
  '    open(): void;',
  componentField('TinySheet', 'wd-sheet'),
  '}',
  'declare class TinySheetTrigger {',
  '    sheet: TinySheet;',
  directiveField('TinySheetTrigger', '"[wdSheetFor]"', 'sheet', 'wdSheetFor'),
  '}',
  'declare class TinyToastShell {',
  componentField('TinyToastShell', 'wd-toast-shell'),
  '}',
  'interface TinyToastContent {',
  '    message: string;',
  '}',
  'declare class TinyToastText implements TinyToastContent {',
  '    message: string;',
  componentField('TinyToastText', 'wd-toast-text'),
  '}',
  'declare class TinyToastRef<T> {',
  '    instance: T;',
  '    shell: TinyToastShell;',
  '    dismiss(): void;',
  '}',
  'declare class TinyToaster {',
  '    show(message: string, delay?: number): TinyToastRef<TinyToastContent>;',
  '    showFrom<T>(component: TinyType<T>, delay?: number): TinyToastRef<T>;',
  '    static ɵprov: i0.ɵɵInjectableDeclaration<TinyToaster>;',
  '}',
  `export { ${PICKER_EXPORTED.join(', ')} };`,
  '',
].join('\n');

const pickers = (): PackageSource =>
  typedPackage(PICKERS, 'tiny-pickers', PICKER_LINES, PICKER_EXPORTED, {
    'types/tiny-pickers.d.ts': PICKER_TYPES,
  });

/** The component `name` as the front end reads the pickers. */
const picked = (name: string): IrComponent => componentIn(irOfPackage(pickers()), name);

/** The component `name` of the package, drawn by a node of its own tag and nothing else. */
const drawnPart = (name: string, tag: string) => ({
  kind: 'component' as const,
  name,
  tag,
  attributes: {},
  bound: [],
  listeners: [],
  children: [],
});

const OPEN_TEST = { kind: 'read' as const, from: 'prop' as const, name: 'open' };

test("a component whose template draws nothing gains an open state that draws what its class's code draws, and is opened by calling its own method once its trigger stands", () => {
  const picker = picked('TinyPicker');
  // The field registers it: the first directive whose input takes a type the picker implements.
  assert.deepEqual(picker.stand.trigger, { name: 'TinyPickerField', input: 'picker' });
  // A press of the field opens nothing: the run calls the method the base declares, which asks for
  // no argument, as the package's own code calls it.
  assert.equal(standField(picker.stand, 'call'), 'open');
  const [first, ...others] = picker.props;
  assert.deepEqual(first, { name: 'open', source: 'open', kind: 'boolean', initial: 'false' });
  assert.deepEqual(
    others.map((one) => one.name),
    ['label'],
  );
  // The panel the base's code draws, only when open; the list it only injects is no part of it.
  assert.deepEqual(picker.template, [
    {
      kind: 'if',
      branches: [{ test: OPEN_TEST, children: [drawnPart('TinyPickerPanel', 'wd-picker-panel')] }],
    },
  ]);
});

test('a method that asks for an argument is not called: its trigger is pressed, and the open state still draws what its code draws', () => {
  const dial = picked('TinyDial');
  assert.deepEqual(dial.stand.trigger, { name: 'TinyDialField', input: 'dial' });
  assert.equal(Object.hasOwn(dial.stand, 'call'), false);
  assert.deepEqual(dial.template, [
    {
      kind: 'if',
      branches: [{ test: OPEN_TEST, children: [drawnPart('TinyDialFace', 'wd-dial-face')] }],
    },
  ]);
});

test('a component whose parts a trigger opens is called too, when its class declares the method', () => {
  const sheet = picked('TinySheet');
  assert.deepEqual(sheet.stand.trigger, { name: 'TinySheetTrigger', input: 'sheet' });
  assert.equal(standField(sheet.stand, 'call'), 'open');
});

test("a part only another component's code draws stands inside the first that draws it", () => {
  // Both pickers draw the panel through their base: the picker comes first in the package.
  assert.equal(standField(picked('TinyPickerPanel').stand, 'within'), 'TinyPicker');
  assert.equal(standField(picked('TinyDialFace').stand, 'within'), 'TinyDial');
  // A component a class only injects is drawn by none.
  assert.equal(Object.hasOwn(picked('TinyPickerList').stand, 'within'), false);
  // A component only a service's code draws stands inside no component: the service opens it.
  assert.equal(Object.hasOwn(picked('TinyToastText').stand, 'within'), false);
});

test("a component a service draws is opened through the service's method: text for the one its answer names, content for the one its answer holds", () => {
  // The answer of `show` names the text's own type: the run gives it the example's text.
  assert.deepEqual(standField(picked('TinyToastText').stand, 'service'), {
    name: 'TinyToaster',
    from: PICKERS,
    method: 'show',
    gives: 'text',
  });
  // Both methods answer a reference that holds the shell: the one that takes a type is called,
  // with the example's content as a component of the run, so the shell holds what its slot holds.
  assert.deepEqual(standField(picked('TinyToastShell').stand, 'service'), {
    name: 'TinyToaster',
    from: PICKERS,
    method: 'showFrom',
    gives: 'content',
  });
  // A component no service draws has none.
  assert.equal(Object.hasOwn(picked('TinyPicker').stand, 'service'), false);
  // Opened by a service, it gains an open state beside its state at rest, which draws as before.
  const shell = picked('TinyToastShell');
  assert.deepEqual(shell.props[0], {
    name: 'open',
    source: 'open',
    kind: 'boolean',
    initial: 'false',
  });
  assert.deepEqual(
    shell.template.map((node) => node.kind),
    ['element'],
  );
});

test('a trigger whose input agrees most with the type arguments of the class it extends opens it, a component too when the run calls it', () => {
  // The field's input takes every picker host by name; the range field's takes the host of a range,
  // the type the range picker gives its base. The range field is a component: the run calls the
  // range picker open, so no one presses it.
  assert.deepEqual(picked('TinyRangePicker').stand.trigger, {
    name: 'TinyRangeField',
    input: 'rangePicker',
  });
  // The single picker keeps the field: it agrees with its base's type arguments the most.
  assert.deepEqual(picked('TinyPicker').stand.trigger, {
    name: 'TinyPickerField',
    input: 'picker',
  });
});

const LAYERS = '@tiny/layers';

/**
 * A layer service whose declared types stand in a second declaration file, which the file the
 * manifest names takes them from, as a build that shares types between entry points writes them.
 */
function layers(): PackageSource {
  const lines = [
    declaration(
      'class TinyLayerShell',
      'Component',
      drawn(
        'wd-layer-shell',
        '<div class="wd-layer-shell__surface"><ng-content></ng-content></div>',
      ),
    ),
    'class TinyLayers {',
    '  open(component) {',
    '    return this._attach(component);',
    '  }',
    '  static ɵprov = i0.ɵɵngDeclareInjectable({',
    '    minVersion: "12.0.0",',
    '    version: "22.0.0",',
    '    ngImport: i0,',
    '    type: TinyLayers,',
    '    providedIn: "root"',
    '  });',
    '}',
  ];
  const chunk = [
    "import * as i0 from '@angular/core';",
    'interface TinyType<T> {',
    '    new (...args: unknown[]): T;',
    '}',
    'declare class TinyLayerShell {',
    componentField('TinyLayerShell', 'wd-layer-shell'),
    '}',
    'declare class TinyLayerRef<T> {',
    '    readonly content: T;',
    '    _shellInstance: TinyLayerShell;',
    '}',
    'declare class TinyLayers {',
    '    open<T>(component: TinyType<T>, delay?: number): TinyLayerRef<T>;',
    '    static ɵprov: i0.ɵɵInjectableDeclaration<TinyLayers>;',
    '}',
    'export { TinyLayerRef, TinyLayerShell, TinyLayers };',
    '',
  ].join('\n');
  const main = [
    "export { TinyLayerRef, TinyLayerShell, TinyLayers } from './_tiny-layers-chunk.js';",
    '',
  ].join('\n');
  return typedPackage(LAYERS, 'tiny-layers', lines, ['TinyLayerShell', 'TinyLayers'], {
    'types/tiny-layers.d.ts': main,
    'types/_tiny-layers-chunk.d.ts': chunk,
  });
}

test('the declared types a named declaration file takes from another file of the package are read too', () => {
  const shell = componentIn(irOfPackage(layers()), 'TinyLayerShell');
  assert.deepEqual(standField(shell.stand, 'service'), {
    name: 'TinyLayers',
    from: LAYERS,
    method: 'open',
    gives: 'content',
  });
});

const PANES = '@tiny/panes';

/**
 * A pane service that keeps the shells it made in a field of its own, whose method requires the
 * pane's settings after the component and answers a reference that does not hold the shell.
 */
function panes(open = 'component: TinyType<T>, settings: TinyPaneSettings<D>'): PackageSource {
  const lines = [
    declaration(
      'class TinyPaneShell',
      'Component',
      drawn('wd-pane-shell', '<ng-content></ng-content>'),
    ),
    'class TinyPanes {',
    '  open(component, settings) {',
    '    return this._attach(component, settings);',
    '  }',
    '  static ɵprov = i0.ɵɵngDeclareInjectable({',
    '    minVersion: "12.0.0",',
    '    version: "22.0.0",',
    '    ngImport: i0,',
    '    type: TinyPanes,',
    '    providedIn: "root"',
    '  });',
    '}',
  ];
  const types = [
    "import * as i0 from '@angular/core';",
    'interface TinyType<T> {',
    '    new (...args: unknown[]): T;',
    '}',
    'declare class TinyPaneShell {',
    componentField('TinyPaneShell', 'wd-pane-shell'),
    '}',
    'declare class TinyPaneRef<T> {',
    '    close(): void;',
    '}',
    'interface TinyPaneSettings<D = unknown> {',
    '    data?: D;',
    '}',
    'declare class TinyPaneOptions<T, D = unknown> {',
    '    chosen?: EventEmitter<T>;',
    '    title?: string | TemplateRef<{}>;',
    '    body?: string | TemplateRef<{}> | Type<T>;',
    '    data?: D;',
    '}',
    'declare class TinyPanes {',
    '    shells: Map<TinyPaneRef<unknown>, TinyRef<TinyPaneShell>>;',
    `    open<T, D = unknown>(${open}): TinyPaneRef<T> | null;`,
    '    static ɵprov: i0.ɵɵInjectableDeclaration<TinyPanes>;',
    '}',
    'declare class TinyRef<C> {',
    '    instance: C;',
    '}',
    'export { TinyPaneShell, TinyPanes };',
    '',
  ].join('\n');
  return typedPackage(PANES, 'tiny-panes', lines, ['TinyPaneShell', 'TinyPanes'], {
    'types/tiny-panes.d.ts': types,
  });
}

/** A service's declaration in the shape the source's build writes it, after `members`. */
const injectable = (type: string, members: string[]): string[] => [
  `class ${type} {`,
  ...members.map((one) => `  ${one}`),
  '  static ɵprov = i0.ɵɵngDeclareInjectable({',
  '    minVersion: "12.0.0",',
  '    version: "22.0.0",',
  '    ngImport: i0,',
  `    type: ${type},`,
  '    providedIn: "root"',
  '  });',
  '}',
];

const NOTES = '@tiny/notes';

/**
 * A note that keeps the text a notes service's stream hands it, which the service's `say` feeds; a
 * counter that subscribes to the same stream but keeps nothing it is handed.
 */
function notes(): PackageSource {
  const lines = [
    "import { inject, signal } from '@angular/core';",
    "import { Subject } from 'rxjs';",
    ...injectable('TinyNotes', [
      '_said = new Subject();',
      'said = this._said.asObservable();',
      'say(text) {',
      '  this._said.next(text);',
      '}',
    ]),
    declaration(
      'class TinyNote',
      'Component',
      drawn('wd-note', '@if (line()) {<p class="wd-note__line">{{ line() }}</p>}'),
      [
        'notes = inject(TinyNotes);',
        'line = signal("");',
        'constructor() {',
        '  this.notes.said.subscribe((text) => {',
        '    this.line.set(text);',
        '  });',
        '}',
      ],
    ),
    declaration('class TinyNoteCount', 'Component', drawn('wd-note-count', '<b>{{ count }}</b>'), [
      'notes = inject(TinyNotes);',
      'count = 0;',
      'constructor() {',
      '  this.notes.said.subscribe(() => {',
      '    this.count += 1;',
      '  });',
      '}',
    ]),
  ];
  const types = [
    "import * as i0 from '@angular/core';",
    "import { Observable } from 'rxjs';",
    'declare class TinyNotes {',
    '    said: Observable<string>;',
    '    say(text: string): void;',
    '    static ɵprov: i0.ɵɵInjectableDeclaration<TinyNotes>;',
    '}',
    'declare class TinyNote {',
    componentField('TinyNote', 'wd-note'),
    '}',
    'declare class TinyNoteCount {',
    componentField('TinyNoteCount', 'wd-note-count'),
    '}',
    'export { TinyNote, TinyNoteCount, TinyNotes };',
    '',
  ].join('\n');
  return typedPackage(NOTES, 'tiny-notes', lines, ['TinyNote', 'TinyNoteCount', 'TinyNotes'], {
    'types/tiny-notes.d.ts': types,
  });
}

const ASKS = '@tiny/asks';

/**
 * A question bubble that keeps the request an asks service's stream hands it, when the request's key
 * is its own: the stream is the service's own field, fed by `ask` (`clear` feeds it nothing it was
 * given). The request holds texts, a key, the element it is anchored by, a tone and a callback.
 */
function asks(): PackageSource {
  const lines = [
    "import { inject } from '@angular/core';",
    "import { Subject } from 'rxjs';",
    ...injectable('TinyAsks', [
      'asked = new Subject();',
      'clear() {',
      '  this.asked.next(null);',
      '}',
      'ask(request) {',
      '  if (request) this.asked.next(request);',
      '}',
    ]),
    declaration(
      'class TinyAsk',
      'Component',
      [
        ...drawn(
          'wd-ask',
          '@if (request) {<p class="wd-ask__question">{{ request.question }}</p>}',
        ),
        'inputs: { key: "key" }',
      ],
      [
        'asks = inject(TinyAsks);',
        'key;',
        'request = null;',
        'ngOnInit() {',
        '  this.asks.asked.subscribe((request) => {',
        '    if (request && request.key === this.key) this.keep(request);',
        '  });',
        '}',
        'keep(request) {',
        '  this.request = request;',
        '}',
      ],
    ),
  ];
  const types = [
    "import * as i0 from '@angular/core';",
    "import { Subject } from 'rxjs';",
    'interface TinyRequest {',
    '    /**',
    '     * The question: shown in the bubble.',
    '     */',
    '    question?: string;',
    '    title?: string;',
    '    key?: string;',
    '    anchor?: HTMLElement;',
    '    tone?: "soft" | "loud";',
    '    onYes?: () => void;',
    '}',
    'declare class TinyAsks {',
    '    asked: Subject<TinyRequest | null>;',
    '    clear(): void;',
    '    ask(request: TinyRequest): void;',
    '    static ɵprov: i0.ɵɵInjectableDeclaration<TinyAsks>;',
    '}',
    'declare class TinyAsk {',
    '    key: string;',
    componentField('TinyAsk', 'wd-ask'),
    '}',
    'export { TinyAsk, TinyAsks };',
    '',
  ].join('\n');
  return typedPackage(ASKS, 'tiny-asks', lines, ['TinyAsk', 'TinyAsks'], {
    'types/tiny-asks.d.ts': types,
  });
}

test("a component that keeps what a service's stream hands it is fed through the method whose body feeds that stream: a text", () => {
  const note = componentIn(irOfPackage(notes()), 'TinyNote');
  // Failed while only a service that draws a component was read: nothing fed the note, and it drew
  // nothing to compare.
  assert.deepEqual(standField(note.stand, 'fed'), {
    name: 'TinyNotes',
    from: NOTES,
    method: 'say',
    given: 'text',
  });
  assert.equal(standField(note.stand, 'service'), undefined);
});

test('a component that subscribes to a stream but keeps nothing it is handed is fed nothing', () => {
  const count = componentIn(irOfPackage(notes()), 'TinyNoteCount');
  assert.equal(standField(count.stand, 'fed'), undefined);
});

test("an object a service's stream hands is made of the example's text for its text members and the example's element for an element, none for a member named like an input", () => {
  const ask = componentIn(irOfPackage(asks()), 'TinyAsk');
  // `key` is the component's own input: the request is kept only while the two agree, and the
  // example gives the input nothing.
  assert.deepEqual(standField(ask.stand, 'fed'), {
    name: 'TinyAsks',
    from: ASKS,
    method: 'ask',
    given: { question: 'text', title: 'text', anchor: 'element' },
  });
});

test('a service whose own field holds the component draws it, through a method that requires settings after the component', () => {
  const shell = componentIn(irOfPackage(panes()), 'TinyPaneShell');
  // Failed while only a method's answer could hold the component, and every parameter after the
  // first had to be optional.
  assert.deepEqual(standField(shell.stand, 'service'), {
    name: 'TinyPanes',
    from: PANES,
    method: 'open',
    gives: 'content',
    settings: 1,
  });
});

// Failed while the component was handed as the object itself, whose field held nothing: the package
// drew an empty body, and the copy the example's words in it. The object's other members that take
// a text or a template are named: a part of what the service draws may show one.
test('a service whose method takes an object with a field for a component is given the component in that field', () => {
  const shell = componentIn(irOfPackage(panes('options: TinyPaneOptions<T, D>')), 'TinyPaneShell');
  assert.deepEqual(standField(shell.stand, 'service'), {
    name: 'TinyPanes',
    from: PANES,
    method: 'open',
    gives: 'content',
    member: 'body',
    texts: ['title'],
  });
});
