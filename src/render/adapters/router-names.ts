// The routers of React, in a page: a module of one of them also gives the page the root its hooks
// and links need (`client/routers/`). In an app that root is the app's own, and a page has no app.

import { dirname, join } from 'node:path';
import type { Plugin } from 'esbuild';
import { PLUGIN_ROOT } from '../../shared/index.ts';

const NAME = 'kitvas-routers';
const FOLDER = join(PLUGIN_ROOT, 'client', 'routers');

/**
 * The module's own names, then what `take` of kitvas's `file` answers under `answers`, which wins
 * over the same name of `export *`. What it takes is read name by name, so the bundle holds no more
 * of the package.
 */
const given =
  (file: string, takes: string[], answers: string[]) =>
  (real: string): string =>
    [
      `import * as real from ${real};`,
      `import { take } from ${JSON.stringify(join(FOLDER, file))};`,
      `export * from ${real};`,
      `export const { ${answers.join(', ')} } = take({ ${[...answers, ...takes]
        .map((name) => `${name}: real.${name}`)
        .join(', ')} }) ?? {};`,
    ].join('\n');

const REACT_ROUTER = given(
  'react-router.ts',
  ['createMemoryRouter', 'useRouteError', 'UNSAFE_LocationContext', 'UNSAFE_RouteContext'],
  ['BrowserRouter', 'HashRouter', 'MemoryRouter', 'RouterProvider'],
);
const REACH_ROUTER = given(
  'gatsby.ts',
  ['LocationProvider', 'createHistory', 'createMemorySource'],
  [],
);

/** Each module of a router to its text in a page, for the quoted path of its file. */
const MODULES: Record<string, (real: string) => string> = {
  'react-router': REACT_ROUTER,
  'react-router-dom': REACT_ROUTER,
  // Its one provider is the package's own with what the browser adds.
  'react-router/dom': (real) =>
    `export * from ${real};\nexport { RouterProvider } from 'react-router';`,
  '@tanstack/react-router': given(
    'tanstack.ts',
    [
      'RouterContextProvider',
      'createMemoryHistory',
      'createRootRoute',
      'createRouter',
      'useLocation',
    ],
    ['useParams', 'useSearch'],
  ),
  '@gatsbyjs/reach-router': REACH_ROUTER,
  '@reach/router': REACH_ROUTER,
  // Its own file needs what Gatsby's build writes.
  gatsby: () =>
    `export * from 'gatsby-link';\nexport * from ${JSON.stringify(join(FOLDER, 'gatsby.ts'))};`,
};

export const routerPlugin: Plugin = {
  name: NAME,
  setup(build) {
    build.onResolve(
      {
        filter:
          /^(?:react-router(?:-dom|\/dom)?|@tanstack\/react-router|@(?:gatsbyjs\/reach-|reach\/)router|gatsby)$/,
      },
      async ({ path, pluginData, ...from }) => {
        if (pluginData === NAME) return undefined;
        const ask = (name: string) => build.resolve(name, { ...from, pluginData: NAME });
        // Gatsby's build gives its own router for the name of the one it was made from.
        const gatsbys = path === '@reach/router' ? await ask('@gatsbyjs/reach-router') : undefined;
        const found = gatsbys?.errors.length === 0 ? gatsbys : await ask(path);
        return found.errors.length > 0
          ? undefined
          : { path: found.path, namespace: NAME, pluginData: path };
      },
    );
    build.onLoad({ filter: /.*/, namespace: NAME }, ({ path, pluginData }) => ({
      contents: MODULES[pluginData]?.(JSON.stringify(path)) ?? '',
      resolveDir: dirname(path),
    }));
  },
};
