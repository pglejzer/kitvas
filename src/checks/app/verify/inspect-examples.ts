// `inspectExamples`: one pass over every example the kit's catalog shows, each opened once at the
// checks' desktop viewport and read with what `ask` adds to the inspect (counts of styles, and what
// else a command asks of the pages). One browser session and one catalog build serve the pass.

import { buildCatalog, type CatalogReport } from '../../../render/index.ts';
import { catalogDir, KitvasError } from '../../../shared/index.ts';
import type { Inspect, InspectReport } from '../../ports/browser.ts';
import type { DrawDeps } from '../draw/draw-examples.ts';
import { EXAMPLE_VIEWPORT, exampleSearch } from './render.ts';
import { buildErrorText, eachPage } from './step.ts';

/** The kit's catalog, built when it is out of date. One that does not build is KIT_INVALID. */
export async function builtCatalog(
  deps: Pick<DrawDeps, 'kits' | 'kitWriter' | 'render'>,
  project: string,
  id: string,
): Promise<CatalogReport> {
  const build = await buildCatalog(
    { kits: deps.kits, ...deps.render, kitWriter: deps.kitWriter },
    id,
    catalogDir(project, id),
  );
  const [failure] = build.errors;
  if (!build.built) {
    throw new KitvasError('KIT_INVALID', {
      id,
      detail: failure === undefined ? '' : buildErrorText(failure),
    });
  }
  return build;
}

/**
 * The report of each example the catalog shows, in the catalog's order. A catalog that does not
 * build is KIT_INVALID, and no browser is BROWSER_MISSING.
 */
export async function inspectExamples(
  deps: DrawDeps,
  project: string,
  id: string,
  ask: Pick<Inspect, 'counts' | 'matches' | 'painted' | 'theme'>,
): Promise<{ key: string; report: InspectReport }[]> {
  const session = await deps.browser.open();
  try {
    const inspect = session.inspect?.bind(session);
    if (inspect === undefined) throw new KitvasError('BROWSER_MISSING');
    const build = await builtCatalog(deps, project, id);
    return await eachPage(build.shown, { limit: deps.pages }, async (key) => ({
      key,
      report: await inspect({
        page: build.path,
        search: exampleSearch(key),
        ...EXAMPLE_VIEWPORT,
        vars: [],
        fonts: [],
        ...ask,
      }),
    }));
  } finally {
    await session.close();
  }
}
