// `nuxt()` of `kitvas-nuxt`, bundled over an invented Nuxt and router of a few lines and run.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';
import { createEsbuildBundler } from '../../../src/render/adapters/esbuild-bundler.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { JSX_RUNTIME } from '../../helpers/draft/render.ts';
import { tempProject } from '../../render/helpers/temp-project.ts';

const FILES: Record<string, string> = {
  'node_modules/nuxt/package.json': '{ "name": "nuxt", "version": "4.1.0", "type": "module" }\n',
  // As Nuxt's own, it refuses a second app that does not replace the first.
  'node_modules/nuxt/dist/app/nuxt.js': `
let current;
const context = {
  set(nuxtApp, replace) {
    if (current && current !== nuxtApp && !replace) throw new Error('Context conflict');
    current = nuxtApp;
  },
};
export const getNuxtAppCtx = () => context;
export function createNuxtApp({ vueApp }) {
  const nuxtApp = {
    config: globalThis.__NUXT__.config,
    provide(name, value) { nuxtApp['$' + name] = value; },
    runWithContext(run) { context.set(nuxtApp); return run(); },
  };
  vueApp.nuxt = nuxtApp;
  return nuxtApp;
}
`,
  'node_modules/vue-router/package.json':
    '{ "name": "vue-router", "type": "module", "main": "index.js" }\n',
  'node_modules/vue-router/index.js': `
export const createMemoryHistory = () => 'memory';
export const createRouter = () => {
  const currentRoute = { value: { path: '', query: {} } };
  return {
    currentRoute,
    install(app) { app.routed = true; },
    async replace(path) { currentRoute.value = { path, query: {} }; },
  };
};
`,
};

const PAGE = `
import { nuxt } from 'kitvas-nuxt';

const club = (nuxtApp) => ({ provide: { club: nuxtApp.config.public.name } });
const broken = () => { throw new Error('no club'); };
const late = async () => ({ provide: { late: 'later' } });
const lateBroken = async () => { throw new Error('no answer'); };
const last = () => ({ provide: { last: true } });

const use = nuxt({ config: { name: 'Fernhill' }, plugins: [club, broken, late, lateBroken, last] });
globalThis.make = () => {
  const app = { use(plugin) { plugin.install(app); } };
  use(app);
  return app;
};
`;

type Made = {
  routed: boolean;
  nuxt: {
    $club: string;
    $late?: string;
    $last: boolean;
    $router: { replace(path: string): Promise<void> };
    _route: { path: string };
  };
};
type Page = { make(): Made; console: { error(error: unknown): void } };

/** The page after its bundle ran, and what it told of errors. */
async function opened(): Promise<{ page: Page; told: string[] }> {
  const project = tempProject(['vue'], FILES);
  const workingDir = join(project, 'work');
  mkdirSync(workingDir);
  const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
  try {
    const entry = { name: 'entry.tsx', source: PAGE };
    const { js, errors } = await bundler.bundle({ workingDir, entry, alias: {}, project });
    assert.deepEqual(errors, []);
    const told: string[] = [];
    const page: Page = {
      make: () => assert.fail('the page made nothing'),
      console: { error: (error) => told.push(String(error)) },
    };
    runInNewContext(js, page);
    return { page, told };
  } finally {
    await bundler.dispose();
  }
}

test('what a plugin answers at once is there at the first draw, and one that throws leaves the others', async () => {
  const { page, told } = await opened();
  const { nuxt, routed } = page.make();
  assert.equal(routed, true);
  assert.deepEqual([nuxt.$club, nuxt.$last, nuxt.$late], ['Fernhill', true, undefined]);
  assert.deepEqual(told, ['Error: no club']);
  await setImmediate();
  assert.equal(nuxt.$late, 'later');
  assert.deepEqual(told, ['Error: no club', 'Error: no answer']);
});

test('each application has a Nuxt app of its own, whose route follows its router', async () => {
  const { page } = await opened();
  const [first, second] = [page.make().nuxt, page.make().nuxt];
  assert.notEqual(first, second);
  assert.deepEqual([first.$club, second.$club], ['Fernhill', 'Fernhill']);
  assert.deepEqual(Object.keys(first._route), ['path', 'query']);
  assert.equal(first._route.path, '/');
  await first.$router.replace('/seeds');
  assert.deepEqual([first._route.path, second._route.path], ['/seeds', '/']);
});
