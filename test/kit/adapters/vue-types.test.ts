// `kitvas-vue`, as the type reader and the types check of a draft see it: a kit's file that hands a
// Vue component over is a React component with that component's props.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { createTscChecker } from '../../../src/checks/adapters/tsc-checker.ts';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempProject } from '../../render/helpers/temp-project.ts';

const project = tempProject(['vue'], {
  'kit/Plate.tsx': [
    "import { onReact } from 'kitvas-vue';",
    "import { defineComponent } from 'vue';",
    '',
    'const Own = defineComponent({ props: { label: { type: String, required: true } } });',
    'export const Plate = onReact(Own);',
    '',
  ].join('\n'),
  'work/src/tsx/index.tsx': [
    "import { Plate } from '@kit';",
    '',
    'export const right = <Plate label="Lunch" />;',
    'export const wrong = <Plate label={3} />;',
    '',
  ].join('\n'),
});

test("the type reader reads a Vue component's props through kitvas-vue", async () => {
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports, missing } = await read({ kind: 'repo', modules: ['kit/Plate.tsx'] });
  assert.deepEqual(missing, []);
  const plate = exports.find((entry) => entry.name === 'Plate');
  assert.equal(plate?.component, true);
  const label = plate?.signatures.at(-1)?.find((prop) => prop.name === 'label');
  assert.deepEqual(label?.type.kinds, ['string']);
  // React's props of a field's state are none of a component that declares none.
  const state = ['checked', 'defaultChecked', 'defaultValue', 'onChange', 'value'];
  assert.deepEqual(
    plate?.signatures.at(-1)?.filter((prop) => state.includes(prop.name)),
    [],
  );
});

test("a draft's types check holds a Vue component's props through kitvas-vue", async () => {
  const workingDir = join(project, 'work');
  const messages = await createTscChecker({ roots: [PLUGIN_ROOT] }).check({
    workingDir,
    entry: join(workingDir, 'src', 'tsx', 'index.tsx'),
    kitEntry: join(project, 'kit', 'Plate.tsx'),
    project,
  });
  // The kit's file has no error, and only the number given for a text is refused.
  assert.deepEqual(
    messages.map((message) => [message.file, message.line]),
    [['src/tsx/index.tsx', 4]],
  );
});
