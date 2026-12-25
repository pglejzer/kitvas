// `kit compile` of a kit with a component its source passes on from another package: the compile
// lists that package, and the trial offers one of its components as a helper only when the kept
// example imports it. The packages and the names are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../src/compile/index.ts';
import { createProjectFiles } from '../../../../src/kit/adapters/project-files.ts';
import { compileDescribedKit } from '../../../../src/kit/app/compile-described.ts';
import type { DrawExamples, DrawnExample } from '../../../../src/kit/ports/draw.ts';
import { writeText } from '../../helpers/project-kit.ts';
import { compileDeps, fakeCompiler, KIT_ID, kitText, writeKitFile } from '../fixtures.ts';
import {
  describedOf,
  drawing,
  examplesOf,
  npmProject,
  PACKAGE_NAME,
  type Page,
  piece,
  trial,
} from './trial-fixtures.ts';

const DIAL: DescribedComponent = {
  ...piece('Dial', 'Dial'),
  import: { from: 'dial-pack', name: 'Dial' },
};
const TIP: DescribedComponent = { ...piece('GaugeTip', 'Gauge tip'), outer: [DIAL] };
const DESCRIBED = describedOf([TIP]);

const DIAL_HELPER = {
  name: 'Dial',
  import: { from: 'dial-pack', name: 'Dial' },
  kind: 'component',
  description: 'Dial of the test package.',
};

type Written = { helpers: unknown[]; runtime: { packages: unknown[] } };

const written = (project: string): Written => JSON.parse(kitText(project, 'kit.json')) as Written;

/** A project whose kit holds the passed-on part, with the other package installed, compiled. */
async function compiled(): Promise<string> {
  const project = npmProject([TIP]);
  writeText(
    join(project, 'node_modules', 'dial-pack', 'package.json'),
    JSON.stringify({ name: 'dial-pack', version: '2.4.0' }),
  );
  await compileDescribedKit(
    {
      ...compileDeps(project, { ...fakeCompiler(), describe: () => Promise.resolve(DESCRIBED) }),
      projectFiles: createProjectFiles,
      bundler: { exportNames: () => Promise.resolve({ names: ['GaugeTip'], errors: [] }) },
      root: () => Promise.resolve(undefined),
    },
    KIT_ID,
    undefined,
  );
  return project;
}

/** A page that shows and lands no mark and no content. */
const NOTHING: Partial<DrawnExample> = { tags: {}, content: false };

test('the compile lists the package a part is passed on from, and offers none of its components', async () => {
  const project = await compiled();
  assert.deepEqual(written(project).helpers, []);
  assert.deepEqual(
    written(project).runtime.packages.filter((one) => JSON.stringify(one).includes('dial-pack')),
    [{ name: 'dial-pack', version: '2.4.0' }],
  );
});

test('a part that draws only inside an outer component keeps that example, and the kit offers that component', async () => {
  const project = await compiled();
  const draw = ({ code }: Page) => (code.startsWith('<Dial>') ? {} : NOTHING);
  const report = await trial(project, DESCRIBED, drawing(draw).draw);
  assert.deepEqual(report.open, []);
  assert.deepEqual(
    examplesOf(project, 'GaugeTip').map((one) => [one.code, one.imports]),
    [['<Dial><GaugeTip>Gauge tip</GaugeTip></Dial>', ['Dial', 'GaugeTip']]],
  );
  assert.deepEqual(written(project).helpers, [DIAL_HELPER]);
  const entry = kitText(project, 'generated/kit.ts');
  assert.ok(entry.includes('export { Dial } from "dial-pack";'), entry);
});

test('a part that draws in no outer component leaves the kit offering none', async () => {
  const project = await compiled();
  const report = await trial(project, DESCRIBED, drawing(() => NOTHING).draw);
  assert.deepEqual(report.open, ['GaugeTip']);
  assert.deepEqual(written(project).helpers, []);
});

// Kept before, shown or not: a package may have such a function for each component.
test('a call tried to show a component is offered only when the kept example makes it', async () => {
  const notices: DescribedComponent = {
    ...piece('Notices', 'Notices'),
    pushes: [{ of: '', path: ['notify'], argument: 'words' }],
  };
  const helper = {
    name: 'notify',
    import: { from: PACKAGE_NAME, name: 'notify' },
    kind: 'function' as const,
    description: 'notify',
  };
  const offered = async (shows: boolean, helpers = [helper]): Promise<unknown[]> => {
    const project = npmProject([notices]);
    writeKitFile(project, 'kit.json', JSON.stringify({ ...written(project), helpers }));
    const draw = ({ code }: Page) => (shows && code.includes('notify(') ? {} : NOTHING);
    await trial(project, { ...describedOf([notices]), helpers: [helper] }, drawing(draw).draw);
    return written(project).helpers;
  };
  assert.deepEqual(await offered(true), [helper]);
  assert.deepEqual(await offered(false), []);
  // A compile with names starts from a kit whose last compile took the call out.
  assert.deepEqual(await offered(true, []), [helper]);
  assert.deepEqual(await offered(false, []), []);
});

test('without a browser kit.json stays as the compile wrote it', async () => {
  const project = await compiled();
  const before = kitText(project, 'kit.json');
  const none: DrawExamples = () => Promise.resolve(undefined);
  await trial(project, DESCRIBED, none);
  assert.equal(kitText(project, 'kit.json'), before);
});
