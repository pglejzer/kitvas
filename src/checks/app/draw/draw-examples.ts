// `drawExamples`: the trial of `kit compile` asks how some examples of a kit draw. One browser
// session serves the whole trial, so the pages it keeps live across its rounds, and one session of
// the bundler, so a round bundles again only what changed. Each draw builds the
// catalog as `kit verify` builds it and opens each example's page with the same inspect, then reads
// it as a drawing: shown, clean, the tag each component's element id landed on, the components the
// class probe shows by their id as a class, what React made of each component and what it did
// outside its boxes, whether the page shows anything, its visible text, and the page's font. A key
// with an act has it done on its page before the page is read.
// Each example is drawn first in a page of the build kept loaded (`warm`, the draw's number in the
// session, so a page loads again for each new build), which skips starting the package again. An
// answer there is final when the example failed, or when nothing of its component is on the page
// (`lacks`). React and libraries warn some things once per page, so any other answer is drawn again
// on a fresh page, and that report is the drawing.
// `refused` runs the step `types` of verify on the kit as it is written.

import { posix } from 'node:path';
import { type DrawSession, type ProjectSetup, requireKit } from '../../../kit/index.ts';
import {
  buildCatalog,
  exampleMarkOf,
  type SassVariables,
  type SessionBundler,
} from '../../../render/index.ts';
import { catalogDir, KitvasError } from '../../../shared/index.ts';
import { componentOf } from '../../domain/kit/compared.ts';
import { isDeprecation, isNotice } from '../../domain/page/page.ts';
import type { InspectReport } from '../../ports/inspect.ts';
import { packageExports } from '../reference/package-exports.ts';
import type { PackagePageDeps } from '../reference/package-page.ts';
import { parseExamples } from '../verify/example-parse.ts';
import { EXAMPLE_VIEWPORT, exampleSearch } from '../verify/render.ts';
import { buildErrorText, eachPage } from '../verify/step.ts';
import { refusedKeys, typesStep } from '../verify/types.ts';
import type { VerifyDeps } from '../verify-kit.ts';

export type DrawDeps = Pick<VerifyDeps, 'kits' | 'kitWriter' | 'render' | 'pages'> & {
  browser: NonNullable<VerifyDeps['browser']>;
};

/**
 * A page shown with no error has nothing of the component of `key` on it: no mark or class of it, no
 * element or text React made of it, no change by it, and its name in words nowhere. No second look
 * would find it drawn.
 */
function lacks({ contexts, ...page }: InspectReport, key: string): boolean {
  const name = componentOf(key);
  const mark = exampleMarkOf(key, name);
  return (
    page.example === 'shown' &&
    page.errors.length + page.failed.length === 0 &&
    !(mark in page.tags) &&
    !page.classes.includes(mark) &&
    (contexts.rendered[name] ?? '') === '' &&
    (page.hosts[name] ?? []).length + (page.effects[name] ?? []).length === 0 &&
    !page.text.replaceAll(' ', '').toLowerCase().includes(name.toLowerCase())
  );
}

/**
 * Opens a drawing session for kit `id`: each `draw` builds the catalog and opens the pages of its
 * keys (every example shown when undefined), in their order. A key the catalog left out (its code
 * does not parse) is neither shown nor clean, and its page is not opened. Undefined when no browser
 * can be opened.
 */
