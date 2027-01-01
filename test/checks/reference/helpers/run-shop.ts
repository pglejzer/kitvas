// The fakes a reference run is tested with: a bundler, the project's sheets and a browser whose pages
// answer what a test says, with what the run asked of each.

import type { ReferenceRunDeps } from '../../../../src/checks/app/reference-run.ts';
import type {
  Browser,
  BrowserSession,
  PageRun,
  PageRunReport,
} from '../../../../src/checks/index.ts';
import type { StartOutput } from '../../../../src/kit/index.ts';
import type {
  BuildError,
  BundleInput,
  Bundler,
  ProjectStyleInput,
  ProjectStyleResult,
} from '../../../../src/render/index.ts';
import { KitvasError } from '../../../../src/shared/index.ts';

export const BUNDLE_JS = '/* the starter and the package, as one script */';

/** What a page answers for three examples: two drawn, one the package refused. */
export const answer = (): StartOutput => ({
  examples: [
    {
      key: 'TinyButton.1',
      state: 'drawn',
      html: '<button wd-button="" data-kv-scope="TinyButton" class="wd-button">Save</button>',
      values: { tone: 'plain' },
    },
    {
      key: 'TinyButton.2',
      state: 'drawn',
      html: '<button wd-button="" data-kv-scope="TinyButton" class="wd-button wd-button--quiet">Save</button>',
      values: { tone: 'quiet', sizes: [1, 2], open: null, state: { open: false } },
    },
    { key: 'TinyListItem.1', state: 'refused', why: 'wd-list-item must stand in a wd-list.' },
  ],
  css: ['.wd-button { display: inline-flex; }'],
  written: [],
});

/** The keys of the examples a page was asked for. */
export const askedKeys = ({ input }: PageRun): string[] =>
  (input as { examples: { key: string }[] }).examples.map(({ key }) => key);

/**
 * What a page that drew each example it was asked for answers, with the sheets it wrote after those
 * its framework `added`.
 */
export const drewAll = (
  input: PageRun,
  written: string[] = [],
  added: string[] = [],
): PageRunReport => ({
  state: 'returned',
  errors: [],
  value: {
    examples: askedKeys(input).map((key) => ({ key, state: 'drawn', html: key, values: {} })),
    css: [...added, ...written],
    written,
  },
});

type Shop = {
  deps: ReferenceRunDeps;
  runs: PageRun[];
  bundles: BundleInput[];
  sheets: ProjectStyleInput[];
  /** Each folder made and each bundle's working folder, in the order they came. */
  steps: string[];
  opened: () => number;
  closed: () => number;
};

export type ShopOptions = {
  /** What the page answers; the good answer when left out. */
  page?: (input: PageRun) => PageRunReport | Promise<PageRunReport>;
  /** The css the bundled modules import; none when left out. */
  css?: string;
  /** Why the bundle failed. */
  errors?: BuildError[];
  /** What compiling a sheet answers; its file in a comment when left out. */
  sheet?: (input: ProjectStyleInput) => ProjectStyleResult | undefined;
  /** `none`: no browser dep. `missing`: none can start. `no-run`: its pages run no script. */
  browser?: 'none' | 'missing' | 'no-run';
};

export function shop(options: ShopOptions = {}): Shop {
  const runs: PageRun[] = [];
  const bundles: BundleInput[] = [];
  const sheets: ProjectStyleInput[] = [];
  const steps: string[] = [];
  let opened = 0;
  let closed = 0;
  const page =
    options.page ?? ((): PageRunReport => ({ state: 'returned', errors: [], value: answer() }));
  const bare: BrowserSession = {
    name: 'fake',
    visit: () => Promise.reject(new Error('a reference run visits no page')),
    async close() {
      closed += 1;
    },
  };
  const session: BrowserSession = {
    ...bare,
    async run(input) {
      runs.push(input);
      return page(input);
    },
  };
  const browser: Browser = {
    async open() {
      if (options.browser === 'missing') throw new KitvasError('BROWSER_MISSING', { dir: 'x' });
      opened += 1;
      return options.browser === 'no-run' ? bare : session;
    },
  };
  const errors = options.errors ?? [];
  const bundler: Bundler = {
    // A tag left open is all this one refuses.
    async transform(source) {
      return source.includes('<TinyOpen>') ? undefined : source;
    },
    async bundle(input) {
      bundles.push(input);
      steps.push(`bundle ${input.workingDir}`);
      return { js: errors.length > 0 ? '' : BUNDLE_JS, css: options.css ?? '', errors };
    },
    async draftPart() {
      return { js: '', css: '', errors: [], outside: [], setup: '', read: [] };
    },
    async vendorPart() {
      return { js: '', css: '', errors: [] };
    },
    async exportNames() {
      return { names: [], errors: [] };
    },
    async minify(text) {
      return text;
    },
    async dispose() {},
  };
  return {
    deps: {
      browser: options.browser === 'none' ? undefined : browser,
      bundler,
      async projectStyles(input) {
        sheets.push(input);
        return options.sheet?.(input) ?? { ok: true, css: `/* ${input.file} */` };
      },
      pages: 2,
      starter: () => 'tiny-starter.ts',
      makeDir(path) {
        steps.push(`folder ${path}`);
      },
    },
    runs,
    bundles,
    sheets,
    steps,
    opened: () => opened,
    closed: () => closed,
  };
}
