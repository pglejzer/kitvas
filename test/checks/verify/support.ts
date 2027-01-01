// Fakes for the `kit verify` tests: a loaded kit without a store, and the bundler, type checker,
// disk and browser the steps talk to.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  Browser,
  Inspect,
  InspectReport,
  LayerFacts,
  LayerNode,
  Measure,
  MeasuredFrame,
  MeasureReport,
  PlacedRead,
  ToolMessage,
  TypeChecker,
  TypeCheckInput,
} from '../../../src/checks/index.ts';
import { type FlatToken, type LoadedKit, parseKit } from '../../../src/kit/index.ts';
import type {
  BuildError,
  BuildFs,
  BundleInput,
  Bundler,
  CatalogReport,
  ProjectStyleInput,
  ProjectStyleResult,
  ProjectStyles,
} from '../../../src/render/index.ts';
import { catalogDir, PLUGIN_ROOT, projectKitsDir } from '../../../src/shared/index.ts';
import { tinyKitJson } from '../../helpers/kit/kits.ts';
import { bar } from '../pixels.ts';

/** A project that exists nowhere: the fakes never touch the disk. */
export const PROJECT = join(PLUGIN_ROOT, 'no-such-project');

/** The kit.json of the `acme-npm` fixture: an npm kit with three components and four examples. */
export function acmeKitJson(): Record<string, unknown> {
  const file = join(PLUGIN_ROOT, 'test', 'fixtures', 'projects', 'acme-npm', 'kit', 'kit.json');
  return JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
}

/** The theme fields of a kit without themes or added tokens; a function, so no fake shares a list. */
const noThemes = (): Pick<
  LoadedKit,
  'themes' | 'themeTokens' | 'projectThemes' | 'addedTokens' | 'swaps'
> => ({
  themes: { default: 'default', list: [] },
  themeTokens: {},
  projectThemes: [],
  addedTokens: [],
  swaps: {},
});

export type LoadedOptions = {
  tokens?: FlatToken[];
  cssVarMap?: Record<string, string>;
};

/** The fixture's kit as `loadKit` would return it from `<PROJECT>/.kitvas/kits/acme`. */
export function acmeLoaded(
  change: (json: Record<string, unknown>) => void = () => {},
  options: LoadedOptions = {},
): LoadedKit {
  const json = acmeKitJson();
  change(json);
  const dir = join(projectKitsDir(PROJECT), 'acme');
  return {
    kit: parseKit(json, 'acme'),
    dir,
    tokens: options.tokens ?? [],
    issues: [],
    hash: 'a'.repeat(64),
    project: PROJECT,
    workspace: PROJECT,
    cssVarMap: options.cssVarMap ?? {},
    additions: [],
    additionsDir: undefined,
    entry: join(dir, 'generated', 'kit.ts'),
    ...noThemes(),
  };
}

/** The built-in fixture kit `tiny`, in a folder of its own name. */
export function tinyLoaded(): LoadedKit {
  const dir = join(PLUGIN_ROOT, 'test', 'fixtures', 'kits', 'tiny');
  return {
    kit: parseKit(tinyKitJson(), 'tiny'),
    dir,
    tokens: [],
    issues: [],
    hash: 'b'.repeat(64),
    project: undefined,
    workspace: undefined,
    cssVarMap: {},
    additions: [],
    additionsDir: undefined,
    entry: join(dir, 'tsx', 'index.ts'),
    ...noThemes(),
  };
}

/**
 * The tiny kit as a written kit (source `web`): its Button.1 names `reference`, its Icon has no
 * example. Lives in a folder that exists nowhere.
 */
export function writtenLoaded(reference: string | null = REFERENCE): LoadedKit {
  const json = tinyKitJson();
  json.source = { type: 'web', urls: ['https://example.com/'] };
  const [button] = json.components as { examples: { reference?: string }[] }[];
  const example = button?.examples[0];
  if (example && reference !== null) example.reference = reference;
  const dir = join(projectKitsDir(PROJECT), 'tiny');
  return {
    kit: parseKit(json, 'tiny'),
    dir,
    tokens: [],
    issues: [],
    hash: 'c'.repeat(64),
    project: PROJECT,
    workspace: PROJECT,
    cssVarMap: {},
    additions: [],
    additionsDir: undefined,
    entry: join(dir, 'tsx', 'index.ts'),
    ...noThemes(),
  };
}

export const REFERENCE = 'source/web/1-1280/crops/button-0.png';

export const ACME_CATALOG = catalogDir(PROJECT, 'acme');

/** The components of a kit.json, to change in place. */
export const componentsOf = (json: Record<string, unknown>) =>
  json.components as {
    name: string;
    import: { from: string; name?: string; default?: boolean; member?: string };
    props: Record<string, unknown>[];
    examples: { title: string; code: string; imports: string[] }[];
  }[];

export type FakeBundler = Bundler & { bundles: BundleInput[] };

/**
 * A bundler that parses nothing: an example whose code holds `BROKEN` does not parse, and every
 * bundle returns `errors` (a function gets the input and decides).
 */
