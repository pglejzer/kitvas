// Compiled packages for the kit's side of the compiler: a description written by hand, one the
// back end makes from a hand IR, a fake compiler that hands them out, a fake run of the package's own
// render, a project with the skeleton of a package `code` kit, and the `kit` command over such a
// project. The package and its classes are invented.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createKitCommand, runCli } from '../../../src/cli/index.ts';
import {
  type Compiled,
  type CompiledComponent,
  type CompiledExample,
  type CompiledFile,
  type CompiledMount,
  type CompiledOpen,
  type Drawn,
  describeIr,
  type Ir,
  SKELETON,
} from '../../../src/compile/index.ts';
import { createFolderKitWriter } from '../../../src/kit/adapters/folder-writer.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import type { CompileWriteDeps } from '../../../src/kit/app/compile-kit.ts';
import type { KitCompiled } from '../../../src/kit/domain/compiled-entry.ts';
import {
  type AngularRequest,
  exampleKey,
  type KitWriter,
  type PackageFacts,
  type PackageReference,
  type ReferenceDrawn,
  type ReferenceRun,
} from '../../../src/kit/index.ts';
import type { DrawExamples } from '../../../src/kit/ports/draw.ts';
import type { KitCompiler } from '../../../src/kit/ports/kit-compiler.ts';
import { PLUGIN_ROOT, projectKitsDir } from '../../../src/shared/index.ts';
import { renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import {
  type FakePackage,
  type Json,
  layeredStore,
  tempProject,
  writeProjectKit,
  writeText,
} from '../helpers/project-kit.ts';

export const PACKAGE = '@acme/ng';
export const VERSION = '3.1.0';
export const KIT_ID = 'ng';
/** The kit folder as a path from the project's root, as an entry's `project.styles` names it. */
export const KIT_FOLDER = '.kitvas/kits/ng';

export const REACT: Record<string, FakePackage> = {
  react: { version: '19.3.1' },
  'react-dom': { version: '19.3.1' },
};

/** A compiled component that is exported, done and has its own sheet; `extra` changes any part. */
export function component(name: string, extra: Partial<CompiledComponent> = {}): CompiledComponent {
  return {
    name,
    selector: `acme-${name.toLowerCase()}`,
    exported: true,
    state: 'done',
    why: null,
    share: 1,
    host: { tags: ['div'], role: null },
    controls: [],
    scoped: true,
    props: [],
    pairs: [],
    examples: [],
    leftOut: [],
    open: [],
    definitions: [],
    sheet: `components/${name}.css`,
    uses: [],
    styledBy: [],
    file: 'fesm2022/acme-ng.mjs',
    ...extra,
  };
}

/** How the source's own markup stands an example of `name` titled `title`, alone and read for nothing. */
export const mountOf = (name: string, title: string): CompiledMount => {
  const tag = `acme-${name.toLowerCase()}`;
  return {
    markup: `<${tag} data-kv-scope="${name}">${title}</${tag}>`,
    imports: [{ name, from: PACKAGE }],
    frame: ['', ''],
    reads: [],
  };
};

/** An example of component `name`; without an original it waits for its open values. */
export const example = (
  name: string,
  title: string,
  code: string,
  original: string | null,
): CompiledExample => ({
  title,
  code,
  imports: [name],
  original,
  notCompared: original === null ? 'open values not filled' : null,
  mount: mountOf(name, title),
});

/** An open member that changes no look: an attribute the component's sheets never name. */
export const behaviourMember = (name: string): CompiledOpen => ({
  name,
  readBy: 'attribute',
  where: 'div[id]',
  look: false,
  called: false,
  source: `this.${name}`,
});

/** The skeleton of a behaviour file that names `members`, as the compiler leaves it. */
export const behaviourSkeleton = (name: string, members: string[]): string =>
  [
    SKELETON,
    `export function use${name}() {`,
    '  return {',
    ...members.map((member) => `    ${member}: undefined,`),
    '  };',
    '}',
    '',
  ].join('\n');

/** The marker the skeleton writes for a member not filled yet. */
export const fillMarker = (member: string): { $fill: string } => ({
  $fill: `${member} as the view reads it`,
});

/** The skeleton of a values file: each example's title with a fill marker for each member. */
export const valuesSkeleton = (examples: Record<string, string[]>): string => {
  const shape = Object.fromEntries(
    Object.entries(examples).map(([title, members]) => [
      title,
      Object.fromEntries(members.map((member) => [member, fillMarker(member)])),
    ]),
  );
  return `${JSON.stringify(shape, null, 2)}\n`;
};

/** The files the back end gives one component, in the shape of its description. */
function filesOf(one: CompiledComponent): CompiledFile[] {
  const files: CompiledFile[] = [];
  if (one.state !== 'not-compiled') {
    files.push({
      path: `components/${one.name}.tsx`,
      text: `export function ${one.name}() {\n  return null;\n}\n`,
    });
  }
  if (one.sheet !== null) {
    files.push({ path: one.sheet, text: `.acme-${one.name.toLowerCase()} { display: block; }\n` });
  }
  const members = [...new Set(one.open.map((entry) => entry.name))];
  if (members.length > 0) {
    files.push({
      path: `components/${one.name}.behaviour.ts`,
      text: behaviourSkeleton(one.name, members),
    });
  }
  const look = [...new Set(one.open.filter((entry) => entry.look).map((entry) => entry.name))];
  const waiting = one.examples.filter((each) => each.original === null);
  if (look.length > 0 && waiting.length > 0) {
    files.push({
      path: `components/${one.name}.values.json`,
      text: valuesSkeleton(Object.fromEntries(waiting.map((each) => [each.title, look]))),
    });
  }
  for (const [index, each] of one.examples.entries()) {
    if (each.original === null) continue;
    files.push({ path: `originals/${one.name}.${index + 1}.html`, text: `${each.original}\n` });
  }
  return files;
}

const byPath = (a: CompiledFile, b: CompiledFile): number =>
  a.path < b.path ? -1 : Number(a.path > b.path);

/** A description of `@acme/ng` with these components, their files and the shared sheets. */
export function compiledOf(
  components: CompiledComponent[],
  extra: { sheets?: string[]; skipped?: Compiled['skipped'] } = {},
): Compiled {
  const sheets = extra.sheets ?? [];
  const files = [
    { path: 'components/compiled.ts', text: 'export const compiled = 1;\n' },
    ...components.flatMap(filesOf),
    ...sheets.map((path) => ({ path, text: '.acme-typography { font-family: serif; }\n' })),
  ].sort(byPath);
  return {
    source: { package: PACKAGE, version: VERSION },
    components,
    files,
    sheets,
    skipped: extra.skipped ?? [],
    reference: { technology: 'angular', entries: [PACKAGE], free: [] },
    styles: [],
  };
}

/** The description with the text of some files replaced, as a later compile might give it. */
export function replaceFiles(compiled: Compiled, texts: Record<string, string>): Compiled {
  return {
    ...compiled,
    files: compiled.files.map((file) => ({ path: file.path, text: texts[file.path] ?? file.text })),
  };
}

/** Why the hand description's Table is not compiled: the first line of its parse error. */
export const TABLE_WHY =
  'Unexpected character "EOF" (Do you have an unescaped "{" in your template?)';

/**
 * The hand-written description, in IR order: Button (done, draws the private Ripple, one example
 * left out by the cap), Ripple (not exported), Checkbox (behaviour open, a two-way pair, draws
 * Ripple), Chip (look open, its example waits for its values) and Table (not compiled).
 */
export function handCompiled(): Compiled {
  return compiledOf(
    [
      component('Button', {
        selector: 'button[acme-button], a[acme-button]',
        host: { tags: ['button', 'a'], role: null },
        props: [
          { name: 'color', type: 'enum', values: ['primary', 'accent'], default: 'primary' },
          { name: 'disabled', type: 'boolean', default: false },
          { name: 'children', type: 'node' },
        ],
        examples: [
          example(
            'Button',
            'Primary',
            '<Button color="primary">Save</Button>',
            '<button class="acme-button acme-primary">Save</button>',
          ),
          example(
            'Button',
            'Accent',
            '<Button color="accent">Save</Button>',
            '<button class="acme-button acme-accent">Save</button>',
          ),
        ],
        leftOut: ['Disabled'],
        uses: ['Ripple'],
        file: 'fesm2022/button.mjs',
      }),
      component('Ripple', { selector: '[acmeRipple]', exported: false, file: 'fesm2022/core.mjs' }),
      component('Checkbox', {
        state: 'behaviour',
        share: 0.75,
        controls: ['input'],
        props: [
          { name: 'checked', type: 'boolean', default: false },
          { name: 'onCheckedChange', type: 'callback' },
          { name: 'children', type: 'node' },
        ],
        pairs: [{ value: 'checked', onChange: 'onCheckedChange' }],
        examples: [
          example(
            'Checkbox',
            'Checked',
            '<Checkbox checked>Remember me</Checkbox>',
            '<div class="acme-checkbox"><input type="checkbox" checked>Remember me</div>',
          ),
        ],
        open: [
          {
            name: '_inputId',
            readBy: 'attribute',
            where: 'input[id]',
            look: false,
            called: false,
            source: 'this._inputId',
          },
          {
            name: '_onInputClick',
            readBy: 'listener',
            where: 'input (click)',
            look: false,
            called: true,
            source: '_onInputClick($event)',
          },
        ],
        definitions: [
          { name: '_inputId', text: "_inputId = this.id + '-input';" },
          {
            name: '_onInputClick',
            text: '_onInputClick(event) {\n  event.stopPropagation();\n  this._toggle();\n}',
          },
        ],
        uses: ['Ripple'],
        file: 'fesm2022/checkbox.mjs',
      }),
      component('Chip', {
        state: 'look',
        share: 0.5,
        host: { tags: ['span'], role: null },
        props: [{ name: 'children', type: 'node' }],
        examples: [example('Chip', 'Default', '<Chip>Tag</Chip>', null)],
        open: [
          {
            name: '_hasFocus',
            readBy: 'class',
            where: 'span.acme-chip-focused',
            look: true,
            called: true,
            rest: false,
            source: '_hasFocus()',
          },
        ],
        definitions: [{ name: '_hasFocus', text: '_hasFocus = signal(false);' }],
        file: 'fesm2022/chips.mjs',
      }),
      component('Table', {
        state: 'not-compiled',
        why: TABLE_WHY,
        share: 0,
        file: 'fesm2022/table.mjs',
      }),
    ],
    {
      sheets: ['styles/compiled/Typography.css'],
      skipped: [{ name: 'AcmeBase', why: 'a base class with no selector' }],
    },
  );
}

/** The one component of `handCompiled` with this name. */
export function handComponent(name: string): CompiledComponent {
  const found = handCompiled().components.find((one) => one.name === name);
  if (found === undefined) throw new Error(`no component ${name} in the hand description`);
  return found;
}

/** A hand IR of `@acme/ng`: one done component with a default slot, and one style loader. */
export function handIr(): Ir {
  return {
    source: { package: PACKAGE, version: VERSION },
    technology: 'angular',
    entries: [PACKAGE],
    styles: [],
    free: [],
    components: [
      {
        name: 'Badge',
        selector: 'acme-badge',
        origin: { file: 'fesm2022/badge.mjs', kind: 'component' },
        host: {
          tags: ['acme-badge'],
          classes: ['acme-badge'],
          attributes: {},
          bound: [],
          listeners: [],
        },
        props: [],
        events: [],
        state: [],
        slots: [{ name: null, select: null }],
        template: [{ kind: 'slot', name: null, fallback: [] }],
        styles: ['.acme-badge { display: inline-block; color: #b00020; }'],
        scoping: 'emulated',
        open: [],
        counts: { parts: 1, written: 1 },
        exported: true,
        definitions: [],
        why: null,
        stand: { from: PACKAGE, opens: ['<acme-badge'], gives: {}, inside: null },
      },
    ],
    sheets: [{ name: 'AcmeTypography', css: '.acme-typography { font-family: serif; }' }],
    skipped: [],
  };
}

/** What the back end makes of the hand IR. */
export const describedCompiled = (): Compiled => describeIr(handIr(), () => undefined);

/** What one call of the fake compiler was handed; `drawn` only in a pass after the run. */
export type CompileCall = {
  project: string;
  pkg: string;
  values: (name: string) => string | undefined;
  drawn: ((component: string, index: number) => Drawn | undefined) | undefined;
};

/** A compile's two answers: as read from the source, and with what the package drew at rest. */
export type Passes = { read: Compiled; measured: Compiled };

/**
 * A compiler that hands out `results` one for each compile without the package's drawing, the
 * last one again for every later one; `undefined` is a package no front end reads. A compile with
 * the drawing answers as the compile before it, `measured` for `Passes`. A description without
 * `failed` gets none.
 */
export function fakeCompiler(
  ...results: (Compiled | KitCompiled | Passes | undefined)[]
): KitCompiler & { calls: CompileCall[] } {
  const calls: CompileCall[] = [];
  return {
    calls,
    compile(project, pkg, values, drawn) {
      calls.push({ project, pkg, values, drawn });
      const read = calls.filter((call) => call.drawn === undefined).length;
      const result = results[Math.min(Math.max(read, 1), results.length) - 1];
      const answer =
        result === undefined || !('measured' in result)
          ? result
          : drawn === undefined
            ? result.read
            : result.measured;
      const dir = join(project, 'node_modules', ...pkg.split('/'));
      return Promise.resolve(answer === undefined ? undefined : { failed: [], dir, ...answer });
    },
    describe: () => Promise.resolve(undefined),
    vue: () => undefined,
    vueFolder: () => Promise.resolve(undefined),
    sheetFile: (_project, specifier) => specifier,
  };
}

/** The kit.json `kit new --from code:npm:@acme/ng` writes before the compile; `extra` replaces parts. */
export function packageKitJson(extra: Json = {}): Json {
  return {
    schemaVersion: 1,
    id: KIT_ID,
    name: KIT_ID,
    version: VERSION,
    source: { type: 'code', package: PACKAGE, version: VERSION, styles: [], urls: [] },
    framework: 'react',
    runtime: {
      packages: [
        { name: 'react', version: '19.3.1' },
        { name: 'react-dom', version: '19.3.1' },
      ],
      entry: 'generated/kit.ts',
      styles: { files: [], generated: 'none', imports: [] },
      providers: [],
      clientOnly: false,
    },
    tokens: { file: 'json/tokens.json', format: 'dtcg-2025.10' },
    helpers: [],
    styleProps: [],
    components: [],
    gaps: [],
    ...extra,
  };
}

/** A project with `@acme/ng` and React installed and the package kit's skeleton, plus `files` in it. */
export function packageProject(
  kitJson: Json = packageKitJson(),
  files: Record<string, string> = {},
): string {
  const project = tempProject({}, { [PACKAGE]: { version: VERSION }, ...REACT });
  writeProjectKit(project, kitJson, { 'json/tokens.json': '{}\n', ...files });
  return project;
}

/** The kit folder of `ng` in the project. */
export const kitDir = (project: string): string => join(projectKitsDir(project), KIT_ID);

/** The text of a file of the kit `ng`, by its kit path. */
export const kitText = (project: string, path: string): string =>
  readFileSync(join(kitDir(project), ...path.split('/')), 'utf8');

/** Writes a file into the kit `ng`, as an agent or the base tailor would. */
export const writeKitFile = (project: string, path: string, text: string): void =>
  writeText(join(kitDir(project), ...path.split('/')), text);

/** The parts of the kit's kit.json these tests read. */
export type RawKit = {
  components: (Json & { name: string })[];
  runtime: { styles: { files: string[] } };
  source: { styles: string[] };
};

export function readKit(project: string): RawKit {
  const raw: unknown = JSON.parse(kitText(project, 'kit.json'));
  return raw as RawKit;
}

/** A value as it reads back from JSON: no key holds `undefined`. */
export const asJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

export const compileDeps = (
  project: string,
  compiler: KitCompiler,
  kitWriter: KitWriter = createFolderKitWriter(projectKitsDir(project)),
  reference?: PackageReference,
): CompileWriteDeps => ({
  kits: layeredStore(project),
  kitWriter,
  compiler,
  reference,
  projectFiles: createProjectFiles,
});

/** The style text the fake package's framework puts in the page. */
export const PACKAGE_CSS = '.pkg-button { color: #0b57d0; }\n';

/** Every example of the description, under its key, in its order. */
export const examplesOf = (compiled: Compiled): { key: string; name: string; title: string }[] =>
  compiled.components.flatMap((one) =>
    one.examples.map((each, index) => ({
      key: exampleKey(one.name, index),
      name: one.name,
      title: each.title,
    })),
  );

/** What the fake package draws for an example of `name` titled `title`: its root, marked. */
export const drawnHtml = (name: string, title: string): string =>
  `<div data-kv-scope="${name}" class="pkg-${name.toLowerCase()}">${title}</div>`;

/**
 * A run that drew every example of the description, but those `refused` names by key with the
 * package's words; each drawn one read no value.
 */
export function drawAll(compiled: Compiled, refused: Record<string, string> = {}): ReferenceRun {
  const examples = examplesOf(compiled).map(({ key, name, title }): ReferenceDrawn => {
    const why = refused[key];
    return why === undefined
      ? { key, state: 'drawn', html: drawnHtml(name, title), values: {} }
      : { key, state: 'refused', why };
  });
  return { state: 'ran', examples, css: PACKAGE_CSS, written: [] };
}

/**
 * The reference of an Angular package that hands out `runs` one call each, the last one again for
 * every later call.
 */
export function fakeReference(
  ...runs: ReferenceRun[]
): PackageReference & { requests: AngularRequest[] } {
  const requests: AngularRequest[] = [];
  return {
    requests,
    run(request) {
      if (request.technology !== 'angular') throw new Error('not a request of this package');
      requests.push(request);
      const run = runs[Math.min(requests.length, runs.length) - 1];
      return Promise.resolve(run ?? { state: 'not-run', why: 'no browser' });
    },
  };
}

/** A kit writer that also lists every path written and removed, in order. */
export function recording(writer: KitWriter): {
  writer: KitWriter;
  written: string[];
  removed: string[];
} {
  const written: string[] = [];
  const removed: string[] = [];
  return {
    written,
    removed,
    writer: {
      ...writer,
      writeText(id, relPath, text) {
        written.push(relPath);
        writer.writeText(id, relPath, text);
      },
      remove(id, relPath) {
        removed.push(relPath);
        writer.remove(id, relPath);
      },
    },
  };
}

/**
 * The `kitvas kit` command over the project `cwd`, with this compiler and package reference, and a
 * browser that draws the examples of `kit compile` as `draw` says (none by default); `packageFacts`
 * only for a Vue package.
 */
export function kitCli(
  cwd: string,
  compiler: KitCompiler,
  reference?: PackageReference,
  draw: DrawExamples = () => Promise.resolve(undefined),
  packageFacts: PackageFacts = { read: () => Promise.reject(new Error('no Vue package here')) },
) {
  const out: string[] = [];
  const err: string[] = [];
  const io = {
    out: (text: string) => out.push(text),
    err: (text: string) => err.push(text),
    cwd,
    home: tempDir(),
    localesDir: join(PLUGIN_ROOT, 'locales'),
  };
  const command = createKitCommand({
    kits: layeredStore(cwd),
    kitWriter: createFolderKitWriter(projectKitsDir(cwd)),
    projectFiles: createProjectFiles,
    render: renderTools,
    verify: () => Promise.reject(new Error('verify is not used here')),
    scan: () => Promise.reject(new Error('scan is not used here')),
    crop: () => Promise.reject(new Error('crop is not used here')),
    previews: () => Promise.reject(new Error('previews is not used here')),
    scale: () => Promise.reject(new Error('scale is not used here')),
    colors: () => Promise.reject(new Error('colors is not used here')),
    compiler,
    reference,
    packageFacts,
    root: () => Promise.resolve(undefined),
    draw,
  });
  return {
    out,
    err,
    run: (...argv: string[]) => runCli(['kit', ...argv], [command], io),
    /** The `data` of the last answer printed with `--json`. */
    data: (): unknown => (JSON.parse(out.at(-1) ?? '') as { data: unknown }).data,
    /** The error of the last failure printed with `--json`. */
    failure: (): { code: string; message: string } =>
      (JSON.parse(err.at(-1) ?? '') as { error: { code: string; message: string } }).error,
  };
}

/** The description with the first line the compiler writes at the top of each view. */
export function withCompiledViews(compiled: Compiled): Compiled {
  const views = compiled.files.filter((file) => /^components\/[^./]+\.tsx$/.test(file.path));
  return replaceFiles(
    compiled,
    Object.fromEntries(
      views.map((file) => [
        file.path,
        `// Compiled from ${file.path} of ${PACKAGE}. Written again on every run.\n${file.text}`,
      ]),
    ),
  );
}

/** The hand description as a later release gives it: `change` edits its components. */
export function laterRelease(
  change: (one: Compiled['components'][number]) => Compiled['components'][number] | undefined,
  version: string = VERSION,
): Compiled {
  const hand = handCompiled();
  const later = compiledOf(
    hand.components.flatMap((one) => {
      const changed = change(one);
      return changed === undefined ? [] : [changed];
    }),
    { sheets: hand.sheets, skipped: hand.skipped },
  );
  return withCompiledViews({ ...later, source: { package: PACKAGE, version } });
}

/** The line a pass with the package's drawing adds to the view of a component that took a fact. */
export const MEASURED_LINE = "// A class measured in the package's own render.";

/**
 * The description as a pass with the package's drawing gives it: each of `names` took a fact, so
 * its view ends with `MEASURED_LINE`.
 */
export function withFacts(compiled: Compiled, names: readonly string[]): Compiled {
  const views = compiled.files.filter((file) =>
    names.some((name) => file.path === `components/${name}.tsx`),
  );
  return replaceFiles(
    compiled,
    Object.fromEntries(views.map((file) => [file.path, `${file.text}${MEASURED_LINE}\n`])),
  );
}
