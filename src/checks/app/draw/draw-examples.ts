// `drawExamples`: the trial of `kit compile` asks how some examples of a kit draw. One browser
// session serves the whole trial, so the pages it keeps live across its rounds. Each draw builds the
// catalog as `kit verify` builds it and opens each example's page with the same inspect, then reads
// it as a drawing: shown, clean, the tag each component's element id landed on, and the page's font.
// Each example is drawn first in a page of the build kept loaded (`warm`, the draw's number in the
// session, so a page loads again for each new build), which skips starting the package again. Only
// a `failed` answer there is final: React and libraries warn some things once per page, so any other
// answer is drawn again on a fresh page, and that report is the drawing.

import type { DrawSession } from '../../../kit/index.ts';
import { buildCatalog, exampleMarkOf } from '../../../render/index.ts';
import { catalogDir, KitvasError } from '../../../shared/index.ts';
import { isDeprecation } from '../../domain/page/page.ts';
import { EXAMPLE_VIEWPORT, exampleSearch } from '../verify/render.ts';
import { eachPage } from '../verify/step.ts';
import type { VerifyDeps } from '../verify-kit.ts';

export type DrawDeps = Pick<VerifyDeps, 'kits' | 'kitWriter' | 'render' | 'pages'> & {
  browser: NonNullable<VerifyDeps['browser']>;
};

/**
 * Opens a drawing session for kit `id`: each `draw` builds the catalog and opens the pages of its
 * keys (every example shown when undefined), in their order. A key the catalog left out (its code
 * does not parse) is neither shown nor clean, and its page is not opened. Undefined when no browser
 * can be opened.
 */
export async function drawExamples(
  deps: DrawDeps,
  project: string,
  id: string,
): Promise<DrawSession | undefined> {
  const session = await deps.browser.open().catch((error: unknown) => {
    if (!(error instanceof KitvasError && error.code === 'BROWSER_MISSING')) throw error;
    return undefined;
  });
  if (session === undefined) return undefined;
  if (!session.inspect) {
    await session.close();
    return undefined;
  }
  const inspect = session.inspect.bind(session);
  let builds = 0;
  return {
    async draw(keys) {
      builds += 1;
      const name = String(builds);
      const build = await buildCatalog(
        { kits: deps.kits, ...deps.render, kitWriter: deps.kitWriter },
        id,
        catalogDir(project, id),
      );
      const shown = new Set(build.shown);
      return eachPage(keys ?? build.shown, { limit: deps.pages }, async (key) => {
        if (!shown.has(key)) {
          return {
            key,
            shown: false,
            clean: false,
            tags: {},
            font: false,
            missing: [],
            provides: {},
            inner: {},
            deprecations: [],
          };
        }
        const look = {
          page: build.path,
          search: exampleSearch(key),
          ...EXAMPLE_VIEWPORT,
          vars: [],
          fonts: [],
        };
        const warm = await inspect({ ...look, warm: name });
        const report = warm.example === 'failed' ? warm : await inspect(look);
        // The example's own marks, `<key>:<Name>`, by kit name.
        const prefix = exampleMarkOf(key, '');
        const byName = <T>(marks: Record<string, T>): Record<string, T> =>
          Object.fromEntries(
            Object.entries(marks)
              .filter(([mark]) => mark.startsWith(prefix))
              .map(([mark, value]) => [mark.slice(prefix.length), value]),
          );
        const deprecations = report.errors.filter(isDeprecation);
        return {
          key,
          shown: report.example === 'shown',
          clean: report.errors.length === deprecations.length && report.failed.length === 0,
          tags: byName(report.tags),
          font: report.base.font,
          missing: report.contexts.missing,
          provides: report.contexts.provides,
          inner: byName(report.inner),
          deprecations,
        };
      });
    },
    close: () => session.close(),
  };
}
