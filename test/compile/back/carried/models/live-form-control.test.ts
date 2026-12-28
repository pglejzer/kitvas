// The form's value of a copy whose class stands on a plain field of the page and asks for the form's
// directive there: given one, the copy makes that directive on its element, as the framework does.
// The live tests need Chrome, Edge or Chromium; they skip when none starts. The package, the
// classes and their names are invented, but the two names of the framework's form directive.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';
import { type Press, pressed } from '../../../helpers/pressed.ts';

/**
 * A form's directive as the framework's own is: it writes its model in the field a moment later, and
 * tells what is typed and what code sets. A field that asks for it: it says whether it found one and
 * whether that one holds something, and empties it at a press. A form that draws such a field
 * with a model bound both ways, and counts what it hears. And a note, no field, that asks for it too.
 */
const IR = irOfPackage(
  packageOf(
    'wd-field',
    [
      "import * as i0 from '@tiny/core';",
      "import { ElementRef, EventEmitter, inject } from '@tiny/core';",
      [
        'class TinyControl {',
        '  value = null;',
        '  heard = [];',
        '  written = () => {};',
        '  hold(value) {',
        '    this.value = value;',
        '    for (const one of this.heard) one(value);',
        '  }',
        '  setValue(value, told = true) {',
        '    this.written(value, told);',
        '    this.hold(value);',
        '  }',
        '}',
      ].join('\n'),
      'class NgControl {\n  valueAccessor = null;\n}',
      declaration(
        'class NgModel extends NgControl',
        'Directive',
        [
          'selector: "[ngModel]"',
          'inputs: { model: "ngModel" }',
          'outputs: { update: "ngModelChange" }',
        ],
        [
          'control = new TinyControl();',
          'model;',
          'touched = false;',
          'update = new EventEmitter();',
          '_ready = false;',
          'ngOnChanges() {',
          '  if (!this._ready) this._setUp();',
          '  if (this.model !== this.control.value) this._write(this.model);',
          '}',
          '_setUp() {',
          '  this._ready = true;',
          '  this.valueAccessor.registerOnChange((value) => {',
          '    this.control.hold(value);',
          '    this.update.emit(value);',
          '  });',
          '  this.valueAccessor.registerOnTouched(() => {',
          '    this.touched = true;',
          '  });',
          '  this.control.written = (value, told) => {',
          '    this.valueAccessor.writeValue(value);',
          '    if (told) this.update.emit(value);',
          '  };',
          '}',
          '_write(value) {',
          '  Promise.resolve().then(() => this.control.setValue(value, false));',
          '}',
        ],
      ),
      declaration(
        'class TinyField',
        'Directive',
        [
          'selector: "input[wd-field]"',
          'host: { listeners: { "click": "clear()" }, properties: { "attr.data-formed": "formed", "attr.data-holds": "holds", "attr.data-left": "left()" } }',
        ],
        [
          '_control = inject(NgControl, { self: true, optional: true });',
          'formed = this._control !== null;',
          'holds = false;',
          'ngOnInit() {',
          '  this._control?.control.heard.push((value) => {',
          '    this.holds = !!value;',
          '  });',
          '}',
          'left() {',
          '  return this._control?.touched === true;',
          '}',
          'clear() {',
          "  this._control?.control.setValue('');",
          '}',
        ],
      ),
      declaration(
        'class TinyForm',
        'Component',
        drawn(
          'wd-form',
          [
            '<input wd-field [(ngModel)]="text" (ngModelChange)="hear()">',
            '<button class="wd-type" (click)="type()"></button>',
            '<i [attr.data-text]="text" [attr.data-heard]="heard"></i>',
          ].join(''),
        ),
        [
          '_host = inject(ElementRef);',
          "text = 'Milk';",
          'heard = 0;',
          'hear() {',
          '  this.heard += 1;',
          '}',
          'type() {',
          "  this._host.nativeElement.querySelector('input').value = 'Tea';",
          '}',
        ],
      ),
      declaration('class TinyNote', 'Component', drawn('wd-note', '<b></b>'), [
        '_control = inject(NgControl, { self: true, optional: true });',
      ]),
    ],
    ['NgModel', 'TinyField', 'TinyForm', 'TinyNote'],
  ),
);

const COMPILED = describeIr(IR, noValues);

/**
 * A page that holds the field's value and lists what it hears; `.wd-type` puts a text in the field
 * as a person's keys do before the field says so, and `.wd-look` notes what the field shows.
 */
