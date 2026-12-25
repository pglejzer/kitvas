// An input with a transform holds what the transform makes of the value it is given: the class reads
// it so, in its members and in what its changes hook is told, and so does the copy's own view,
// whichever way the declaration writes the transform and whichever class of the chain declares it.
// Drawn in a real page; skips when this machine has no browser. The package, the classes and their
// names are invented.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { BrowserSession } from '../../../../../src/checks/ports/browser.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { NO_BROWSER, openSession } from '../../../../checks/adapters/site.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { drawLive, stopDrawing } from '../../../helpers/parity.ts';

let session: BrowserSession | undefined;
before(async () => {
  session = await openSession();
});
after(async () => {
  await session?.close();
  await stopDrawing();
});

/** A gauge that tells what its class holds of its inputs, and whose view draws two of them. */
const COMPILED = describeIr(
  irOfPackage(
    packageOf(
      'wd-gauge',
      [
        "import * as i0 from '@tiny/core';",
        "import { booleanAttribute, numberAttribute } from '@tiny/core';",
        "const toLength = (value) => (typeof value === 'number' ? value + 'px' : value);",
        declaration(
          'class TinyGaugeBase',
          'Directive',
          [
            'selector: "[wd-gauge-base]"',
            'inputs: { locked: ["wdLocked", "locked", booleanAttribute], label: "label" }',
          ],
          ['locked = false;', "label = '';"],
        ),
        declaration(
          'class TinyGauge extends TinyGaugeBase',
          'Component',
          [
            ...drawn(
              'wd-gauge',
              '<b [attr.data-held]="_held()" [attr.data-told]="_told()"></b><i [attr.data-wide]="wide" [attr.data-size]="size + 1"></i>',
            ),
            'usesInheritance: true',
            'inputs: { size: ["size", "size", (value) => numberAttribute(value, 0)], wide: { classPropertyName: "wide", publicName: "wide", isSignal: false, isRequired: false, transformFunction: toLength } }',
          ],
          [
            'size = 0;',
            "wide = '';",
            '_changes = [];',
            'ngOnChanges(changes) {',
            '  this._changes.push(changes.size.previousValue, changes.size.currentValue);',
            '}',
            '_held() {',
            '  const held = [this.locked, this.size, this.wide, this.label];',
            '  return JSON.stringify(held);',
            '}',
            '_told() {',
            '  const told = this._changes;',
            '  return JSON.stringify(told);',
            '}',
          ],
        ),
      ],
      ['TinyGaugeBase', 'TinyGauge'],
    ),
  ),
  noValues,
);

test('a class reads each input as its transform makes it, one a base class declares too, and so does its view', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const [first] = componentOf(COMPILED, 'TinyGauge').examples;
  assert.ok(first, 'TinyGauge has an example');
  // What a page of plain script may give: the texts of attributes, where the types ask for more.
  const given = '{...({ locked: "", size: "3", wide: 8, label: "" } as object)}';
  const html = await drawLive(session, COMPILED, 'TinyGauge', {
    ...first,
    code: `<TinyGauge ${given} />`,
  });
  const text = html.replaceAll('&quot;', () => '"');
  // Failed before: the class held the values as given, `["","3",8,""]`.
  assert.ok(text.includes('data-held="[true,3,"8px",""]"'), html);
  assert.ok(text.includes('data-told="[null,3]"'), html);
  // Failed before: the view drew 8, and 31.
  assert.match(html, /<i [^>]*data-wide="8px"/, html);
  assert.match(html, /<i [^>]*data-size="4"/, html);
});
