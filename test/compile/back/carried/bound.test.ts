// An input bound to a value that holds nothing is given that nothing, as the framework gives it: the
// carried class and the copy's view hold it through the input's transform, not the class's default.
// An input not bound keeps the default. The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/**
 * A lid that draws its shut button while its flag input holds (true by default), and marks what its
 * class reads of that input.
 */
const LID = describeIr(
  irOfPackage(
    packageOf(
      'wd-lid',
      [
        "import { booleanAttribute, input } from '@tiny/core';",
        "import * as i0 from '@tiny/core';",
        declaration(
          'class TinyLid',
          'Component',
          [
            ...drawn(
              'wd-lid',
              '@if (shut()) {<button class="wd-lid-shut"></button>}<i class="wd-lid-mark" [attr.data-shut]="_shut()"></i>',
            ),
            'inputs: { shut: { classPropertyName: "shut", publicName: "shut", isSignal: true, isRequired: false, transformFunction: null } }',
          ],
          [
            'shut = input(true, { transform: booleanAttribute });',
            '_shut() {',
            '  const shut = this.shut();',
            '  return String(shut);',
            '}',
          ],
        ),
      ],
      ['TinyLid'],
    ),
  ),
  noValues,
);

async function lid(code: string): Promise<string> {
  const [first] = componentOf(LID, 'TinyLid').examples;
  assert.ok(first, 'TinyLid has an example');
  return drawCopy(LID, 'TinyLid', { ...first, code });
}

test('an input not bound keeps its default, in the class and in the view', async () => {
  const drawnLid = await lid('<TinyLid />');
  assert.match(drawnLid, /class="wd-lid-shut"/, drawnLid);
  assert.match(drawnLid, /data-shut="true"/, drawnLid);
});

// Failed while an input bound to nothing was skipped: the class kept its default of true, and the
// view's default drew the shut button the package never draws.
test('an input bound to nothing is given nothing, through its transform: the class reads false and the view draws no button', async () => {
  const drawnLid = await lid('<TinyLid shut={undefined} />');
  assert.doesNotMatch(drawnLid, /wd-lid-shut/, drawnLid);
  assert.match(drawnLid, /data-shut="false"/, drawnLid);
});
