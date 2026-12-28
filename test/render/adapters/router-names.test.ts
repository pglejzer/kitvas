// What a page's build takes for the routers of React, through real bundles that are run. The routers
// are invented ones of a few lines, whose hooks fail as the real ones do with no root around them.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { createEsbuildBundler } from '../../../src/render/adapters/esbuild-bundler.ts';
import { createNodeBuildFs } from '../../../src/render/adapters/node-build-fs.ts';
import { mountProviders } from '../../../src/render/app/project-kit.ts';
import { providerSource } from '../../../src/render/domain/provider-source.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { acmeLoaded } from '../../checks/verify/support.ts';
import { JSX_RUNTIME } from '../../helpers/draft/render.ts';
import { tempProject } from '../helpers/temp-project.ts';

const lines = (...text: string[]): string => `${text.join('\n')}\n`;

/** A context whose hook throws with nothing around it, as each router has. */
const PLACE = lines(
  "import { createContext, createElement, useContext } from 'react';",
  'const Place = createContext(null);',
  'export const useLocation = () => {',
  '  const place = useContext(Place);',
  "  if (place === null) throw new Error('no root');",
  '  return place;',
  '};',
);

const REACT_ROUTER = lines(
  PLACE,
  'const Around = createContext({ matches: [] });',
  'export { Place as UNSAFE_LocationContext, Around as UNSAFE_RouteContext };',
  'export const useRouteError = () => useContext(Around).error;',
  'export const createMemoryRouter = ([route]) => ({ ...route, pathname: route.at ?? "/" });',
  'export const RouterProvider = ({ router }) => {',
  "  if (useContext(Place) !== null) throw new Error('a router inside a router');",
  '  return createElement(Place.Provider, { value: router }, router.element);',
  '};',
);

const FILES: Record<string, string> = {
  'node_modules/react-router/package.json':
    '{ "name": "react-router", "type": "module", "exports": { ".": "./index.js", "./dom": "./dom.js" } }',
  'node_modules/react-router/index.js': REACT_ROUTER,
  'node_modules/react-router/dom.js': "export { RouterProvider } from './index.js';\n",
  'node_modules/@tanstack/react-router/package.json':
    '{ "name": "@tanstack/react-router", "type": "module", "main": "index.js" }',
  'node_modules/@tanstack/react-router/index.js': lines(
    PLACE,
    'export const createRootRoute = () => ({});',
    'export const createMemoryHistory = () => ({ subscribe() {} });',
    'export const createRouter = () => ({ pathname: "/", search: { a: 1 }, load() {} });',
    'export const RouterContextProvider = ({ router, children }) =>',
    '  createElement(Place.Provider, { value: router }, children);',
    'const read = (read) => {',
    "  if (read.shouldThrow !== false) throw new Error('in no route');",
    '};',
    'export { read as useParams, read as useSearch };',
  ),
  'node_modules/gatsby/package.json': '{ "name": "gatsby", "main": "index.js" }',
  'node_modules/gatsby/index.js': "import './what-its-build-writes.js';\n",
  'node_modules/gatsby-link/package.json':
    '{ "name": "gatsby-link", "type": "module", "main": "index.js" }',
  'node_modules/gatsby-link/index.js': "export const Link = () => 'its own link';\n",
  'node_modules/@gatsbyjs/reach-router/package.json':
    '{ "name": "@gatsbyjs/reach-router", "type": "module", "main": "index.js" }',
  'node_modules/@gatsbyjs/reach-router/index.js': lines(
    PLACE,
    'export const createMemorySource = (pathname) => ({ pathname });',
    'export const createHistory = (source) => ({ ...source, navigate() {} });',
    'export const LocationProvider = ({ history, children }) =>',
    '  createElement(Place.Provider, { value: history }, children);',
  ),
};

/** A kit with no provider of its own, learned in `project`. */
const kitOf = (project: string) => ({
  ...acmeLoaded((json) => {
    (json.runtime as Record<string, unknown>).providers = [];
  }),
  project,
});

/** The markup of `<Shown />`, which the lines `page` declare, in the providers of the project's kit. */
async function drawn(page: string[]): Promise<string> {
  const project = tempProject(['react', 'react-dom'], FILES);
  const workingDir = join(project, 'work');
  mkdirSync(workingDir);
  const { imports, open, close } = providerSource(
    mountProviders(createNodeBuildFs(), kitOf(project)),
  );
  const source = lines(
    "import { renderToStaticMarkup } from 'react-dom/server.browser';",
    ...imports,
    ...page,
    `console.log(renderToStaticMarkup(${open}<Shown />${close}));`,
  );
  const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
  try {
    const entry = { name: 'entry.tsx', source };
    const { js, errors } = await bundler.bundle({ workingDir, entry, alias: {}, project });
    assert.deepEqual(errors, []);
    const said: string[] = [];
    runInNewContext(js, {
      TextEncoder,
      // React only opens one; a real one would keep the test's process alive.
      MessageChannel: class {
        port1 = {};
      },
      console: { log: (text: string) => said.push(text), error: () => {}, warn: () => {} },
    });
    return said.join('');
  } finally {
    await bundler.dispose();
  }
}

for (const [router, more] of [
  ['react-router', ''],
  ['@tanstack/react-router', ''],
  ['@reach/router', "import 'gatsby';"],
] as const) {
  test(`a component that asks ${router} where it is draws at /`, async () => {
    assert.equal(
      await drawn([
        `import { useLocation } from '${router}';`,
        more,
        'const Shown = () => <b>{useLocation().pathname}</b>;',
      ]),
      '<b>/</b>',
    );
  });
}

test('a component with a router of its own keeps it', async () => {
  assert.equal(
    await drawn([
      "import { createMemoryRouter, useLocation } from 'react-router';",
      "import { RouterProvider } from 'react-router/dom';",
      'const In = () => <b>{useLocation().pathname}</b>;',
      "const router = createMemoryRouter([{ at: '/mine', element: <In /> }]);",
      'const Shown = () => <RouterProvider router={router} />;',
    ]),
    '<b>/mine</b>',
  );
});

test('the values of a route are empty outside one, and a search is the address’s', async () => {
  assert.equal(
    await drawn([
      "import { useParams, useSearch } from '@tanstack/react-router';",
      'const Shown = () => {',
      '  const a = useSearch({ strict: false, select: (search) => search.a });',
      '  return <b>{JSON.stringify([useParams({ strict: false }), a])}</b>;',
      '};',
    ]),
    '<b>[{},1]</b>',
  );
});

test("Gatsby's own file is not loaded: its links are the package's, a query has no data", async () => {
  assert.equal(
    await drawn([
      "import { graphql, Link, useStaticQuery } from 'gatsby';",
      'const Shown = () => {',
      '  const data = useStaticQuery(graphql`{ site { id } }`);',
      '  return <b><Link /> {JSON.stringify(data)}</b>;',
      '};',
    ]),
    '<b>its own link {}</b>',
  );
});

test('a page that imports no router, and a project without one, get nothing around them', async () => {
  assert.equal(await drawn(['const Shown = () => <b>x</b>;']), '<b>x</b>');
  assert.deepEqual(mountProviders(createNodeBuildFs(), kitOf(tempProject([]))), []);
});