export function fakeBundler(
  errors: BuildError[] | ((input: BundleInput) => BuildError[]) = [],
): FakeBundler {
  const bundles: BundleInput[] = [];
  return {
    bundles,
    async transform(source) {
      return source.includes('BROKEN') ? undefined : 'ok';
    },
    async bundle(input) {
      bundles.push(input);
      return { js: '', css: '', errors: typeof errors === 'function' ? errors(input) : errors };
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
}

export const bundleError = (file: string, line: number, message: string): BuildError => ({
  source: 'bundle',
  file,
  line,
  column: 1,
  message,
});

export type FakeChecker = TypeChecker & { inputs: TypeCheckInput[] };

/** A type checker that answers with what `answer` makes of the file the step wrote. */
export function fakeChecker(
  answer: (input: TypeCheckInput) => ToolMessage[] = () => [],
): FakeChecker {
  const inputs: TypeCheckInput[] = [];
  return {
    inputs,
    async check(input) {
      inputs.push(input);
      return answer(input);
    },
  };
}

export const tscMessage = (file: string | null, line: number, text: string): ToolMessage => ({
  file,
  line,
  column: 1,
  code: 'TS2322',
  text,
});

export type MemoryFs = BuildFs & { files: Map<string, string> };

/** A disk in memory. */
export function memoryFs(): MemoryFs {
  const files = new Map<string, string>();
  return {
    files,
    exists: (path) => [...files.keys()].some((file) => file === path || file.startsWith(path)),
    listFiles: (dir) =>
      [...files.keys()]
        .filter((file) => file.startsWith(join(dir, '/')))
        .map((file) => file.slice(dir.length + 1).replaceAll('\\', '/'))
        .sort(),
    linkIn: () => undefined,
    readBytes: (file) => new TextEncoder().encode(files.get(file) ?? ''),
    digest: (file) => {
      const text = files.get(file);
      return text === undefined ? null : createHash('sha256').update(text).digest('hex');
    },
    readText: (file) => files.get(file),
    writeText: (file, text) => {
      files.set(file, text);
    },
    remove: (path) => {
      for (const file of [...files.keys()]) if (file.startsWith(path)) files.delete(file);
    },
    syncDir: () => {},
    copyFile: () => {},
  };
}

/** 1-based number of the first line that holds `needle`; 0 when none does. */
export const lineOf = (text: string, needle: string): number =>
  text.split('\n').findIndex((line) => line.includes(needle)) + 1;

export const report = (over: Partial<InspectReport> = {}): InspectReport => ({
  example: 'shown',
  errors: [],
  failed: [],
  vars: {},
  colors: {},
  lengths: {},
  shadows: {},
  easings: {},
  // A page that sets the body's margin and font, so only a test of the base says otherwise.
  base: { margin: true, font: true },
  marks: [],
  // Every element id the page holds is drawn, unless a test says otherwise.
  drawn: over.marks ?? [],
  tags: {},
  contexts: { missing: [], misses: {}, provides: {}, through: {}, rendered: {} },
  hosts: {},
  silent: [],
  blank: [],
  roles: {},
  effects: {},
  expands: false,
  inner: {},
  // Every variable the page reads resolves, unless a test says otherwise.
  unresolved: 0,
  lightness: 1,
  counts: { spacing: [], radii: [], shadows: [], sizes: [] },
  matched: [],
  stays: [],
  images: 0,
  lowContrast: [],
  classes: [],
  // The page shows something, unless a test says otherwise.
  content: true,
  // No visible text, unless a test says otherwise.
  text: '',
  fonts: {},
  root: [],
  paints: [],
  lacking: { classes: [], fonts: [] },
  schemes: [],
  ...over,
});

export type FakeInspector = {
  inspect(input: Inspect): Promise<InspectReport>;
  asked: Inspect[];
};

/**
 * Answers by the query (`?example=Button.1`); a query without an answer is a clean, shown page,
 * where every class asked about reached an element.
 */
export function fakeInspector(answers: Record<string, Partial<InspectReport>> = {}): FakeInspector {
  const asked: Inspect[] = [];
  return {
    asked,
    async inspect(input) {
      asked.push(input);
      return report({ classes: [...(input.classes ?? [])], ...answers[input.search] });
    },
  };
}

export type FakeBrowser = Browser & { opened: number; closed: number; asked: Inspect[] };

/** A browser whose one kind of session inspects with `fakeInspector`. */
export function fakeBrowser(answers: Record<string, Partial<InspectReport>> = {}): FakeBrowser {
  const inspector = fakeInspector(answers);
  const browser: FakeBrowser = {
    opened: 0,
    closed: 0,
    asked: inspector.asked,
    async open() {
      browser.opened += 1;
      return {
        name: 'fake',
        async visit() {
          throw new Error('kit verify never visits a draft');
        },
        inspect: inspector.inspect,
        async close() {
          browser.closed += 1;
        },
      };
    },
  };
  return browser;
}

/** A catalog build that went well. */
export const catalog = (over: Partial<CatalogReport> = {}): CatalogReport => ({
  id: 'acme',
  built: true,
  cached: false,
  shown: [],
  skipped: [],
  errors: [],
  warnings: [],
  path: join(ACME_CATALOG, 'build', 'html', 'index.html'),
  ...over,
});

/** The tiny kit as a `code` kit: Button.1 has an original, Icon has no example. */
export function codeLoaded(change: (json: Record<string, unknown>) => void = () => {}): LoadedKit {
  const json = tinyKitJson();
  json.source = {
    type: 'code',
    path: 'src/components',
    styles: ['src/app.css'],
    urls: [],
  };
  const [button] = json.components as {
    examples: { original?: string }[];
    project?: unknown;
  }[];
  const example = button?.examples[0];
  if (example) example.original = 'originals/Button.1.html';
  if (button) button.project = { files: ['src/button.html'], styles: ['src/button.css'] };
  change(json);
  const dir = join(projectKitsDir(PROJECT), 'tiny');
  return {
    kit: parseKit(json, 'tiny'),
    dir,
    tokens: [],
    issues: [],
    hash: 'd'.repeat(64),
    project: PROJECT,
    workspace: PROJECT,
    cssVarMap: {},
    additions: [],
    additionsDir: undefined,
    entry: join(dir, 'tsx', 'index.ts'),
    ...noThemes(),
  };
}

export const ORIGINAL_MARKUP =
  '<button type="button" class="btn" data-kv-scope="Button"><span>Save</span></button>';

export type FakeStyles = { styles: ProjectStyles; asked: ProjectStyleInput[] };

/** Project styles: every file compiles to a small sheet unless `answers` says otherwise. */
export function fakeStyles(answers: Record<string, ProjectStyleResult> = {}): FakeStyles {
  const asked: ProjectStyleInput[] = [];
  return {
    asked,
    styles: async (input) => {
      asked.push(input);
      return answers[input.file] ?? { ok: true, css: '.btn { padding: 4px; }' };
    },
  };
}

/** A walked node: a frame inside the root; change what the test is about. */
export function layerNode(over: Partial<LayerNode> = {}): LayerNode {
  return {
    parent: -1,
    ks: null,
    ownKs: false,
    tag: 'div',
    box: [16, 16, 100, 40],
    kind: 'frame',
    placed: 'flow',
    fill: [false, false],
    flow: null,
    paints: [],
    border: null,
    radius: [0, 0, 0, 0],
    shadows: [],
    opacity: 1,
    clips: false,
    text: null,
    svg: null,
    ...over,
  };
}

type LayerText = NonNullable<LayerNode['text']>;

export const layerText = (over: Partial<LayerText> = {}): LayerText => ({
  characters: 'Save',
  truncated: false,
  family: 'inter',
  weight: 500,
  italic: false,
  size: 14,
  lineHeight: 20,
  letterSpacing: 0,
  align: 'left',
  transform: 'none',
  colour: '#ffffffff',
  runs: [],
  ...over,
});

export const layerFacts = (nodes: LayerNode[]): LayerFacts => ({
  viewport: [1280, 900],
  page: [1280, 900],
  background: '#ffffffff',
  nodes,
  truncated: false,
});

/** A button with a label: two nodes, the second the first's child. */
export function buttonNodes(): LayerNode[] {
  return [
    layerNode({
      tag: 'button',
      box: [16, 16, 120, 40],
      flow: {
        direction: 'row',
        wrap: false,
        gap: 8,
        crossGap: 8,
        padding: [8, 16, 8, 16],
        justify: 'center',
        align: 'center',
      },
      paints: [{ kind: 'solid', colour: '#1f5fd0ff' }],
      radius: [6, 6, 6, 6],
    }),
    layerNode({ tag: 'span', parent: 0, kind: 'text', box: [32, 24, 88, 20], text: layerText() }),
  ];
}

export const frameOf = (
  state: MeasuredFrame['state'],
  control: number,
  nodes: LayerNode[] = buttonNodes(),
  outlines: PlacedRead[] = [],
  hosts: PlacedRead[] = [],
): MeasuredFrame => ({
  state,
  control,
  facts: layerFacts(nodes),
  outlines,
  hosts,
  focus: null,
  scripted: false,
});

type Measured = Extract<MeasureReport, { state: 'measured' }>;

/** A measured page: the rest frame of a button, a picture with a bar, nothing unread. */
export function measured(over: Partial<Measured> = {}): Measured {
  return {
    state: 'measured',
    frames: [frameOf('rest', -1)],
    pixels: bar(40, 20, 8),
    unread: [],
    ...over,
  };
}

export type FakeMeasure = {
  asked: Measure[];
  measure: (input: Measure) => Promise<MeasureReport>;
};

/** Records every page measured; `answer` decides the report (the default is `measured()`). */
export function fakeMeasure(
  answer: (input: Measure) => MeasureReport | Promise<MeasureReport> = () => measured(),
): FakeMeasure {
  const asked: Measure[] = [];
  return {
    asked,
    measure: async (input) => {
      asked.push(input);
      return answer(input);
    },
  };
}