const PAGE = {
  ...COMPILED,
  files: [
    ...COMPILED.files,
    {
      path: 'components/Page.tsx',
      text: [
        "import { useState } from 'react';",
        "import { TinyField } from './TinyField';",
        'export function Page() {',
        "  const [text, setText] = useState<unknown>('Milk');",
        '  const [heard, setHeard] = useState<unknown[]>([]);',
        "  const [seen, setSeen] = useState('');",
        "  const field = () => document.querySelector('input') as HTMLInputElement;",
        '  const hear = (next: unknown) => { setText(next); setHeard((all) => [...all, next]); };',
        '  return (',
        '    <>',
        '      <TinyField ngModel={text} onNgModelChange={hear} />',
        '      <button className="wd-type" onClick={() => { field().value = "Tea"; }} />',
        '      <button className="wd-look" onClick={() => setSeen(field().value)} />',
        '      <i data-text={String(text)} data-heard={heard.join("|")} data-seen={seen} />',
        '    </>',
        '  );',
        '}',
      ].join('\n'),
    },
  ],
};

const TYPED: Press[] = ['.wd-type', ['input', 'input']];

// Failed before: `ngModel` was no prop of the copy, and its class found no form's directive.
test('a field given a value shows it, and its class finds the directive that holds it', async (t) => {
  const page = await pressed(t, PAGE, 'Page', '<Page />', ['.wd-look']);
  if (page === undefined) return;
  assert.match(page, /<input [^>]*data-formed="true"/, page);
  assert.match(page, /<input [^>]*data-holds="true"/, page);
  assert.match(page, /<i [^>]*data-heard="" data-seen="Milk"/, page);
  assert.doesNotMatch(page, /ngmodel/i, page);
});

// Failed before: the page heard nothing of what was typed.
test('what a person types in the field is told once, and stays', async (t) => {
  const page = await pressed(t, PAGE, 'Page', '<Page />', [...TYPED, '.wd-look']);
  if (page === undefined) return;
  assert.match(page, /<i [^>]*data-text="Tea" data-heard="Tea" data-seen="Tea"/, page);
});

// Failed before: the form's directive never heard it, and nothing was drawn after it.
test('a field a person leaves is told to its directive, and its copy is drawn again', async (t) => {
  const page = await pressed(t, PAGE, 'Page', '<Page />', [['input', 'blur']]);
  if (page === undefined) return;
  assert.match(page, /<input [^>]*data-left="true"/, page);
});

// Failed before: the class had no control to empty, so the field kept its text.
test('a class that empties its control empties the field, and the page is told', async (t) => {
  const cleared: Press[] = [...TYPED, 'input', '.wd-look'];
  const page = await pressed(t, PAGE, 'Page', '<Page />', cleared);
  if (page === undefined) return;
  assert.match(page, /<input [^>]*data-holds="false"/, page);
  assert.match(page, /<i [^>]*data-text="" data-heard="Tea\|" data-seen=""/, page);
});

// Failed before: a listener alone was heard by nothing.
test('a field given only the listener tells what is typed', async (t) => {
  const say = "(value) => { document.querySelector('output').append('[' + value + ']'); }";
  const code = `<TinyField onNgModelChange={${say}} /><output />`;
  const field = await pressed(t, COMPILED, 'TinyField', code, [['input', 'input']]);
  if (field === undefined) return;
  assert.match(field, /<output>\[\]<\/output>/, field);
});

test('a field given neither has no directive of a form', async (t) => {
  const field = await pressed(t, COMPILED, 'TinyField', '<TinyField />', ['input']);
  if (field === undefined) return;
  assert.match(field, /<input [^>]*data-formed="false"/, field);
});

// Fails where the copy makes a second directive beside the one the form's view made there.
test('a field a template binds has the one directive that template makes', async (t) => {
  const form = await pressed(t, COMPILED, 'TinyForm', '<TinyForm />', TYPED);
  if (form === undefined) return;
  assert.match(form, /<input [^>]*data-holds="true"/, form);
  assert.match(form, /<i [^>]*data-text="Tea" data-heard="1"/, form);
});

// Failed before: neither the kit's entry nor its pairs named them.
test("the kit's entry of such a field has the two props, and one on no field has neither", () => {
  const { props, pairs } = componentOf(COMPILED, 'TinyField');
  assert.deepEqual(
    props.flatMap(({ name }) => (/ngModel/i.test(name) ? [name] : [])),
    ['ngModel', 'onNgModelChange'],
  );
  assert.deepEqual(pairs, [{ value: 'ngModel', onChange: 'onNgModelChange' }]);
  const { props: inputs, events } = componentIn(IR, 'TinyNote');
  assert.deepEqual([inputs, events], [[], []]);
});
