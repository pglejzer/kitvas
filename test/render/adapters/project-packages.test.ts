// A kit made from a project outside the folder kitvas runs in: a draft's and a kit's own files find
// that project's packages, though Node's search from where they stand never meets them.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { after, test } from 'node:test';
import { createEsbuildBundler } from '../../../src/render/adapters/esbuild-bundler.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { JSX_RUNTIME } from '../../helpers/draft/render.ts';
import { tempProject } from '../helpers/temp-project.ts';

/** An installed package under `at` whose one module, `<name>/part`, is known only to its `exports`. */
const installed = (at: string, name: string, says: string): Record<string, string> => ({
  [`${at}node_modules/${name}/package.json`]: JSON.stringify({
    name,
    version: '1.0.0',
    type: 'module',
    exports: { './part': './dist/index.js' },
  }),
  [`${at}node_modules/${name}/dist/index.js`]: `export const part = '${says}';\n`,
});

const ENTRY = [
  "import { part as only } from 'only-there/part';",
  "import { part as both } from 'in-both/part';",
  'console.log(only, both);',
  '',
].join('\n');

/** A build of `source` in `workingDir` for a kit made from `project`. */
const input = (workingDir: string, project: string, source = ENTRY) => ({
  workingDir,
  entry: { name: 'entry.tsx', source },
  alias: {},
  project,
});

const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
after(() => bundler.dispose());

const outside = tempProject([], {
  ...installed('', 'only-there', 'only-of-project'),
  ...installed('', 'in-both', 'both-of-project'),
});

test('beside the project, a package comes from the project first', async () => {
  const work = tempProject([], {
    ...installed('', 'in-both', 'both-of-work'),
    ...installed('', 'only-here', 'only-of-work'),
  });
  const source = `${ENTRY}import { part as here } from 'only-here/part';\nconsole.log(here);\n`;
  const result = await bundler.bundle(input(work, outside, source));
  assert.deepEqual(result.errors, []);
  for (const text of ['only-of-project', 'both-of-project', 'only-of-work']) {
    assert.ok(result.js.includes(text), text);
  }
  assert.ok(!result.js.includes('both-of-work'));
});

test('inside the project, the package nearest to the file is taken, as Node does', async () => {
  const project = tempProject([], {
    ...installed('', 'only-there', 'only-of-project'),
    ...installed('', 'in-both', 'both-of-project'),
    ...installed('work/', 'in-both', 'both-of-work'),
  });
  const result = await bundler.bundle(input(join(project, 'work'), project));
  assert.deepEqual(result.errors, []);
  assert.ok(result.js.includes('both-of-work'));
  assert.ok(!result.js.includes('both-of-project'));
});

test("a draft part leaves the project's packages to the vendor part", async () => {
  const work = tempProject([]);
  const own = join(work, 'src');
  mkdirSync(own);
  const part = await bundler.draftPart({ ...input(work, outside), own, icons: null });
  assert.deepEqual(part.errors, []);
  assert.deepEqual(part.outside.map((file) => basename(file)).sort(), ['index.js', 'index.js']);
  assert.ok(!part.js.includes('only-of-project'));
});
