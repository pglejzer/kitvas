// `drawExamples`: the trial of `kit compile` asks how some examples of a kit draw. The catalog is
// built as `kit verify` builds it and each example's page is opened with the same inspect, then read
// as a drawing: shown, clean, the tag each component's element id landed on, and the page's font.

import type { DrawnExample } from '../../../kit/index.ts';
import { buildCatalog, exampleMarkOf } from '../../../render/index.ts';
import { catalogDir, KitvasError } from '../../../shared/index.ts';
import { EXAMPLE_VIEWPORT, exampleSearch } from '../verify/render.ts';
import { eachPage } from '../verify/step.ts';
import type { VerifyDeps } from '../verify-kit.ts';

export type DrawDeps = Pick<VerifyDeps, 'kits' | 'kitWriter' | 'render' | 'pages'> & {
  browser: NonNullable<VerifyDeps['browser']>;
};

/**
 * Builds the catalog of kit `id` and opens the pages of `keys` (every example shown when undefined),
 * in their order. A key the catalog left out (its code does not parse) is neither shown nor clean,
 * and its page is not opened. Undefined when no browser can be opened.
 */
export async function drawExamples(
  deps: DrawDeps,
  project: string,
  id: string,
  keys: readonly string[] | undefined,
): Promise<DrawnExample[] | undefined> {
  let session: Awaited<ReturnType<DrawDeps['browser']['open']>>;
  try {
    session = await deps.browser.open();
  } catch (error) {
    if (!(error instanceof KitvasError && error.code === 'BROWSER_MISSING')) throw error;
    return undefined;
  }
  try {
    if (!session.inspect) return undefined;
    const inspect = session.inspect.bind(session);
    const build = await buildCatalog(
      { kits: deps.kits, ...deps.render, kitWriter: deps.kitWriter },
      id,
      catalogDir(project, id),
    );
    const shown = new Set(build.shown);
    return await eachPage(keys ?? build.shown, { limit: deps.pages }, async (key) => {
      if (!shown.has(key)) return { key, shown: false, clean: false, tags: {}, font: false };
      const report = await inspect({
        page: build.path,
        search: exampleSearch(key),
        ...EXAMPLE_VIEWPORT,
        vars: [],
        fonts: [],
      });
      // The example's own marks, `<key>:<Name>`, by kit name.
      const prefix = exampleMarkOf(key, '');
      const tags = Object.fromEntries(
        Object.entries(report.tags)
          .filter(([mark]) => mark.startsWith(prefix))
          .map(([mark, tag]) => [mark.slice(prefix.length), tag]),
      );
      return {
        key,
        shown: report.example === 'shown',
        clean: report.errors.length === 0 && report.failed.length === 0,
        tags,
        font: report.base.font,
      };
    });
  } finally {
    await session.close();
  }
}
