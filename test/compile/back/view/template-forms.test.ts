// The copy draws what the package draws at rest for two template forms: an outlet with a context
// whose template is a value the class is given draws nothing while that value is empty, and a
// container of a column's definition draws nothing where it stands. The package is invented
// (`fixtures/template-forms.ts`).

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { FORMS } from '../../fixtures/template-forms.ts';
import { irOfPackage } from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

const COMPILED = describeIr(irOfPackage(FORMS), noValues);

/** The view of `name` and its copy drawn from `code`, which uses only that component. */
async function copyOf(name: string, code: string): Promise<{ view: string; copy: string }> {
  const [first] = componentOf(COMPILED, name).examples;
  assert.ok(first, `${name} has an example`);
  const view = COMPILED.files.find((file) => file.path === `components/${name}.tsx`)?.text ?? '';
  return { view, copy: await drawCopy(COMPILED, name, { ...first, code, imports: [name] }) };
}

test('an outlet with a context whose template is an empty value the class is given draws nothing', async () => {
  const { view, copy } = await copyOf('TinyStepHead', '<TinyStepHead />');
  assert.doesNotMatch(view, /not read/);
  assert.match(
    copy,
    /<span class="wd-step-head__icon"><\/span><span class="wd-step-head__label"><\/span>/,
    copy,
  );
});

test("a container of a column's definition draws nothing where it stands", async () => {
  const { view, copy } = await copyOf('TinyTextColumn', '<TinyTextColumn heading="Name" />');
  assert.doesNotMatch(view, /not read/);
  assert.doesNotMatch(copy, /<t[hd]\b|Name/, copy);
});
