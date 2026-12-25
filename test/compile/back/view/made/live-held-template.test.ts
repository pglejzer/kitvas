// A template a component's class keeps by a view query, which stands in its view beside the slot of
// what it is given, in the copy, in a real page: a press on the field it is given shows the template
// in the pane the class makes, and the field stays; and what the class asks to run after the next
// drawing has run before the page hears its next event. Needs Chrome, Edge or Chromium and skips
// when none starts. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Compiled } from '../../../../../src/compile/domain/back/describe.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

const HINTS_IR = irOfPackage(
  packageOf(
    'wd-hints',
    [
      "import * as i0 from '@tiny/core';",
      "import { ElementRef, EventEmitter, TemplateRef, ViewContainerRef, afterNextRender, contentChild, effect, inject } from '@tiny/core';",
      declaration(
        'class TinyHintField',
        'Directive',
        ['selector: "[wdHintField]"', 'host: { listeners: { click: "press()" } }'],
        ['pressed = new EventEmitter();', 'press() {', '  this.pressed.emit();', '}'],
      ),
      declaration(
        'class TinyHint',
        'Component',
        [
          ...drawn(
            'wd-hint',
            [
              '<ng-content></ng-content><ng-template #hints><ul class="wd-hint__list">',
              '@for (one of shown; track one) {<li class="wd-hint__row">{{ one }}</li>}',
              '</ul></ng-template>',
            ].join(''),
          ),
          'queries: [{ propertyName: "_field", first: true, predicate: TinyHintField, descendants: true, isSignal: true }]',
          'viewQueries: [{ propertyName: "_template", first: true, predicate: TemplateRef, descendants: true }]',
        ],
        [
          '_host = inject(ElementRef).nativeElement;',
          '_place = inject(ViewContainerRef);',
          '_template;',
          '_field = contentChild.required(TinyHintField);',
          'shown = [];',
          'constructor() {',
          '  effect(() => {',
          '    if (this._field()) this._field().pressed.subscribe(() => this.ask());',
          '  });',
          '}',
          'ask() {',
          "  this.shown = ['One', 'Two'];",
          "  const pane = document.createElement('div');",
          "  pane.className = 'wd-pane';",
          '  this._host.parentElement.append(pane);',
          '  const view = this._place.createEmbeddedView(this._template);',
          '  view.rootNodes.forEach((node) => pane.appendChild(node));',
          '  view.detectChanges();',
          "  afterNextRender(() => pane.classList.add('wd-pane--placed'));",
          '}',
        ],
      ),
    ],
    ['TinyHintField', 'TinyHint'],
  ),
);

/** A person's page; its mark presses the field and reads the pane once only promises have run. */
const PAGE = `import { TinyHint } from './TinyHint';
import { TinyHintField } from './TinyHintField';

export function HintPage() {
  const probe = async (event) => {
    const mark = event.currentTarget;
    document.querySelector('.wd-field').click();
    for (let turn = 0; turn < 50; turn += 1) await null;
    mark.textContent = document.querySelector('.wd-pane').className;
  };
  return (
    <>
      <TinyHint><TinyHintField tag="button" className="wd-field">Ask</TinyHintField></TinyHint>
      <i className="wd-probe" onClick={probe} />
    </>
  );
}
`;

const compiled = describeIr(HINTS_IR, noValues);
const HINTS: Compiled = {
  ...compiled,
  files: [...compiled.files, { path: 'components/HintPage.tsx', text: PAGE }],
};

test('a template its class keeps beside its slot shows in the pane the class makes, and the field it is given stays', async (t) => {
  const rest = await pressed(t, HINTS, 'HintPage', '<HintPage />', []);
  if (rest === undefined) return;
  assert.doesNotMatch(rest, /wd-pane|wd-hint__list/, rest);
  const open = (await pressed(t, HINTS, 'HintPage', '<HintPage />', ['.wd-field'])) ?? '';
  // Failed while a required query was not carried, and while an effect that read a query before its
  // part was found never ran again: the class heard no press, and opened nothing.
  assert.match(open, /<div class="wd-pane[^>]*>/, open);
  // Failed while the query held the whole view: the pane showed the field once more, and no list.
  assert.match(
    open,
    /<ul class="wd-hint__list"><li class="wd-hint__row">One<\/li><li class="wd-hint__row">Two<\/li><\/ul>/,
    open,
  );
  assert.match(open, /<wd-hint[^>]*><button[^>]*>Ask<\/button><\/wd-hint>/, open);
  assert.equal(open.match(/<button/g)?.length, 1, open);
});

test('what a class asks to run after the next drawing, once it drew a view at once, runs before the next event', async (t) => {
  const page = await pressed(t, HINTS, 'HintPage', '<HintPage />', ['.wd-probe']);
  if (page === undefined) return;
  // Failed while it waited for a timer: a panel opened as the pointer went down still lay over its
  // field as the pointer went up, which then counted as a press outside the field, and shut it.
  assert.match(page, /<i class="wd-probe">wd-pane wd-pane--placed<\/i>/, page);
});
