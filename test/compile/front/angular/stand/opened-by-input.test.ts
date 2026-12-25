// The Angular front end's reading of components that show nothing until something opens them: one
// whose changes hook, or an input's own setter, calls the method that opens it once the input is
// true is shown by that input and opened by that method, with a text in each input made for one. A
// component a directive's class makes stands within that directive, which is given the texts the
// component shows. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  componentIn,
  declaration,
  declared,
  drawn,
  irOfPackage,
  packageWith,
  typesOf,
} from '../../../helpers/inline-package.ts';

const EXPORTED = [
  'TinyDrawer',
  'TinyDialog',
  'TinyPicker',
  'TinyHint',
  'TinyHintMark',
  'TinyNote',
  'TinyNoteFor',
  'TinyBadge',
  'TinyBadgeMark',
];

/** The members that open and close a component by a state of its class. */
const OPENS = [
  'open() {',
  '  this.isOpen = true;',
  '}',
  'close() {',
  '  this.isOpen = false;',
  '}',
];

const PACKAGE = packageWith(
  '@tiny/openers',
  'openers',
  [
    "import * as i0 from '@angular/core';",
    "import { inject, ViewContainerRef } from '@angular/core';",
    // Its changes hook opens it.
    declaration(
      'class TinyDrawer',
      'Component',
      [
        ...drawn(
          'wd-drawer',
          '<ng-template><div class="wd-drawer">{{ heading }}<ng-content></ng-content></div></ng-template>',
        ),
        'inputs: { tone: "tone", shown: "shown", heading: "heading", actions: "actions" }',
      ],
      [
        'tone = "soft";',
        'shown = false;',
        'heading;',
        'actions;',
        'ngOnChanges(changes) {',
        '  const { shown } = changes;',
        '  if (shown) {',
        '    if (changes.shown.currentValue) this.open();',
        '    else this.close();',
        '  }',
        '}',
        ...OPENS,
      ],
    ),
    // The setter of its input opens it.
    declaration(
      'class TinyDialog',
      'Component',
      [...drawn('wd-dialog', ''), 'inputs: { shown: "shown" }'],
      [
        'get shown() {',
        '  return this.isOpen;',
        '}',
        'set shown(value) {',
        '  value ? this.open() : this.close();',
        '}',
        ...OPENS,
      ],
    ),
    // Its hook opens it while the input is false: the input does not show it.
    declaration(
      'class TinyPicker',
      'Component',
      [...drawn('wd-picker', ''), 'inputs: { locked: "locked" }'],
      ['locked = false;', 'ngOnChanges() {', '  if (!this.locked) this.open();', '}', ...OPENS],
    ),
    declaration(
      'class TinyHint',
      'Component',
      drawn('wd-hint', '<ng-template><p class="wd-hint">{{ wording }}</p></ng-template>'),
      ['wording = null;'],
    ),
    // The class that makes what each directive hands it, and gives it what the directive is given.
    declaration(
      'class TinyMaker',
      'Directive',
      [],
      [
        'view = inject(ViewContainerRef);',
        'constructor(type) {',
        '  this.type = type;',
        '}',
        'ngAfterViewInit() {',
        '  this.made = this.view.createComponent(this.type).instance;',
        '}',
        'handed() {',
        '  return {',
        '    title: ["wording", () => this.title || this.label],',
        '    label: ["wording", () => this.title || this.label],',
        '    icon: ["icon", () => this.icon]',
        '  };',
        '}',
      ],
    ),
    declaration(
      'class TinyHintMark extends TinyMaker',
      'Directive',
      [
        'selector: "[wdHint]"',
        'inputs: { icon: ["wdHintIcon", "icon"], title: ["wdHintTitle", "title"], label: ["wdHint", "label"] }',
      ],
      ['icon;', 'title;', 'label;', 'constructor() {', '  super(TinyHint);', '}'],
    ),
    // Drawn only once its directive shows it, with the texts it hands on by a field of its class.
    declaration(
      'class TinyNote',
      'Component',
      drawn('wd-note', '<p class="wd-note" [class]="tone">{{ note }}</p>'),
      ['note;', 'tone;'],
    ),
    declaration(
      'class TinyNoteFor',
      'Directive',
      [
        'selector: "[wdNoteFor]"',
        'inputs: { note: ["wdNoteFor", "note"], tone: ["wdNoteTone", "tone"] }',
      ],
      [
        "note = '';",
        "tone = '';",
        'panel = TinyNote;',
        'show() {',
        '  const made = this.layer.attach(new Portal(this.panel)).instance;',
        '  made.note = this.note;',
        '  made.tone = this.tone;',
        '}',
      ],
    ),
    // It draws where it stands: its directive only puts it there.
    declaration('class TinyBadge', 'Component', drawn('wd-badge', '<b class="wd-badge">New</b>')),
    declaration(
      'class TinyBadgeMark extends TinyMaker',
      'Directive',
      ['selector: "[wdBadge]"'],
      ['constructor() {', '  super(TinyBadge);', '}'],
    ),
  ],
  EXPORTED,
  typesOf(
    [
      'type TinyText = string | i0.TemplateRef<void>;',
      ...declared(
        'TinyDrawer',
        [
          'tone: string;',
          'shown: boolean;',
          'heading?: string | i0.TemplateRef<{}>;',
          'actions?: string | i0.TemplateRef<{}> | string[];',
          'open(): void;',
        ],
        'cmp',
        'wd-drawer',
      ),
      ...declared('TinyDialog', ['open(): void;'], 'cmp', 'wd-dialog'),
      ...declared('TinyPicker', ['open(): void;'], 'cmp', 'wd-picker'),
      ...declared('TinyHint', ['wording: TinyText | null;'], 'cmp', 'wd-hint'),
      ...declared(
        'TinyHintMark',
        ['icon?: TinyText;', 'title?: TinyText;', 'label?: TinyText | null;'],
        'dir',
        '[wdHint]',
      ),
      ...declared('TinyNote', ['note: string;', 'tone: string;'], 'cmp', 'wd-note'),
      ...declared(
        'TinyNoteFor',
        ['note: string | number | null | undefined;', 'tone: string;'],
        'dir',
        '[wdNoteFor]',
      ),
      ...declared('TinyBadge', [], 'cmp', 'wd-badge'),
      ...declared('TinyBadgeMark', [], 'dir', '[wdBadge]'),
    ],
    EXPORTED,
  ),
);

