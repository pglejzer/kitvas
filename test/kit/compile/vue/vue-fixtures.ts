// An installed Vue package for the kit's side of its compile: what its modules offer, a compiler that
// reads its component files as the types say, and Vue's own render of the examples. The package is the
// invented one of `fixtures.ts`.

import type {
  Described,
  DescribedComponent,
  VueFacts,
  VueWords,
} from '../../../../src/compile/index.ts';
import type {
  KitCompiler,
  PackageFacts,
  PackageReference,
  VueRequest,
} from '../../../../src/kit/index.ts';
import { drawnHtml, fakeCompiler, KIT_FOLDER, PACKAGE, PACKAGE_CSS, VERSION } from '../fixtures.ts';
import { piece } from '../trial/trial-fixtures.ts';

/** The package's own sheet, as an application imports it. */
export const VUE_SHEET = `${PACKAGE}/style.css`;

export const factsOf = (
  names: string[],
  defaults: VueFacts['components'][number]['defaults'] = {},
): VueFacts => ({
  components: names.map((name) => ({
    name,
    from: PACKAGE,
    exported: name,
    props: [],
    inherited: [],
    defaults,
    slots: [],
    events: [],
  })),
  plugins: [],
  calls: [],
  skipped: [{ name: 'Mixin', why: 'no render' }],
});

/** The modules answer these facts, or why they could not run. */
export const factsReader = (facts: VueFacts | string): PackageFacts => ({
  read: () =>
    Promise.resolve(
      typeof facts === 'string' ? { state: 'not-read', why: facts } : { state: 'read', facts },
    ),
});

/** A component as the types of its file in the kit's folder describe it. */
export const filePiece = (
  name: string,
  extra: Partial<DescribedComponent> = {},
): DescribedComponent => ({
  ...piece(name, name),
  import: { from: `${KIT_FOLDER}/components/${name}`, name },
  ...extra,
});

/**
 * A compiler for which the package is Vue's, says `words` and the kit's component files are
 * `components`, with what else their types say in `read`.
 */
export const vueCompiler = (
  components: DescribedComponent[],
  words: VueWords = {},
  read: Partial<Described> = {},
): KitCompiler => ({
  ...fakeCompiler(),
  describe: () =>
    Promise.resolve({
      source: { type: 'repo', path: `${KIT_FOLDER}/components` },
      components,
      helpers: [],
      styleProps: [],
      styles: [],
      unset: 0,
      skipped: [],
      missing: [],
      providers: [],
      ...read,
    }),
  vue: () => ({
    source: { name: PACKAGE, version: VERSION },
    modules: [PACKAGE],
    styles: [VUE_SHEET],
    words,
  }),
  sheetFile: (_project, specifier) => `node_modules/${specifier}`,
});

/**
 * Vue draws every example it is asked, but those `refused` names by key with why; `css` is the style
 * text of its pages, and `sheets` the numbers of each example's own in it, by key.
 */
export function vueReference(
  refused: Record<string, string> = {},
  css = PACKAGE_CSS,
  sheets: Record<string, number[]> = {},
): PackageReference & { requests: VueRequest[] } {
  const requests: VueRequest[] = [];
  return {
    requests,
    run(request) {
      if (request.technology !== 'vue') throw new Error('not a request of this package');
      requests.push(request);
      return Promise.resolve({
        state: 'ran',
        css,
        written: [],
        examples: request.examples.map(({ key }) => {
          const why = refused[key];
          if (why !== undefined) return { key, state: 'refused', why };
          const html = drawnHtml(key.split('.')[0] ?? '', key);
          return { key, state: 'drawn', html, values: {}, sheets: sheets[key] };
        }),
      });
    },
  };
}
