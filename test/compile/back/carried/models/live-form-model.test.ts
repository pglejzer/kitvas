// The two props of a copy whose class takes the value of a form's control: a page gives the control
// its value and hears what a person picks, as the framework's form directive on that element does.
// The live tests need Chrome, Edge or Chromium; they skip when none starts. The package, the
// classes and their names are invented.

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
 * A tick with an input `value` of its own: it is told whether it is ticked, counts how many times,
 * and reports the other state at a press. A mask, a directive on an input that takes a value too,
 * half of it from the class it extends: it writes the value on its element, and reports 9 at a press.
 * And a log that is written to, but tells no one.
 */
const IR = irOfPackage(
  packageOf(
    'wd-form',
    [
      "import * as i0 from '@tiny/core';",
      "import { ElementRef, inject } from '@tiny/core';",
      declaration(
        'class TinyTick',
        'Component',
        [
          ...drawn(
            'wd-tick',
            '<button type="button" [attr.data-ticked]="ticked" [attr.data-writes]="writes" [attr.data-value]="value" (click)="press()"></button>',
          ),
          'inputs: { value: "value" }',
        ],
        [
          'value;',
          'ticked = false;',
          'writes = 0;',
          '_report = () => {};',
          'writeValue(value) {',
          '  this.ticked = value;',
          '  this.writes += 1;',
          '}',
          'registerOnChange(report) {',
          '  this._report = report;',
          '}',
          'registerOnTouched() {}',
          'press() {',
          '  this.ticked = !this.ticked;',
          '  this._report(this.ticked);',
          '}',
        ],
      ),
      'class TinyHearing {\n  _report = () => {};\n  registerOnChange(report) {\n    this._report = report;\n  }\n  registerOnTouched() {}\n}',
      declaration(
        'class TinyMask extends TinyHearing',
        'Directive',
        ['selector: "input[wd-mask]"', 'host: { listeners: { "click": "press()" } }'],
        [
          '_element = inject(ElementRef).nativeElement;',
          'writeValue(value) {',
          "  this._element.setAttribute('data-masked', value);",
          '}',
          'press() {',
          '  this._report(9);',
          '}',
        ],
      ),
      declaration(
        'class TinyLog',
        'Component',
        drawn('wd-log', '<b [attr.data-last]="last"></b>'),
        ['last = 0;', 'writeValue(value) {', '  this.last = value;', '}'],
      ),
    ],
    ['TinyTick', 'TinyMask', 'TinyLog'],
  ),
);

const COMPILED = describeIr(IR, noValues);

/** A page that holds the tick's value: it starts on, `.wd-set` sets it on, and it counts what it hears. */
const PAGE = {
  ...COMPILED,
  files: [
    ...COMPILED.files,
    {
      path: 'components/Page.tsx',
      text: [
        "import { useState } from 'react';",
        "import { TinyTick } from './TinyTick';",
        'export function Page() {',
        '  const [on, setOn] = useState<unknown>(true);',
        '  const [heard, setHeard] = useState(0);',
        '  const hear = (next: unknown) => { setOn(next); setHeard((count) => count + 1); };',
        '  return (',
        '    <>',
        '      <TinyTick ngModel={on} onNgModelChange={hear} />',
        '      <i className="wd-set" data-on={String(on)} data-heard={heard} onClick={() => setOn(true)} />',
        '    </>',
        '  );',
        '}',
      ].join('\n'),
    },
  ],
};

/** Says each value it hears in the page's output. */
const SAY = "(value) => { document.querySelector('output').append(String(value) + ' '); }";

// Failed before: `ngModel` was no prop of the copy, so it stood on the element as an attribute.
test('a control given a value shows it, beside its own input `value`', async (t) => {
  const code = '<TinyTick value="Tea" ngModel={true} />';
  const tick = await pressed(t, COMPILED, 'TinyTick', code, []);
  if (tick === undefined) return;
  assert.match(tick, /<button [^>]*data-ticked="true"/, tick);
  assert.match(tick, /<button [^>]*data-writes="1"/, tick);
  assert.match(tick, /<button [^>]*data-value="Tea"/, tick);
  assert.doesNotMatch(tick, /ngmodel/i, tick);
});

// Failed before: the page heard nothing, and what it set reached no one.
test('a page that holds the value stays in step both ways, and hears a press once', async (t) => {
  const picked = await pressed(t, PAGE, 'Page', '<Page />', ['button']);
  if (picked === undefined) return;
  assert.match(picked, /<button [^>]*data-ticked="false"/, picked);
  assert.match(picked, /<i [^>]*data-on="false" data-heard="1"/, picked);
  // The value the control reported is one it holds: it is not written back.
  assert.match(picked, /<button [^>]*data-writes="1"/, picked);

  const set = (await pressed(t, PAGE, 'Page', '<Page />', ['button', '.wd-set'])) ?? '';
  assert.match(set, /<button [^>]*data-ticked="true"/, set);
  assert.match(set, /<button [^>]*data-writes="2"/, set);
  assert.match(set, /<i [^>]*data-on="true" data-heard="1"/, set);
});

