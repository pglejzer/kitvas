// The framework's `isSignal` in a carried class: true for a signal the runtime made, false for a
// plain value. The package and its names are invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

const LINES = [
  "import * as i0 from '@tiny/core';",
  "import { isSignal, signal } from '@tiny/core';",
  declaration(
    'class TinyProbe',
    'Component',
    drawn('wd-probe', '<span class="wd-probe">{{ _probe() }}</span>'),
    [
      '_probe() {',
      '  const cell = signal(1);',
      "  return isSignal(cell) + ':' + isSignal(5);",
      '}',
    ],
  ),
];

test('a carried member asking isSignal gets true for a signal and false for a plain value', async () => {
  const compiled = describeIr(irOfPackage(packageOf('wd-probe', LINES, ['TinyProbe'])), noValues);
  const [first] = componentOf(compiled, 'TinyProbe').examples;
  assert.ok(first, 'TinyProbe has an example');
  const html = await drawCopy(compiled, 'TinyProbe', first);
  assert.match(html, /<span class="wd-probe">true:false<\/span>/);
});
