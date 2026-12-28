// What a page's build takes for a Nuxt project, through real bundles that are run. The package `nuxt`
// is an invented one of a few lines.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { createEsbuildBundler } from '../../../src/render/adapters/esbuild-bundler.ts';
import { nuxtNames } from '../../../src/render/adapters/nuxt-names.ts';
import { vueNames } from '../../../src/render/adapters/vue-names.ts';
import type { BundleInput } from '../../../src/render/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { JSX_RUNTIME } from '../../helpers/draft/render.ts';
import { tempProject } from '../helpers/temp-project.ts';

const NUXT: Record<string, string> = {
  'node_modules/nuxt/package.json': '{ "name": "nuxt", "version": "4.1.0", "type": "module" }\n',
  'node_modules/nuxt/dist/app/nuxt.js': [
    "import { cardDefaults, spareSetting } from '#build/nuxt.config.mjs';",
    "import { place } from '#app/place';",
    'export const facts = () => ({',
    '  place, cardDefaults, spare: String(spareSetting), version: __NUXT_VERSION__,',
    '  client: import.meta.client, server: import.meta.server, dev: import.meta.dev,',
    '});',
    '',
  ].join('\n'),
  'node_modules/nuxt/dist/app/place.js': "export const place = 'in the package';\n",
};

/** The bundle of `app/page.ts` of a Nuxt project with `files`. */
async function bundled(files: Record<string, string>, more: Partial<BundleInput> = {}) {
  const project = tempProject(['vue'], { ...NUXT, ...files });
  const workingDir = join(project, 'work');
  mkdirSync(workingDir);
  const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
  try {
    const entry = { name: 'entry.tsx', source: "import '../app/page.ts';\n" };
    const page = await bundler.bundle({ workingDir, entry, alias: {}, project, ...more });
    assert.deepEqual(page.errors, []);
    return page.js;
  } finally {
    await bundler.dispose();
  }
}

/** What `app/page.ts` with the lines `page` logs when its bundle runs. */
async function logged(page: string[], files: Record<string, string> = {}): Promise<unknown> {
  const js = await bundled({ 'app/page.ts': page.join('\n'), ...files });
  const said: string[] = [];
  runInNewContext(js, { console: { log: (text: string) => said.push(text) } });
  return JSON.parse(said.join(''));
}

test("a setting of Nuxt's build is off, and the defaults of a function are an empty object", async () => {
  assert.deepEqual(
    await logged([
      "import { facts } from '#app/nuxt';",
      "import short from '#build/other';",
      "import long from '#build/other.mjs';",
      'console.log(JSON.stringify({ ...facts(), same: short === long }));',
    ]),
    {
      place: 'in the package',
      cardDefaults: {},
      spare: 'undefined',
      version: '4.1.0',
      client: true,
      server: false,
      dev: false,
      same: true,
    },
  );
});

test('a file the build wrote wins over the stand-in, with its ending or without', async () => {
  assert.deepEqual(
    await logged(
      [
        "import short from '#build/app.config';",
        "import long from '#build/app.config.mjs';",
        'console.log(JSON.stringify([short, long]));',
      ],
      { '.nuxt/app.config.mjs': "export default { title: 'Garden' };\n" },
    ),
    [{ title: 'Garden' }, { title: 'Garden' }],
  );
});

/** Names of the project, and one that leads nowhere: nothing asks for it. */
const TYPES = {
  '.nuxt/types/imports.d.ts': [
    'declare global {',
    "  const useSeeds: typeof import('../../app/composables/useSeeds').useSeeds",
    "  const useStorage: typeof import('../../node_modules/absent/server').useStorage",
    '}',
  ].join('\n'),
  '.nuxt/components.d.ts': "export const SeedMark: typeof import('../app/marks/Mark')['default']\n",
  'app/composables/useSeeds.ts': "export const useSeeds = () => ['kale', 'chard'];\n",
  'app/marks/Mark.ts': "export default 'a mark';\n",
};

test("the build's lists of names give what a file takes of them, and only that", async () => {
  assert.deepEqual(
    await logged(
      [
        "import { useSeeds } from '#imports';",
        "import { SeedMark } from '#components';",
        'console.log(JSON.stringify([useSeeds(), SeedMark]));',
      ],
      TYPES,
    ),
    [['kale', 'chard'], 'a mark'],
  );
});

test("a component's script takes a name of the list too, not its type file", async () => {
  const paths = { '#imports': ['./.nuxt/types/imports'] };
  const js = await bundled(
    {
      ...TYPES,
      'tsconfig.json': JSON.stringify({ compilerOptions: { paths } }),
      'app/page.ts': "import Row from './Row.vue';\nconsole.log(Row);\n",
      'app/Row.vue': [
        '<script setup lang="ts">',
        "import { useSeeds } from '#imports';",
        'const seeds = useSeeds();',
        '</script>',
        '<template><p>{{ seeds }}</p></template>',
        '',
      ].join('\n'),
    },
    { vue: 'own' },
  );
  assert.match(js, /"kale", "chard"/);
});

test('a project without Nuxt gets nothing of it', () => {
  const project = tempProject(['vue']);
  assert.deepEqual(nuxtNames(project), { alias: {}, plugins: [], define: {} });
  const { alias, plugins, define } = vueNames(project, undefined, undefined);
  assert.deepEqual(Object.keys(alias), ['kitvas-vue']);
  assert.deepEqual(
    plugins.map((one) => one.name),
    ['kitvas-vue', 'vue-router'],
  );
  assert.ok(!Object.keys(define).some((name) => /NUXT|import\.meta/.test(name)));
});