// Failed before: no press was heard.
test('a control given only the listener is written undefined once, and its press is heard', async (t) => {
  const code = `<TinyTick onNgModelChange={${SAY}} /><output />`;
  const tick = await pressed(t, COMPILED, 'TinyTick', code, ['button']);
  if (tick === undefined) return;
  assert.match(tick, /<output>true <\/output>/, tick);
  assert.match(tick, /<button [^>]*data-ticked="true"/, tick);
  assert.match(tick, /<button [^>]*data-writes="1"/, tick);
});

test('a control given neither prop is written nothing', async (t) => {
  const tick = await pressed(t, COMPILED, 'TinyTick', '<TinyTick />', ['button']);
  if (tick === undefined) return;
  assert.match(tick, /<button [^>]*data-ticked="true" data-writes="0"/, tick);
});

// Failed before: the directive's copy had no such props either.
test('a directive that takes a value, in part by the class it extends, has the same two props', async (t) => {
  const code = `<TinyMask ngModel="Tea" onNgModelChange={${SAY}} /><output />`;
  const mask = await pressed(t, COMPILED, 'TinyMask', code, ['input']);
  if (mask === undefined) return;
  assert.match(mask, /<input [^>]*data-masked="Tea"/, mask);
  assert.match(mask, /<output>9 <\/output>/, mask);
});

// Failed before: neither the props' types nor the kit's entry named them.
test("the props' types take both, and the kit's entry says what each is for", () => {
  const view = COMPILED.files.find((file) => file.path === 'components/TinyTick.tsx')?.text ?? '';
  assert.match(view, /^ {2}ngModel\?: unknown;$/m, view);
  assert.match(view, /^ {2}onNgModelChange\?: \(\.\.\.args: unknown\[\]\) => void;$/m, view);
  const { props, pairs } = componentOf(COMPILED, 'TinyTick');
  assert.deepEqual(
    props.filter(({ name }) => /ngModel/i.test(name)),
    [
      {
        name: 'ngModel',
        type: 'union',
        takes: 'unknown',
        description: "The control's value in a form.",
      },
      {
        name: 'onNgModelChange',
        type: 'callback',
        description: 'Told each value the person picks.',
      },
    ],
  );
  assert.deepEqual(pairs, [{ value: 'ngModel', onChange: 'onNgModelChange' }]);
});

/**
 * A form's directive as the framework's own is: it holds no accessor of its element until one is
 * given it, writes its model there and sends what is reported. A form that binds one both ways on a
 * text and on a tick, and hears the text beside; `.wd-type` puts a text in the field as a person's
 * keys do before the field says so, and `.wd-look` notes what the field holds. And a row that binds
 * one both ways on a control of the package, and hears it beside. And one that holds its value in a
 * control of its own, which another directive of a form ties to that control of the package. Both
 * directives say on their element whether a person left it, which the control hears by its own code.
 */
const FIELDS = describeIr(
  irOfPackage(
    packageOf(
      'wd-fields',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, EventEmitter, inject } from '@tiny/core';",
        declaration(
          'class TinyModel',
          'Directive',
          [
            'selector: "[ngModel]"',
            'inputs: { model: "ngModel" }',
            'outputs: { update: "ngModelChange" }',
            'host: { properties: { "attr.data-left": "left" } }',
          ],
          [
            'valueAccessor = null;',
            'left = false;',
            'model;',
            'update = new EventEmitter();',
            '_held = null;',
            '_heard = false;',
            'ngOnChanges() {',
            '  if (!this._heard) {',
            '    this._heard = true;',
            '    this.valueAccessor.registerOnChange((value) => {',
            '      this._held = value;',
            '      this.update.emit(value);',
            '    });',
            '    this.valueAccessor.registerOnTouched(() => {',
            '      this.left = true;',
            '    });',
            '  }',
            '  if (this.model !== this._held) {',
            '    this._held = this.model;',
            '    this.valueAccessor.writeValue(this.model);',
            '  }',
            '}',
          ],
        ),
        declaration(
          'class TinyFields',
          'Component',
          drawn(
            'wd-fields',
            [
              '<input class="wd-text" [(ngModel)]="text" (ngModelChange)="hear($event)">',
              '<input type="checkbox" class="wd-on" [(ngModel)]="on">',
              '<button class="wd-type" (click)="type()"></button>',
              '<button class="wd-look" (click)="look()"></button>',
              '<i [attr.data-text]="text" [attr.data-heard]="heard" [attr.data-on]="on" [attr.data-seen]="seen"></i>',
            ].join(''),
          ),
          [
            '_host = inject(ElementRef);',
            "text = 'Milk';",
            'on = false;',
            "heard = '';",
            "seen = '';",
            'hear(value) {',
            '  this.heard = value;',
            '}',
            'type() {',
            "  this._host.nativeElement.querySelector('.wd-text').value = 'Tea';",
            '}',
            'look() {',
            "  this.seen = this._host.nativeElement.querySelector('.wd-text').value;",
            '}',
          ],
        ),
        declaration(
          'class TinyFlip',
          'Component',
          drawn('wd-flip', '<button [attr.data-on]="on" (click)="press()"></button>'),
          [
            '_element = inject(ElementRef).nativeElement;',
            'on = false;',
            '_report = () => {};',
            '_leave = () => {};',
            'ngOnInit() {',
            "  this._element.addEventListener('blur', () => this._leave());",
            '}',
            'writeValue(value) {',
            '  this.on = value;',
            '}',
            'registerOnChange(report) {',
            '  this._report = report;',
            '}',
            'registerOnTouched(leave) {',
            '  this._leave = leave;',
            '}',
            'press() {',
            '  this.on = !this.on;',
            '  this._report(this.on);',
            '}',
          ],
        ),
        declaration(
          'class TinyFlips',
          'Component',
          drawn(
            'wd-flips',
            '<wd-flip [(ngModel)]="on" (ngModelChange)="hear($event)"></wd-flip><i [attr.data-on]="on" [attr.data-heard]="heard"></i>',
          ),
          ['on = false;', "heard = '';", 'hear(value) {', '  this.heard = value;', '}'],
        ),
        declaration(
          'class TinyHold',
          'Directive',
          [
            'selector: "[wdHold]"',
            'inputs: { control: "wdHold" }',
            'host: { properties: { "attr.data-left": "left" } }',
          ],
          [
            'valueAccessor = null;',
            'left = false;',
            'control;',
            'ngOnChanges() {',
            '  this.valueAccessor.registerOnTouched(() => {',
            '    this.left = true;',
            '  });',
            '  this.valueAccessor.writeValue(this.control.value);',
            '  this.valueAccessor.registerOnChange((value) => {',
            '    this.control.value = value;',
            '  });',
            '}',
          ],
        ),
        declaration(
          'class TinyHeld',
          'Component',
          drawn(
            'wd-held',
            '<wd-flip [wdHold]="control"></wd-flip><i [attr.data-held]="control.value"></i>',
          ),
          ['control = { value: true };'],
        ),
      ],
      ['TinyModel', 'TinyFields', 'TinyFlip', 'TinyFlips', 'TinyHold', 'TinyHeld'],
    ),
  ),
  noValues,
);

