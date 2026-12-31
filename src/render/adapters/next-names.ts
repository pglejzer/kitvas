// What `next/navigation`, `next/router` and `next/font` lead to in a page: Next.js answers them from
// the root its server makes and from its own compiler, and a page of kitvas has neither.

import { dirname, join } from 'node:path';
import type { Plugin } from 'esbuild';
import { PLUGIN_ROOT } from '../../shared/index.ts';

const NEXT = 'kitvas-next';
const FONT = 'kitvas-next-font';

const ROUTER = JSON.stringify(join(PLUGIN_ROOT, 'client', 'next', 'router.ts'));

/** The names kitvas answers for each; one written out wins over the same name of `export *`. */
const NAVIGATION = 'useParams, usePathname, useRouter, useSearchParams, useSelectedLayoutSegments';
const PAGES_ROUTER = 'Router as default, usePagesRouter as useRouter, withRouter';

/**
 * Next's compiler puts a font's file and class where its call stands. kitvas copies no fonts, so the
 * call gives no class. Any family is a name of `next/font/google`: the prototype answers, which
 * esbuild keeps where it copies own keys.
 */
const GOOGLE_FONT = `module.exports = Object.create(new Proxy({}, {
  get: (_, name) => () => ({
    className: '', variable: '', style: { fontFamily: String(name).replaceAll('_', ' ') },
  }),
}));`;
const LOCAL_FONT = "export default () => ({ className: '', variable: '', style: {} });";

export const nextPlugin: Plugin = {
  name: NEXT,
  setup(build) {
    build.onResolve(
      { filter: /^next\/(?:navigation|router)(?:\.js)?$/ },
      async ({ path, pluginData, ...from }) => {
        if (pluginData === NEXT) return undefined;
        const found = await build.resolve(path, { ...from, pluginData: NEXT });
        if (found.errors.length > 0) return undefined;
        const names = path.includes('navigation') ? NAVIGATION : PAGES_ROUTER;
        return { path: found.path, namespace: NEXT, pluginData: names };
      },
    );
    build.onLoad({ filter: /.*/, namespace: NEXT }, ({ path, pluginData }) => ({
      contents: `export * from ${JSON.stringify(path)};\nexport { ${pluginData} } from ${ROUTER};`,
      resolveDir: dirname(path),
    }));

    build.onResolve({ filter: /^next\/font\/(?:google|local)(?:\.js)?$/ }, ({ path }) => ({
      path,
      namespace: FONT,
    }));
    build.onLoad({ filter: /.*/, namespace: FONT }, ({ path }) => ({
      contents: path.includes('google') ? GOOGLE_FONT : LOCAL_FONT,
    }));
  },
};
