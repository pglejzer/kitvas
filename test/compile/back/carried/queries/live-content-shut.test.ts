// The parts a copy is given that its view draws only in a list shown elsewhere, in a real page: they
// exist, each with its own view, while the list is shut, so the copy reads the text of the chosen one
// before the list first opens and after it shuts; and its list query holds each part once. Needs
// Chrome, Edge or Chromium and skips when none starts. The packages are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { angularPackage } from '../../../../../src/compile/domain/front/angular/front.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { FLOATS } from '../../../fixtures/elsewhere.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';
import { parser } from '../../../helpers/tiny-ir.ts';

const PICKERS = packageOf(
  'wd-pickers',
  [
    "import * as i0 from '@tiny/core';",
    "import { TinyFloat, TinyOrigin } from 'wd-floats';",
    declaration(
      'class TinyChoice',
      'Component',
      [
        ...drawn('wd-choice', '<span #text><ng-content></ng-content></span>'),
        'inputs: { value: "value" }',
        'viewQueries: [{ propertyName: "_text", first: true, predicate: ["text"], descendants: true, static: true }]',
      ],
      [
        'value;',
        '_text;',
        'get label() {',
        "  return this._text ? this._text.nativeElement.textContent : '';",
        '}',
      ],
    ),
    declaration(
      'class TinyPicker',
      'Component',
      [
        ...drawn(
          'wd-picker',
          [
            '<button wdOrigin #origin="wdOrigin" class="wd-picker__button" (click)="toggle()">{{ shown() }}</button>',
            '<ng-template wdFloat [wdFloatOrigin]="origin" [wdFloatOpen]="_open">',
            '<div class="wd-picker__list" [attr.data-count]="count()"><ng-content></ng-content></div>',
            '</ng-template>',
          ].join(''),
        ),
        'inputs: { value: "value" }',
        'queries: [{ propertyName: "choices", predicate: TinyChoice, descendants: true }]',
      ],
      [
        'value;',
        'choices;',
        '_open = false;',
        'shown() {',
        '  const chosen = this.choices.find((one) => one.value === this.value);',
        "  return chosen ? chosen.label : 'None';",
        '}',
        'count() {',
        '  return this.choices.length;',
        '}',
        'toggle() {',
        '  this._open = !this._open;',
        '}',
      ],
    ),
  ],
  ['TinyChoice', 'TinyPicker'],
);

const compiled = describeIr(
  angularPackage.ir({ source: PICKERS, bases: [FLOATS] }, parser),
  noValues,
);

test('a copy reads the text of a part it is given while the list that shows it is shut, open and shut again', async (t) => {
  // The parts are the page's own, as a person writes them.
  const page = {
    ...compiled,
    files: [
      ...compiled.files,
      {
        path: 'components/PickerPage.tsx',
        text: [
          "import { TinyChoice } from './TinyChoice';",
          "import { TinyPicker } from './TinyPicker';",
          '',
          'export const PickerPage = () => (',
          '  <TinyPicker value={2}><TinyChoice value={1}>One</TinyChoice><TinyChoice value={2}>Two</TinyChoice></TinyPicker>',
          ');',
          '',
        ].join('\n'),
      },
    ],
  };
  const button = '.wd-picker__button';
  const shut = await pressed(t, page, 'PickerPage', '<PickerPage />', []);
  if (shut === undefined) return;
  // Failed while nothing a part off the page draws was found by its view query: the text was empty.
  assert.match(shut, />Two<\/button>/, shut);
  assert.doesNotMatch(shut, /wd-choice/, shut);
  const open = (await pressed(t, page, 'PickerPage', '<PickerPage />', [button])) ?? '';
  assert.match(open, />Two<\/button>/, open);
  // Failed while the list kept the parts that had stood off the page beside those shown: 4.
  assert.match(open, /<div [^>]*data-count="2"/, open);
  const again = (await pressed(t, page, 'PickerPage', '<PickerPage />', [button, button])) ?? '';
  assert.match(again, />Two<\/button>/, again);
  assert.doesNotMatch(again, /wd-choice/, again);
});
