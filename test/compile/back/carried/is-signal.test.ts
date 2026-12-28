// What a carried class asks of the framework's values: `isSignal`, true for a signal the runtime
// made and false for a plain value; a signal's own node, whose version tells an input that was given
// from one left alone; and an output's stream. The package and its names are invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

const LINES = [
  "import * as i0 from '@tiny/core';",
  "import { EventEmitter, input, isSignal, signal } from '@tiny/core';",
  "import { SIGNAL } from '@tiny/core/primitives';",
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
  declaration(
    'class TinyAsk',
    'Component',
    [
      ...drawn('wd-ask', '<b>{{ _given() }}</b><i>{{ _stream() }}</i>'),
      'inputs: { size: { classPropertyName: "size", publicName: "size", isSignal: true, isRequired: false, transformFunction: null } }',
    ],
    [
      'size = input();',
      'out = new EventEmitter();',
      '_given() {',
      "  return this.size[SIGNAL].version > 0 ? 'given' : 'left';",
      '}',
      '_stream() {',
      '  return typeof this.out.asObservable().subscribe;',
      '}',
    ],
  ),
];

const compiled = describeIr(
  irOfPackage(packageOf('wd-probe', LINES, ['TinyProbe', 'TinyAsk'])),
  noValues,
);

test('a carried member asking isSignal gets true for a signal and false for a plain value', async () => {
  const [first] = componentOf(compiled, 'TinyProbe').examples;
  assert.ok(first, 'TinyProbe has an example');
  const html = await drawCopy(compiled, 'TinyProbe', first);
  assert.match(html, /<span class="wd-probe">true:false<\/span>/);
});

for (const [code, given] of [
  ['<TinyAsk />', 'left'],
  ['<TinyAsk size="4" />', 'given'],
] as const)
  test(`a carried member reads on the node of a signal input that it was ${given}, and takes an output as a stream`, async () => {
    const [first] = componentOf(compiled, 'TinyAsk').examples;
    assert.ok(first, 'TinyAsk has an example');
    const html = await drawCopy(compiled, 'TinyAsk', { ...first, code });
    // Failed while the framework's key of a node was another than the runtime's, so the read threw,
    // and while an output had no asObservable: the class heard none of its own events.
    assert.match(html, new RegExp(`<b>${given}</b><i>function</i>`), html);
  });
