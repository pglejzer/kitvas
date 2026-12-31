// Use case: `kitvas kit verify`. Six steps hold a kit against the design system it describes;
// the answer is also left in the kit's catalog folder for the studio.

import { join } from 'node:path';
import { serializeJson } from '../../drafts/index.ts';
import {
  type KitStore,
  type KitWriter,
  type LoadedKit,
  loadKit,
  type ProjectFiles,
  parseReference,
  REFERENCE_FILE,
  runsItsSource,
} from '../../kit/index.ts';
import {
  type BuildFs,
  type Bundler,
  buildCatalog,
  type ProjectStyles,
  type StylePipeline,
  type UtilityCss,
} from '../../render/index.ts';
import { catalogDir, isRecord, KitvasError } from '../../shared/index.ts';
import { comparedLevels, type Drawn } from '../domain/kit/compared.ts';
import {
  type LookEntry,
  type OriginalEntry,
  VERIFY_FILE,
  VERIFY_ONLY_FILE,
  type VerifyFile,
  type VerifyIssue,
  type VerifyStep,
} from '../domain/kit/kit-verify.ts';
import type { Browser } from '../ports/browser.ts';
import type { FixLog } from '../ports/fix-log.ts';
import type { TypeChecker } from '../ports/type-checker.ts';
import { recordKitFixes } from './record-fixes.ts';
import { type ParsedExample, parseExamples } from './verify/example-parse.ts';
import { importsStep } from './verify/imports.ts';
import { isWritten, lookStep } from './verify/look.ts';
import { originalStep } from './verify/original.ts';
import { type RenderResult, renderStep } from './verify/render.ts';
import { schemaStep } from './verify/schema.ts';
import { type Pages, SKIPPED, type StepResult } from './verify/step.ts';
import { mappedVariables, tokensStep, writtenTokensStep } from './verify/tokens.ts';
import { refusedKeys, typesStep } from './verify/types.ts';

/** Told after each example of `render` and each component of `look` and `original`. */
export type VerifyProgress = (step: VerifyStep, done: number, total: number) => void;

export type VerifyDeps = {
  kits: KitStore;
  kitWriter: KitWriter;
  /** The disk of a project, for the paths and packages a project kit names. */
  projectFiles(project: string): ProjectFiles;
  /** The same tools `kitvas build` gets, passed on to the catalog build. */
  render: {
    bundler: Bundler;
    styles: StylePipeline;
    fs: BuildFs;
    runtimeFiles: string[];
    utility: UtilityCss;
  };
  types: TypeChecker;
  /** Compiles the style files of a `code` kit's project, for the step `original`. */
  projectStyles: ProjectStyles;
  /** Without one, `render`, `tokens` and `look` are skipped with a note. */
  browser?: Browser | undefined;
  /** The most pages `render`, `look` and `original` keep open at once; the answer is the same. */
  pages: number;
  progress?: VerifyProgress | undefined;
  /** Where the problems a whole run fixed are kept (ADR 0110); without one, none are. */
  fixLog?: FixLog | undefined;
  now(): Date;
};

type PageSteps = {
  render: RenderResult;
  tokens: StepResult;
  look: StepResult & { look?: LookEntry[] };
  original: StepResult & { originals?: OriginalEntry[]; drawn?: Drawn[] };
  notes: string[];
};

const NO_BROWSER: PageSteps = {
  render: SKIPPED,
  tokens: SKIPPED,
  look: SKIPPED,
  original: SKIPPED,
  notes: ['kits.verify.noBrowser'],
};

type PageInput = {
  loaded: LoadedKit;
  kitId: string;
  dir: string;
  examples: ParsedExample[];
  /** Keys of the examples `types` reported. */
  reported: ReadonlySet<string>;
  /** The components a part of the kit is verified for; undefined for the whole kit. */
  only: ReadonlySet<string> | undefined;
};

/** The name of the component an example key (`Button.2`) belongs to. */
const componentOf = (key: string): string => key.slice(0, key.lastIndexOf('.'));