test('a plain field a form binds shows the value its class holds', async (t) => {
  const fields = await pressed(t, FIELDS, 'TinyFields', '<TinyFields />', ['.wd-look']);
  if (fields === undefined) return;
  // Failed before: the directive had no accessor of the field, so nothing was written there.
  assert.match(fields, /<i [^>]*data-seen="Milk"/, fields);
});

test('what a person types or ticks in a plain field reaches the class, and all that hear it', async (t) => {
  const typed: Press[] = ['.wd-type', ['.wd-text', 'input'], '.wd-on', '.wd-look'];
  const fields = await pressed(t, FIELDS, 'TinyFields', '<TinyFields />', typed);
  if (fields === undefined) return;
  // Failed before: nothing heard the field, and of two listeners only the last stood in the view.
  assert.match(fields, /<i [^>]*data-text="Tea"/, fields);
  assert.match(fields, /<i [^>]*data-heard="Tea"/, fields);
  assert.match(fields, /<i [^>]*data-on="true"/, fields);
  assert.match(fields, /<i [^>]*data-seen="Tea"/, fields);
});

test('a control of the package is heard by the binding and the listener beside it, though a form directive matches it too', async (t) => {
  const flips = await pressed(t, FIELDS, 'TinyFlips', '<TinyFlips />', ['wd-flip button']);
  if (flips === undefined) return;
  // Failed before: the listeners were the directive's alone, which hears nothing of the control.
  assert.match(flips, /<i [^>]*data-on="true"/, flips);
  assert.match(flips, /<i [^>]*data-heard="true"/, flips);
});

// Failed before: the directive had no accessor of a part, so the part was never written the value.
test('a control of the package tied to a value by a directive of a form shows it, and changes it', async (t) => {
  const held = await pressed(t, FIELDS, 'TinyHeld', '<TinyHeld />', []);
  if (held === undefined) return;
  assert.match(held, /<button [^>]*data-on="true"/, held);
  const flipped = (await pressed(t, FIELDS, 'TinyHeld', '<TinyHeld />', ['wd-flip button'])) ?? '';
  assert.match(flipped, /<button [^>]*data-on="false"/, flipped);
  assert.match(flipped, /<i [^>]*data-held="false"/, flipped);
});

// Failed while a control whose view gives it its value was told nothing by the form's directive on
// it, and while no copy was drawn again after the report: neither directive said it was left.
test("a control of the package a person leaves tells the form's directive on it, and is drawn again", async (t) => {
  for (const name of ['TinyFlips', 'TinyHeld']) {
    const left = await pressed(t, FIELDS, name, `<${name} />`, [['wd-flip', 'blur']]);
    if (left === undefined) return;
    assert.match(left, /<wd-flip [^>]*data-left="true"/, left);
  }
});

test('a class that is written a value and reports none has neither prop', () => {
  const { props, events } = componentIn(IR, 'TinyLog');
  assert.deepEqual([props, events], [[], []]);
});
