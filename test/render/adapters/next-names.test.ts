// What a page's build takes for the modules of Next.js, through a real bundle that is run. The
// package `next` is an invented one of a few lines, whose hooks fail as Next's do without its root.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { createEsbuildBundler } from '../../../src/render/adapters/esbuild-bundler.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { JSX_RUNTIME } from '../../helpers/draft/render.ts';
import { tempProject } from '../helpers/temp-project.ts';

const NEXT: Record<string, string> = {
  'node_modules/next/package.json': '{ "name": "next" }\n',
  'node_modules/next/navigation.js': [
    "exports.useRouter = () => { throw new Error('no root'); };",
    "exports.notFound = () => 'its own';",
    '',
  ].join('\n'),
  'node_modules/next/router.js': [
    "exports.useRouter = () => { throw new Error('no root'); };",
    "exports.makePublicRouterInstance = () => 'its own';",
    '',
  ].join('\n'),
  'node_modules/next/font/google.js': '',
  'node_modules/next/font/local.js': '',
  // A package of the project that asks by `require`, with the file's ending.
  'node_modules/lib/package.json': '{ "name": "lib", "main": "index.js" }\n',
  'node_modules/lib/index.js': "exports.router = require('next/navigation.js').useRouter;\n",
};

/** What a page with these lines logs when its bundle runs. */
async function logged(page: string[]): Promise<unknown> {
  const project = tempProject(['react', 'react-dom'], NEXT);
  const workingDir = join(project, 'work');
  mkdirSync(workingDir);
  const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
  try {
    const entry = { name: 'entry.tsx', source: page.join('\n') };
    const { js, errors } = await bundler.bundle({ workingDir, entry, alias: {}, project });
    assert.deepEqual(errors, []);
    const said: string[] = [];
    runInNewContext(js, { URL, console: { log: (text: string) => said.push(text) } });
    return JSON.parse(said.join(''));
  } finally {
    await bundler.dispose();
  }
}

test("the router is kitvas's, for a package too, and every other name is Next's own", async () => {
  assert.deepEqual(
    await logged([
      "import { notFound, useRouter } from 'next/navigation';",
      "import Router, { makePublicRouterInstance } from 'next/router';",
      "import { router } from 'lib';",
      'const same = useRouter() === Router && router() === Router;',
      'console.log(JSON.stringify([same, notFound(), makePublicRouterInstance()]));',
    ]),
    [true, 'its own', 'its own'],
  );
});

test("a font has no class and no file, and a Google one keeps its family's name", async () => {
  assert.deepEqual(
    await logged([
      "import { Roboto_Mono } from 'next/font/google';",
      "import local from 'next/font/local';",
      "console.log(JSON.stringify([Roboto_Mono({ subsets: ['latin'] }), local({ src: './a.woff2' })]));",
    ]),
    [
      { className: '', variable: '', style: { fontFamily: 'Roboto Mono' } },
      { className: '', variable: '', style: {} },
    ],
  );
});