const IR = irOfPackage(PACKAGE);

test('a component an input opens through the method of its class is shown by that input and opened by that method', () => {
  for (const name of ['TinyDrawer', 'TinyDialog']) {
    const { stand } = componentIn(IR, name);
    // Failed while only an effect showed one: its examples stood closed and drew nothing.
    assert.equal(stand.shows, 'shown', name);
    assert.equal(stand.call, 'open', name);
  }
});

test('an input made for a text to show is given one; one that takes a list too, or starts with a value, is not', () => {
  // Failed while nothing gave it: the opened drawer had no heading.
  assert.deepEqual(componentIn(IR, 'TinyDrawer').stand.texts, ['heading']);
});

test('a method called while the input is false is opened by no input', () => {
  const { stand } = componentIn(IR, 'TinyPicker');
  assert.equal(stand.shows, undefined);
  assert.equal(stand.call, undefined);
});

test('a component a directive makes, which shows nothing alone, stands within that directive, given the one text it shows', () => {
  // Failed while the class that makes it was given it by a name of its own: it stood alone, closed.
  assert.equal(componentIn(IR, 'TinyHint').stand.within, 'TinyHintMark');
  // Failed while the directive was given none: a hint with no text never opens. The label gives the
  // same text as the title, and the hint draws no icon as text.
  assert.deepEqual(componentIn(IR, 'TinyHintMark').stand.texts, ['title']);
});

// Failed while only a text that may be a template counted, and only from a class that calls the
// maker itself: its example had no text, and a tip with none never opens.
test('a directive that hands a plain text to the component it shows later is given that text, not a word it only styles it by', () => {
  assert.deepEqual(componentIn(IR, 'TinyNoteFor').stand.texts, ['note']);
  assert.equal(componentIn(IR, 'TinyNote').stand.within, undefined);
});

test('a component a directive makes that draws where it stands keeps its own stand', () => {
  assert.equal(componentIn(IR, 'TinyBadge').stand.within, undefined);
});
