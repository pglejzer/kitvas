// The bundler's session: a page built again and again in one kept build, with the bytes a build of its
// own gives.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { createEsbuildBundler } from '../../../src/render/adapters/esbuild-bundler.ts';
import { createSassPipeline } from '../../../src/render/adapters/sass-pipeline.ts';
import type { BundleInput } from '../../../src/render/index.ts';
import { loadDep, PLUGIN_ROOT, resolveDep } from '../../../src/shared/index.ts';
import { JSX_RUNTIME } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { tempProject, writeFile } from '../helpers/temp-project.ts';

/** `first`: folders whose packages the bundler finds before kitvas's own. */
function tools(first: string[] = []) {
  const styles = createSassPipeline({ roots: [PLUGIN_ROOT] });
  const bundler = createEsbuildBundler({
    roots: [...first, PLUGIN_ROOT],
    jsxRuntime: JSX_RUNTIME,
    scss: styles.compileFile,
  });
  const close = async (): Promise<void> => {
    await bundler.dispose();
    await styles.dispose();
  };
  return { bundler, close };
}

/** A kit of one module with a sheet, which a page's entry takes as `@kit`. */
const KIT: Record<string, string> = {
  'work/kit.ts': "import './kit.scss';\nexport const word = 'first';\n",
  'work/kit.scss': '$pad: 4px;\n.kit {\n  padding: $pad;\n}\n',
};

const kitPage = (project: string, source: string): BundleInput => ({
  workingDir: join(project, 'work'),
  entry: { name: 'entry.tsx', source },
  alias: { '@kit': join(project, 'work', 'kit.ts') },
});

/** The entry of a page that shows the kit's word and `text`. */
const showing = (text: string): string =>
  `import { word } from '@kit';\nconsole.log(<p title="${text}">{word}</p>);\n`;

const BROKEN = 'console.log(<p>;\n';

test('a session gives the bytes of a build of its own after the entry or a file of the kit changed', async () => {
  const project = tempProject([], KIT);
  const { bundler, close } = tools();
  const session = bundler.session();
  /** The session's script and CSS of a page, held to those of a build of its own. */
  const built = async (source: string): Promise<string> => {
    const page = kitPage(project, source);
    const output = await session.bundle(page);
    assert.deepEqual(output, await bundler.bundle(page));
    return `${output.js}${output.css}`;
  };
  try {
    assert.match(await built(showing('one')), /padding: 4px/);
    // The entry alone.
    assert.match(await built(showing('two')), /two/);
    // A module of the kit, then its sheet, with the entry as it was.
    writeFile(project, 'work/kit.ts', "import './kit.scss';\nexport const word = 'second';\n");
    assert.match(await built(showing('two')), /second/);
    writeFile(project, 'work/kit.scss', '.kit {\n  padding: 12px;\n}\n');
    assert.match(await built(showing('two')), /padding: 12px/);
    // A bundle that fails says what a build of its own says, and the next one is whole.
    assert.equal(await built(BROKEN), '');
    assert.match(await built(showing('three')), /three/);
  } finally {
    await session.close();
    await close();
  }
});

/** A folder whose esbuild is kitvas's own and keeps the name of each call that builds in `calls`. */
async function countedEsbuild(): Promise<{ root: string; calls: string[] }> {
  const root = tempDir();
  const real = JSON.stringify(resolveDep('esbuild', [PLUGIN_ROOT]));
  writeFile(
    root,
    'node_modules/esbuild/package.json',
    '{ "name": "esbuild", "main": "index.js" }\n',
  );
  writeFile(
    root,
    'node_modules/esbuild/index.js',
    [
      `const real = require(${real});`,
      'const calls = [];',
      'const counted = (name, run) => (...args) => {',
      '  calls.push(name);',
      '  return run(...args);',
      '};',
      'module.exports = {',
      '  ...real,',
      '  calls,',
      "  build: counted('build', real.build),",
      "  context: counted('context', async (options) => {",
      '    const context = await real.context(options);',
      '    return {',
      "      rebuild: counted('rebuild', () => context.rebuild()),",
      "      dispose: counted('dispose', () => context.dispose()),",
      '    };',
      '  }),',
      '};',
      '',
    ].join('\n'),
  );
  const { calls } = await loadDep<{ calls: string[] }>('esbuild', [root]);
  return { root, calls };
}

test('a session builds in one kept build, through a bundle that failed, and closes it', async () => {
  const project = tempProject([], KIT);
  const { root, calls } = await countedEsbuild();
  const { bundler, close } = tools([root]);
  try {
    const session = bundler.session();
    assert.deepEqual((await session.bundle(kitPage(project, showing('one')))).errors, []);
    assert.equal((await session.bundle(kitPage(project, BROKEN))).js, '');
    assert.deepEqual((await session.bundle(kitPage(project, showing('three')))).errors, []);
    await session.close();
    assert.deepEqual(calls, ['context', 'rebuild', 'rebuild', 'rebuild', 'dispose']);
    // A bundle outside a session is one build of its own.
    calls.length = 0;
    await bundler.bundle(kitPage(project, showing('one')));
    assert.deepEqual(calls, ['build']);
  } finally {
    await close();
  }
});

test('a session finds out once that a package is missing, and the next missing one when it comes', async () => {
  const lib = (name: string, missing: string): Record<string, string> => ({
    [`work/node_modules/${name}/package.json`]: `{ "name": "${name}", "main": "index.js" }\n`,
    [`work/node_modules/${name}/index.js`]: `import dep from '${missing}';\nexport const read = () => dep.x;\n`,
  });
  const project = tempProject([], {
    ...KIT,
    ...lib('lib-a', 'not-there'),
    ...lib('lib-b', 'nor-there'),
  });
  const { root, calls } = await countedEsbuild();
  const { bundler, close } = tools([root]);
  const session = bundler.session();
  /** How many times the session built for one bundle, held to the bytes of a build of its own. */
  const builds = async (name: string, text: string): Promise<number> => {
    const page = kitPage(
      project,
      `import { read } from '${name}';\nconsole.log(read, '${text}');\n`,
    );
    calls.length = 0;
    const output = await session.bundle(page);
    const count = calls.filter((call) => call === 'rebuild').length;
    assert.deepEqual(output.errors, []);
    assert.deepEqual(output, await bundler.bundle(page));
    return count;
  };
  try {
    assert.equal(await builds('lib-a', 'one'), 2);
    assert.equal(await builds('lib-a', 'two'), 1);
    assert.equal(await builds('lib-b', 'three'), 2);
    assert.equal(await builds('lib-a', 'four'), 1);
  } finally {
    await session.close();
    await close();
  }
});
