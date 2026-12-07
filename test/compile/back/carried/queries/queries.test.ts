// A template the copy's user gives as a prop fills the content query of its class that asks for
// that template by its reference name: what the class's code works out from the query sees it; so
// does one a view writes by that name inside the nested component's element. The package is invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Drawn } from '../../../../../src/compile/domain/back/measured.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../../helpers/parity.ts';

after(stopDrawing);

/**
 * A gauge that draws a default label unless a template named `label` is given, which it draws at
 * an outlet: whether to draw the default is worked out from its content query of that template.
 */
const GAUGES = packageOf(
  '@tiny/gauges',
  [
    "import * as i0 from '@tiny/core';",
    "import { computed, contentChild } from '@tiny/core';",
    declaration(
      'class TinyGauge',
      'Component',
      [
        ...drawn(
          'wd-gauge',
          '@if (showDefault()) {<span class="wd-gauge-default">Default</span>}<ng-container *ngTemplateOutlet="labelTemplate()"></ng-container>',
        ),
        'queries: [{ propertyName: "labelTemplate", first: true, predicate: ["label"], isSignal: true }]',
      ],
      [
        'labelTemplate = contentChild("label");',
        'showDefault = computed(() => !this.labelTemplate());',
      ],
    ),
    // A dial whose own view gives the gauge its label as a named template inside the gauge's element.
    declaration(
      'class TinyDial',
      'Component',
      drawn(
        'wd-dial',
        '<wd-gauge><ng-template #label><b class="wd-dial-label">Dial</b></ng-template></wd-gauge>',
      ),
      [],
    ),
  ],
  ['TinyGauge', 'TinyDial'],
);

/** What the package's own render held: it drew the default, given no template. */
const atRest = (name: string): Drawn | undefined =>
  name === 'TinyGauge'
    ? {
        html: '<wd-gauge><span class="wd-gauge-default">Default</span></wd-gauge>\n',
        values: { showDefault: true },
      }
    : undefined;

const COMPILED = describeIr(irOfPackage(GAUGES), noValues, atRest);

async function gaugeWith(props: string): Promise<string> {
  const [first] = componentOf(COMPILED, 'TinyGauge').examples;
  assert.ok(first, 'TinyGauge has an example');
  return drawCopy(COMPILED, 'TinyGauge', {
    ...first,
    code: `<TinyGauge ${props} />`,
    imports: ['TinyGauge'],
  });
}

// Failed while the template given as a prop never reached the class's query: the class's code
// could not read the query, so the copy drew the default the package drew with no template, beside
// the template it was given.
test('a template given as a prop fills the content query that asks for it: the class sees it and the copy draws no default', async () => {
  const gauge = await gaugeWith('labelTemplate={<b className="wd-own">Own</b>}');
  assert.match(gauge, /<b class="wd-own">Own<\/b>/, gauge);
  assert.doesNotMatch(gauge, /wd-gauge-default/, gauge);
});

test('given no template, the copy draws the default as the package did', async () => {
  assert.match(await gaugeWith(''), /<span class="wd-gauge-default">Default<\/span>/);
});

// Failed while a named template a view writes inside a nested component's element was dropped: the
// nested copy was given nothing, so it drew its default (as a panel drew empty, with nothing to show).
test("a named template a view writes inside a nested component's element is given to the slot that takes a template by that name", async () => {
  const [first] = componentOf(COMPILED, 'TinyDial').examples;
  assert.ok(first, 'TinyDial has an example');
  const dial = await drawCopy(COMPILED, 'TinyDial', {
    ...first,
    code: '<TinyDial />',
    imports: ['TinyDial'],
  });
  assert.match(dial, /<b class="wd-dial-label">Dial<\/b>/, dial);
  assert.doesNotMatch(dial, /wd-gauge-default/, dial);
});