export async function drawExamples(
  deps: DrawDeps &
    Pick<VerifyDeps, 'types'> &
    Pick<PackagePageDeps, 'starter' | 'makeDir'> & {
      render: { bundler: SessionBundler };
      projectFiles: (project: string) => Pick<ProjectSetup, 'listFiles'>;
      sassVariables: SassVariables;
    },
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
  const bundles = deps.render.bundler.session();
  const bundler = { ...deps.render.bundler, bundle: bundles.bundle };
  let builds = 0;
  return {
    async draw(keys, acts) {
      builds += 1;
      const name = String(builds);
      const build = await buildCatalog(
        { kits: deps.kits, ...deps.render, bundler, kitWriter: deps.kitWriter },
        id,
        catalogDir(project, id),
      );
      // The old page stays on disk when a build fails: drawing it would answer for a kit it is not.
      const [failure] = build.errors;
      if (!build.built) {
        throw new KitvasError('KIT_INVALID', {
          id,
          detail: failure === undefined ? '' : buildErrorText(failure),
        });
      }
      const shown = new Set(build.shown);
      const names = requireKit(deps.kits, id).kit.components.map((one) => one.name);
      return eachPage(keys ?? build.shown, { limit: deps.pages }, async (key) => {
        if (!shown.has(key)) {
          return {
            key,
            shown: false,
            clean: false,
            errors: [],
            tags: {},
            drawn: [],
            rendered: {},
            hosts: {},
            silent: [],
            blank: [],
            roles: {},
            effects: {},
            expands: false,
            classed: [],
            content: false,
            text: '',
            font: false,
            missing: [],
            misses: {},
            provides: {},
            through: {},
            inner: {},
            unresolved: 0,
            lightness: 1,
            deprecations: [],
            root: [],
            paints: [],
            lacking: { classes: [], fonts: [] },
            schemes: [],
          };
        }
        const act = acts?.get(key);
        const look = {
          page: build.path,
          search: exampleSearch(key),
          ...EXAMPLE_VIEWPORT,
          vars: [],
          fonts: [],
          // The class probe: a component that drops its mark may pass its class on.
          classes: names.map((one) => exampleMarkOf(key, one)),
          ...(act === undefined ? {} : { act }),
        };
        const warm = await inspect({ ...look, warm: name });
        // A draw of every example also reads what the page's root holds and the colours it paints
        // (the package's theme, or what tells it among the package's exports), and the icons and
        // fonts it lacks.
        const report =
          warm.example === 'failed' || (keys !== undefined && lacks(warm, key))
            ? warm
            : await inspect(keys === undefined ? { ...look, root: true } : look);
        // The example's own marks, `<key>:<Name>`, by kit name.
        const prefix = exampleMarkOf(key, '');
        const byName = <T>(marks: Record<string, T>): Record<string, T> =>
          Object.fromEntries(
            Object.entries(marks)
              .filter(([mark]) => mark.startsWith(prefix))
              .map(([mark, value]) => [mark.slice(prefix.length), value]),
          );
        const namesOf = (marks: string[]): string[] =>
          marks.filter((mark) => mark.startsWith(prefix)).map((mark) => mark.slice(prefix.length));
        const deprecations = report.errors.filter(isDeprecation);
        const errors = report.errors.filter((text) => !isNotice(text));
        return {
          key,
          shown: report.example === 'shown',
          clean: errors.length === 0 && report.failed.length === 0,
          errors,
          tags: byName(report.tags),
          drawn: namesOf(report.drawn),
          rendered: report.contexts.rendered,
          hosts: report.hosts,
          silent: report.silent,
          blank: report.blank,
          roles: report.roles,
          effects: report.effects,
          expands: report.expands,
          classed: namesOf(report.classes),
          content: report.content,
          text: report.text,
          font: report.base.font,
          missing: report.contexts.missing,
          misses: report.contexts.misses,
          provides: report.contexts.provides,
          through: report.contexts.through,
          inner: byName(report.inner),
          unresolved: report.unresolved,
          lightness: report.lightness,
          deprecations,
          root: report.root,
          paints: report.paints,
          lacking: report.lacking,
          schemes: report.schemes,
        };
      });
    },
    async exported() {
      const { kit, project: at = project } = requireKit(deps.kits, id);
      const { source, runtime } = kit;
      const name = source.type === 'npm' || source.type === 'code' ? source.package : undefined;
      if (name !== undefined) {
        return packageExports({ ...deps, bundler: deps.render.bundler }, at, name);
      }
      // A kit of a project folder: the variables of its sheets are the one object it exports.
      const folder = source.type === 'repo' || source.type === 'code' ? source.path : undefined;
      if (folder === undefined) return [];
      const own = deps
        .projectFiles(at)
        .listFiles(folder)
        .filter((file) => /\.(?:vue|scss|sass)$/i.test(file))
        .map((file) => posix.join(folder, file));
      const wide = source.type === 'code' ? source.styles : runtime.styles.imports;
      const sheets = [...wide, ...own];
      const variables = await deps.sassVariables({ project: at, sheets, resolve: kit.resolve });
      return variables.length === 0 ? [] : [variables];
    },
    async refused() {
      const loaded = requireKit(deps.kits, id);
      const examples = await parseExamples(deps.render.bundler, loaded.kit);
      // Asked of the examples alone, so no prop's values are read.
      const components = loaded.kit.components.map((one) => ({ ...one, props: [] }));
      const { issues } = await typesStep({
        loaded: { ...loaded, kit: { ...loaded.kit, components } },
        dir: catalogDir(project, id),
        examples,
        types: deps.types,
        bundler: deps.render.bundler,
        fs: deps.render.fs,
      });
      return [...refusedKeys(issues)];
    },
    async close() {
      try {
        await bundles.close();
      } finally {
        await session.close();
      }
    },
  };
}