/** A kit learned from pages that move, with no motion of its own: the stills of `look` hide that. */
function lostMotion(deps: VerifyDeps, loaded: LoadedKit, kitId: string): boolean {
  if (loaded.kit.source.type !== 'web') return false;
  const scans = join(loaded.dir, 'source', 'web');
  const { fs } = deps.render;
  const moved = fs.listFiles(scans).some((file) => {
    if (!file.endsWith('/facts.json')) return false;
    const facts: unknown = JSON.parse(fs.readText(join(scans, file)) ?? 'null');
    return isRecord(facts) && Array.isArray(facts.motion) && facts.motion.length > 0;
  });
  if (!moved) return false;
  const declares = /(?:^|[;{\s])(?:transition|animation)(?:-[a-z]+)*\s*:/;
  return !['components', 'styles'].some((dir) =>
    Object.entries(deps.kits.readTree?.(kitId, dir) ?? {}).some(
      ([path, css]) => path.endsWith('.css') && declares.test(css),
    ),
  );
}

/** `render`, `tokens` and `look`: one catalog build and one browser for both, closed whatever happens. */
async function pageSteps(deps: VerifyDeps, input: PageInput): Promise<PageSteps> {
  const { loaded, kitId, dir, examples, reported, only } = input;
  if (!deps.browser) return NO_BROWSER;
  let session: Awaited<ReturnType<Browser['open']>>;
  try {
    session = await deps.browser.open();
  } catch (error) {
    if (!(error instanceof KitvasError && error.code === 'BROWSER_MISSING')) throw error;
    return NO_BROWSER;
  }
  try {
    if (!session.inspect) return NO_BROWSER;
    const inspect = session.inspect.bind(session);
    // The probe makes a Tailwind build define the mapped variables even when no class uses them.
    const whole = await buildCatalog(
      { kits: deps.kits, ...deps.render, kitWriter: deps.kitWriter },
      kitId,
      dir,
      { probe: mappedVariables(loaded) },
    );
    // A part of the kit: the steps that open an example see the named components' examples alone.
    const named = (key: string): boolean => only === undefined || only.has(componentOf(key));
    const build = {
      ...whole,
      shown: whole.shown.filter(named),
      skipped: whole.skipped.filter(named),
    };
    const { bundler } = deps.render;
    const pages = (step: VerifyStep): Pages => ({
      limit: deps.pages,
      progress: (done, total) => deps.progress?.(step, done, total),
    });
    // Every component is measured for the class it takes; a written kit's are kitvas's to fix, so
    // each must also hand on its element id (W10).
    const components = loaded.kit.components
      .map((component, index) => ({
        name: component.name,
        path: `components.${index}`,
        listed: component.styling.includes('className'),
      }))
      .filter(({ name }) => only === undefined || only.has(name));
    const record = parseReference(deps.render.fs.readText(join(loaded.dir, REFERENCE_FILE)));
    const entries = Object.entries(record?.examples ?? {});
    const heldWhole = new Set(
      entries
        .filter(([, drawn]) => drawn.by === 'package' && drawn.whole === true)
        .map(([key]) => componentOf(key)),
    );
    const packageErrors = new Map(
      entries.flatMap(([key, drawn]): [string, string[]][] =>
        drawn.by === 'package' && drawn.errors ? [[key, drawn.errors]] : [],
      ),
    );
    const render = await renderStep({
      build,
      dir,
      examples,
      reported,
      heldWhole,
      packageErrors,
      inspect,
      bundler,
      forwards: isWritten(loaded) && !runsItsSource(loaded.kit) ? components : [],
      compiled: runsItsSource(loaded.kit),
      components,
      tokens: loaded.tokens,
      ...pages('render'),
    });
    const tokens = await tokensStep({ loaded, build: whole, inspect });
    // Each skipped step names its reason once.
    const notes: string[] = [];
    if (tokens.state === 'skipped') {
      notes.push(
        loaded.kit.tokens.cssVars === undefined || mappedVariables(loaded).length === 0
          ? 'kits.verify.noTokenMap'
          : 'kits.verify.noPage',
      );
    }
    if (!isWritten(loaded)) {
      return {
        render,
        tokens,
        look: SKIPPED,
        original: SKIPPED,
        notes: [...notes, 'kits.verify.notWritten'],
      };
    }
    if (lostMotion(deps, loaded, kitId)) notes.push('kits.verify.noMotion');
    // A written kit is held to its references; a browser that cannot capture says so.
    const { capture, measure } = session;
    const isCode = loaded.kit.source.type === 'code';
    // A `code` kit with no picture of the app has nothing to look at: `original` is its comparison.
    const pictured = loaded.kit.components.some((component) =>
      component.examples.some((example) => example.reference !== undefined),
    );
    let look: PageSteps['look'] = SKIPPED;
    if (isCode && !pictured) {
      notes.push('kits.verify.noPictures');
    } else if (capture) {
      // The adapter writes the screenshots here; the folder has to exist.
      deps.render.fs.writeText(join(dir, 'look', '.gitkeep'), '');
      look = await lookStep({
        loaded,
        build,
        dir,
        examples,
        capture: (input) => capture.call(session, input),
        ...pages('look'),
      });
    } else {
      notes.push('kits.verify.noBrowser');
    }
    // The copies of a `code` kit are also compared with the originals kitvas draws.
    let original: PageSteps['original'] = SKIPPED;
    if (isCode) {
      if (measure) {
        original = await originalStep({
          loaded,
          build,
          dir,
          examples,
          measure: (input) => measure.call(session, input),
          projectStyles: deps.projectStyles,
          fs: deps.render.fs,
          ...pages('original'),
        });
      } else {
        notes.push('kits.verify.originalNoBrowser');
      }
    }
    return { render, tokens, look, original, notes };
  } finally {
    await session.close();
  }
}

/** One problem met by two steps (a module that does not resolve) is listed where it came first. */
function withoutRepeats(issues: VerifyIssue[]): VerifyIssue[] {
  const seen = new Set<string>();
  return issues.filter((issue) => {
    const id = JSON.stringify([issue.path, issue.key, issue.params]);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * Changes the `styling` of each named entry in a project kit's kit.json as it is on disk, so no
 * default of the contract leaks into it; nothing else changes. `className` is added after what the
 * entry lists, or taken away. A built-in kit is not the project's to change, and an addition has no
 * entry there. True when it wrote.
 */
function setClassName(
  deps: VerifyDeps,
  kitId: string,
  names: readonly string[],
  take: 'add' | 'remove',
): boolean {
  const files = deps.kits.read(kitId);
  const json = files?.project === undefined ? undefined : files.kitJson;
  if (!isRecord(json) || !Array.isArray(json.components)) return false;
  let changed = false;
  const components = json.components.map((entry: unknown) => {
    if (!isRecord(entry) || typeof entry.name !== 'string' || !names.includes(entry.name)) {
      return entry;
    }
    changed = true;
    const styling: unknown[] = Array.isArray(entry.styling) ? entry.styling : [];
    const next =
      take === 'add' ? [...styling, 'className'] : styling.filter((one) => one !== 'className');
    return { ...entry, styling: next };
  });
  if (changed) {
    const text = `${JSON.stringify({ ...json, components }, null, 2)}\n`;
    deps.kitWriter.writeText(kitId, 'kit.json', text);
  }
  return changed;
}

/**
 * Runs the six steps, writes verify.json into `catalogDir(project, kitId)` and returns it.
 * A kit that is not there throws `KIT_NOT_FOUND`; everything else is in the answer.
 *
 * With `only`, the steps that open an example in a browser (`render`, `look`, `original`) run
 * for the named components alone; the answer names them and is written to `verify-only.json`, so
 * `verify.json` stays the last whole run's. A name the kit lacks throws `KIT_COMPONENT_NOT_FOUND`.
 */
export async function verifyKit(
  deps: VerifyDeps,
  kitId: string,
  project: string,
  only?: readonly string[],
): Promise<VerifyFile> {
  const { fs, bundler } = deps.render;
  const schema = schemaStep(deps, kitId);
  const dir = catalogDir(project, kitId);
  let imports = SKIPPED;
  let types = SKIPPED;
  // The steps after `schema` are not run for a kit that failed it; the issues say why.
  let page: PageSteps = {
    render: SKIPPED,
    tokens: SKIPPED,
    look: SKIPPED,
    original: SKIPPED,
    notes: ['kits.verify.afterSchema'],
  };

  let { loaded } = schema;
  // A written kit's component files: its `tokens` reads them, the log of fixes compares them.
  const tree = deps.kits.readTree?.(kitId, 'components') ?? {};
  const part = only === undefined ? undefined : new Set(only);
  if (loaded && schema.state === 'passed') {
    for (const name of part ?? []) {
      if (!loaded.kit.components.some((component) => component.name === name)) {
        throw new KitvasError('KIT_COMPONENT_NOT_FOUND', { id: kitId, name });
      }
    }
    // The bundler and tsc are given the folder as their working directory: it has to exist.
    if (!fs.exists(dir)) fs.writeText(join(dir, 'build', 'json', '.gitkeep'), '');
    const examples = await parseExamples(bundler, loaded.kit);
    imports = await importsStep({ loaded, dir, bundler });
    types = await typesStep({ loaded, dir, examples, types: deps.types, bundler, fs });
    page = await pageSteps(deps, {
      loaded,
      kitId,
      dir,
      examples,
      reported: refusedKeys(types.issues),
      only: part,
    });
    // What `render` measured is kept in kit.json; the answer is the kit's as it is now.
    const { takesClass, dropsClass } = page.render;
    const added = takesClass !== undefined && setClassName(deps, kitId, takesClass, 'add');
    const removed = dropsClass !== undefined && setClassName(deps, kitId, dropsClass, 'remove');
    if (added || removed) loaded = loadKit(deps.kits, kitId);
    // A written kit has no variables of a design system to read: its `tokens` holds the names its
    // components use, and needs no browser. One that runs its source's code has them on the page.
    if (isWritten(loaded) && !runsItsSource(loaded.kit)) {
      page = {
        ...page,
        tokens: writtenTokensStep(loaded, tree),
        notes: page.notes.filter((note) => note !== 'kits.verify.noTokenMap'),
      };
    }
  }

  const steps = {
    schema: schema.state,
    imports: imports.state,
    types: types.state,
    render: page.render.state,
    tokens: page.tokens.state,
    look: page.look.state,
    original: page.original.state,
  };
  // What a part of the kit did not open is no finding of this run: a step still names every
  // component (one with no reference, one that was not drawn).
  const inPart = (name: string): boolean => part === undefined || part.has(name);
  const ofPart = (issues: VerifyIssue[]): VerifyIssue[] =>
    issues.filter((issue) => {
      const index = /^components\.(\d+)/.exec(issue.path)?.[1];
      const name = index === undefined ? undefined : loaded?.kit.components[Number(index)]?.name;
      return name === undefined || inPart(name);
    });
  const scores = (page.look.look ?? []).filter((entry) => inPart(componentOf(entry.key)));
  const originals = (page.original.originals ?? []).filter((entry) =>
    inPart(componentOf(entry.key)),
  );
  // Only a run that compared copies with originals says how each component was compared.
  const record = loaded && parseReference(fs.readText(join(loaded.dir, REFERENCE_FILE)));
  const packaged = new Set(
    Object.entries(record ? record.examples : {})
      .filter(([, drawn]) => drawn.by === 'package')
      .map(([key]) => key),
  );
  const compared =
    loaded && page.original.state !== 'skipped'
      ? {
          originals,
          compared: comparedLevels(
            loaded.kit,
            scores,
            originals,
            page.original.drawn ?? [],
            packaged,
          ).filter((entry) => inPart(entry.component)),
        }
      : {};
  const file: VerifyFile = {
    schemaVersion: 3,
    kit: kitId,
    // No hash without a readable kit.json: any later hash differs, so the studio asks again.
    hash: loaded?.hash ?? '',
    at: deps.now().toISOString(),
    valid: !Object.values(steps).includes('failed'),
    steps,
    issues: withoutRepeats([
      ...schema.issues,
      ...imports.issues,
      ...types.issues,
      ...page.render.issues,
      ...page.tokens.issues,
      ...ofPart(page.look.issues),
      ...ofPart(page.original.issues),
    ]),
    notes: page.notes,
    // Only a run that scored something leaves scores: the file of a kit without references has none.
    ...(page.look.state === 'skipped' ? {} : { look: scores }),
    ...compared,
    ...(only === undefined ? {} : { only: [...only] }),
  };
  if (only === undefined) {
    // What this run fixed, against the last whole run before its answer is written over. A run of
    // a part of the kit records nothing, so each fix is recorded once.
    if (loaded) {
      recordKitFixes({
        fs,
        log: deps.fixLog,
        dir,
        place: `kits/${kitId}`,
        loaded,
        steps,
        issues: file.issues,
        files: tree,
        at: file.at,
      });
    }
    fs.writeText(join(dir, VERIFY_FILE), serializeJson(file));
  } else fs.writeText(join(dir, VERIFY_ONLY_FILE), serializeJson(file));
  return file;
}
