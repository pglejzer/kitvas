// Composition root: the one place that wires modules together.

import { randomBytes } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, homedir, release } from 'node:os';
import { dirname, join } from 'node:path';
import { createBrowserInstaller } from './checks/adapters/browser/browser-installer.ts';
import { createPlaywrightBrowser } from './checks/adapters/browser/playwright-browser.ts';
import { createPlaywrightHost } from './checks/adapters/browser/playwright-host.ts';
import { createFileFixLog } from './checks/adapters/fixes/file-fix-log.ts';
import { createTscChecker } from './checks/adapters/tsc-checker.ts';
import {
  craftSvgs,
  cropKit,
  drawExamples,
  kitColors,
  kitScale,
  LAYER_SVG_MAX,
  makePreviews,
  measureLayers,
  packageFacts,
  readPreviews,
  referenceRun,
  refuseFailedKit,
  roughSheet,
  SHARED_BROWSER_ENV,
  type StartReworkInput,
  savePattern,
  savePictures,
  scanKit,
  shootReferences,
  startCraft,
  startRework,
  type VerifyProgress,
  verifyKit,
} from './checks/index.ts';
import {
  createBrowserCommand,
  createBuildCommand,
  createCheckCommand,
  createContextCommand,
  createCraftCommand,
  createDecisionsCommand,
  createDoctorCommand,
  createDraftCommand,
  createFlowCommand,
  createHandoffCommand,
  createInboxCommand,
  createKitCommand,
  createLayoutCommand,
  createLinkCommand,
  createMapCommand,
  createRequestCommand,
  createReworkCommand,
  createShareCommand,
  createStudioCommand,
  disposeRenderTools,
  doctorReport,
  guidelinesCommand,
  initCommand,
  type RenderTools,
  runCli,
  statusCommand,
} from './cli/index.ts';
import { createNodeMachine } from './doctor/adapters/node-machine.ts';
import { createFontReader } from './drafts/adapters/fontkit-reader.ts';
import { createFsDraftStore } from './drafts/adapters/fs-draft-store.ts';
import { writeLetters } from './drafts/index.ts';
import { createEsbuildCompiler } from './edit/adapters/esbuild-compiler.ts';
import { createImageFiles, createImageStore } from './edit/adapters/image-files.ts';
import { createNodeHandoffFiles } from './handoff/adapters/node-handoff-files.ts';
import { createNodeProbes } from './handoff/adapters/node-probes.ts';
import { compareHandoff, writeBrief } from './handoff/index.ts';
import { createFolderKitStore } from './kit/adapters/folder-store.ts';
import { createFolderKitWriter } from './kit/adapters/folder-writer.ts';
import { createKitCompiler } from './kit/adapters/kit-compiler.ts';
import { createLayeredKitStore } from './kit/adapters/layered-store.ts';
import { createProjectFiles } from './kit/adapters/project-files.ts';
import { createRootReader } from './kit/adapters/root-reader.ts';
import { type KitStore, outdatedComponents } from './kit/index.ts';
import { createEsbuildBundler } from './render/adapters/esbuild-bundler.ts';
import { createNodeBuildFs } from './render/adapters/node-build-fs.ts';
import { createSassPipeline, type SassPipeline } from './render/adapters/sass-pipeline.ts';
import { scssLookup } from './render/adapters/scss-plugin.ts';
import { createTailwindCss } from './render/adapters/tailwind-css.ts';
import {
  buildDraft,
  createProjectStyles,
  createSassVariables,
  RUNTIME_FILES,
  type SessionBundler,
} from './render/index.ts';
import {
  defaultDepRoots,
  ownPath,
  PLUGIN_ROOT,
  pluginVersion,
  projectKitsDir,
  readDecisionsText,
  readFlows,
  resolveDataDir,
  type Translate,
  workspaceDir,
  writeFlows,
} from './shared/index.ts';
import { createEsbuildAssets } from './studio/adapters/esbuild-assets.ts';
import { createSystemBrowser } from './studio/adapters/system-browser.ts';
import {
  createBuildMemory,
  createLifecycle,
  createTunnelTool,
  fsWatchPort,
  keepBuildFiles,
  serveProject,
} from './studio/index.ts';

export function main(argv: string[]): Promise<number> {
  const cwd = process.cwd();
  const builtinKits = createFolderKitStore(join(PLUGIN_ROOT, 'kits'));
  // Built-in kits first, then the kits this project learned in `.kitvas/kits/`.
  const kitsAt = (project: string): KitStore =>
    createLayeredKitStore(builtinKits, {
      dir: project,
      store: createFolderKitStore(projectKitsDir(project)),
    });
  const kits = kitsAt(cwd);
  const kitWriter = createFolderKitWriter(projectKitsDir(cwd));
  const jsxRuntime = join(PLUGIN_ROOT, 'client', 'jsx', 'jsx-dev-runtime.ts');
  const drafts = {
    kits,
    draftsAt: (dir: string) => createFsDraftStore(join(workspaceDir(dir), 'drafts')),
    projectFiles: createProjectFiles,
  };
  const runtimeFiles = [jsxRuntime, ...RUNTIME_FILES];
  const render = (): RenderTools & { styles: SassPipeline; bundler: SessionBundler } => {
    const roots = defaultDepRoots();
    const styles = createSassPipeline({ roots });
    const fs = createNodeBuildFs();
    return {
      bundler: createEsbuildBundler({ roots, jsxRuntime, sass: styles }),
      styles,
      fs,
      utility: createTailwindCss(),
      kitWriter,
      kitGate: (kit) => refuseFailedKit((path) => fs.readText(path), kit),
      runtimeFiles,
    };
  };
  const dataDir = resolveDataDir({ env: process.env.KITVAS_DATA_DIR, home: homedir() });
  const browsersDir = join(dataDir, 'browsers');
  // A check run as a studio job gets the studio's browser through these two variables.
  const endpoint = process.env[SHARED_BROWSER_ENV.endpoint];
  const shared = endpoint
    ? { endpoint, name: process.env[SHARED_BROWSER_ENV.name] ?? 'chromium' }
    : undefined;
  const browser = () =>
    createPlaywrightBrowser({
      roots: defaultDepRoots(),
      browsersDir,
      ...(shared ? { shared } : {}),
    });
  // Pages open side by side, one core left for the rest of the machine.
  const pages = Math.max(1, Math.min(8, availableParallelism() - 1));
  const types = () => createTscChecker({ roots: defaultDepRoots() });
  // Build tools made for one job and let go after it, whatever happens.
  const withTools = async <T>(job: (tools: ReturnType<typeof render>) => Promise<T>) => {
    const tools = render();
    try {
      return await job(tools);
    } finally {
      await disposeRenderTools(tools);
    }
  };
  // What compiles a project's own style files: a `code` kit's originals (ADR 0093), Sass variables.
  const styleDeps = (tools: ReturnType<typeof render>) => ({
    read: (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : undefined),
    exists: existsSync,
    lookup: scssLookup,
    compile: tools.styles.compileText,
    utility: tools.utility,
  });
  // What every command that opens the examples of a kit needs.
  const drawDeps = (tools: ReturnType<typeof render>) => ({
    kits,
    kitWriter,
    render: tools,
    browser: browser(),
    pages,
  });
  const verify = (
    project: string,
    id: string,
    only?: readonly string[],
    progress?: VerifyProgress,
  ) =>
    withTools((tools) =>
      verifyKit(
        {
          ...drawDeps(tools),
          projectFiles: createProjectFiles,
          projectStyles: createProjectStyles(styleDeps(tools)),
          types: types(),
          progress,
          // The problems a whole run fixed, kept in the project's `.kitvas/` (ADR 0110).
          fixLog: createFileFixLog(workspaceDir(project)),
          now: () => new Date(),
        },
        id,
        project,
        only,
      ),
    );
  // The trial of `kit compile`: the examples of a kit read from types, drawn in its catalog round
  // after round in one session; its build tools live until the session closes.
  const draw = async (project: string, id: string) => {
    const tools = render();
    const drawing = { ...packagePage(tools), types: types() };
    const session = await drawExamples(drawing, project, id).catch(async (error: unknown) => {
      await disposeRenderTools(tools);
      throw error;
    });
    if (session === undefined) {
      await disposeRenderTools(tools);
      return undefined;
    }
    return {
      ...session,
      async close() {
        try {
          await session.close();
        } finally {
          await disposeRenderTools(tools);
        }
      },
    };
  };
  // `kit scan` judges each host by every address it resolves to (private ones are refused).
  const addresses = async (host: string): Promise<string[]> =>
    (await lookup(host, { all: true })).map((entry) => entry.address);
  const scan = (project: string, id: string, options: { urls: string[]; allowPrivate: boolean }) =>
    scanKit({ kits, kitWriter, browser: browser(), lookup: addresses }, project, id, options);
  const crop = (project: string, id: string) => cropKit({ kits, browser: browser() }, project, id);
  // `kit previews` (ADR 0075): a studio job when the editor's Insert pane asks for them.
  const previews = (project: string, id: string) =>
    withTools((tools) =>
      makePreviews({ kits, kitWriter, render: tools, browser: browser() }, id, project),
    );
  // `kit scale`: the values of a kit's drawn examples, counted in the check's browser.
  const scale = (project: string, id: string, draft: string | undefined, t: Translate) =>
    withTools((tools) =>
      kitScale({ ...drawDeps(tools), drafts: drafts.draftsAt(project), t }, project, id, draft),
    );
  // `kit colors`: the colours of a kit's own styles, and a theme judged on its examples.
  const colors = (project: string, id: string, theme: string | undefined, t: Translate) =>
    withTools((tools) => kitColors({ ...drawDeps(tools), t }, id, project, theme));
  // A kit's package, run in offline pages of the check's browser (ADR 0119).
  const packagePage = (tools: ReturnType<typeof render>) => ({
    ...tools,
    ...drawDeps(tools),
    projectStyles: createProjectStyles(styleDeps(tools)),
    projectFiles: createProjectFiles,
    sassVariables: createSassVariables(styleDeps(tools)),
    starter: (name: string) => join(PLUGIN_ROOT, 'client', 'starters', `${name}.ts`),
    makeDir: (path: string) => mkdirSync(ownPath(path), { recursive: true }),
  });
  // For `craft new` and `rework new`: a page read as `kit scan` reads one, images into the draft.
  const startDeps = (project: string, t: Translate) => ({
    drafts: drafts.draftsAt(project),
    kits: kitsAt(project),
    browser: browser(),
    lookup: addresses,
    readFile: createNodeHandoffFiles().readBytes,
    writeFile: (path: string, bytes: Uint8Array): void => {
      mkdirSync(dirname(ownPath(path)), { recursive: true });
      writeFileSync(path, bytes);
    },
    now: () => new Date(),
    t,
  });
  const fontsOf = (project: string) => createFontReader({ roots: defaultDepRoots(), project });
  // `craft export` draws the picked icon or logo from its built board.
  const craftSvg = (project: string, final: Parameters<typeof craftSvgs>[1]) =>
    withTools((tools) =>
      craftSvgs(
        {
          render: { drafts: drafts.draftsAt(project), kits: kitsAt(project), ...tools },
          browser: browser(),
        },
        final,
      ),
    );
  const reworkStart = (project: string, input: StartReworkInput, t: Translate) =>
    startRework(
      {
        ...startDeps(project, t),
        remove: (path) => rmSync(ownPath(path), { recursive: true, force: true }),
      },
      input,
    );
  const browserHost = () => createPlaywrightHost({ roots: defaultDepRoots(), browsersDir });
  const installer = () => createBrowserInstaller({ roots: defaultDepRoots(), browsersDir });
  const version = pluginVersion();
  const studio = {
    draftsAt: drafts.draftsAt,
    openBrowser: createSystemBrowser(),
    lifecycle: (project: string) =>
      createLifecycle({
        dataDir,
        project,
        version,
        bin: join(PLUGIN_ROOT, 'scripts', 'kitvas.ts'),
        env: process.env,
      }),
    serve: (project: string, t: Translate) => {
      // The editor finds elements again and checks its writes with one kept esbuild service.
      const compiler = createEsbuildCompiler(defaultDepRoots());
      // One set of build tools kept loaded for the studio's life: a rebuild after an edit costs no
      // process start.
      const warm = render();
      // The files its builds write are kept for the frame origin, which would wait for the disk.
      const buildMemory = createBuildMemory();
      warm.fs = keepBuildFiles(warm.fs, buildMemory);
      const projectDrafts = drafts.draftsAt(project);
      const projectKits = kitsAt(project);
      const installed = {
        kits: projectKits,
        kitWriter: createFolderKitWriter(projectKitsDir(project)),
        projectFiles: createProjectFiles,
      };
      return serveProject({
        dataDir,
        home: homedir(),
        project,
        version,
        drafts: drafts.draftsAt(project),
        kits: kitsAt(project),
        t,
        assets: createEsbuildAssets({
          roots: defaultDepRoots(),
          clientDir: join(PLUGIN_ROOT, 'client'),
        }),
        browser: () => browserHost().serve(),
        edit: {
          compiler,
          images: createImageFiles(projectDrafts),
          dispose: () => compiler.dispose(),
        },
        imageStore: createImageStore(projectDrafts),
        // Read on each request; the watch is over `.kitvas/`, for the links files and flows.json.
        flows: {
          read: () => readFlows(project),
          save: (file) => writeFlows(project, file),
          watch: fsWatchPort(workspaceDir(project)),
        },
        buildMemory,
        tunnel: createTunnelTool({ dataDir, project, t }),
        // The Insert pane's previews on disk, read on each palette request; jobs make them.
        previews: { read: (kitId) => readPreviews({ kits: projectKits, ...warm }, kitId, project) },
        doctor: () => doctorReport(doctorDeps, { cwd: project, home: homedir(), t }),
        // Read on each kit page: the project's files may change while the studio runs.
        outdated: (kitId) => outdatedComponents(installed, kitId),
        live: {
          watch: fsWatchPort(join(workspaceDir(project), 'drafts')),
          build: async (slug) => {
            const deps = { drafts: projectDrafts, kits: projectKits, ...warm };
            const { built, version, cached, script } = await buildDraft(deps, slug);
            return { ok: built, version, cached, script };
          },
          dispose: () => disposeRenderTools(warm),
        },
      });
    },
  };
  // The doctor's parts, for its command and for the studio's Doctor page.
  const doctorDeps = {
    kits,
    projectFiles: createProjectFiles,
    browser,
    browsersDir,
    lifecycle: studio.lifecycle,
    dataDir,
    machine: createNodeMachine({ roots: defaultDepRoots() }),
    now: () => new Date(),
  };
  const commands = [
    statusCommand,
    initCommand,
    createDecisionsCommand({ kits }),
    createKitCommand({
      kits,
      kitWriter,
      projectFiles: createProjectFiles,
      render,
      verify,
      scan,
      crop,
      previews,
      scale,
      colors,
      compiler: createKitCompiler(),
      reference: {
        run: (request) => withTools((tools) => referenceRun(packagePage(tools), request)),
      },
      packageFacts: {
        read: (request) => withTools((tools) => packageFacts(packagePage(tools), request)),
      },
      root: createRootReader({ roots: defaultDepRoots() }),
      draw,
    }),
    createDraftCommand({
      ...drafts,
      studio: { lifecycle: studio.lifecycle },
      reference: (project, input, t) => shootReferences(startDeps(project, t), input),
    }),
    createCraftCommand({
      ...drafts,
      kitWriter,
      start: (project, input, t) => startCraft(startDeps(project, t), input),
      rough: (project, slug, t) =>
        roughSheet({ drafts: drafts.draftsAt(project), browser: browser(), t }, slug),
      letters: (project, input, t) =>
        writeLetters({ drafts: drafts.draftsAt(project), read: fontsOf(project), t }, input),
      svgs: craftSvg,
    }),
    createReworkCommand({
      ...drafts,
      start: reworkStart,
      images: (project, input, t) => savePictures(startDeps(project, t), input),
      pattern: (input, t) => savePattern(startDeps(input.project, t), input),
    }),
    createLayoutCommand(drafts),
    createLinkCommand(drafts),
    createFlowCommand(drafts),
    createContextCommand({ ...drafts, catalog: { fs: createNodeBuildFs(), runtimeFiles } }),
    createMapCommand(drafts),
    createBuildCommand({ ...drafts, render }),
    createCheckCommand({
      ...drafts,
      render,
      types,
      browser,
      pages,
      fixLog: (project) => createFileFixLog(workspaceDir(project)),
    }),
    createHandoffCommand({
      ...drafts,
      render,
      // The layer walk (plan 21) opens the browser once for the widths of one send.
      measure: (renderDeps, input) =>
        measureLayers(
          { render: renderDeps, browser: browser() },
          { ...input, svgMax: LAYER_SVG_MAX },
        ),
      files: createNodeHandoffFiles(),
      newSendId: () => randomBytes(5).toString('hex'),
      now: () => new Date(),
      projectFiles: createProjectFiles,
      // ADR 0097: the programs on the PATH, asked for their versions.
      probes: createNodeProbes(),
      host: { platform: process.platform, release: release(), env: process.env },
      // Plan 22: the brief reads the draft, its kit and the project; the comparison opens one page.
      // The project is at `--root` when given; the draft, kits and decisions stay where kitvas runs.
      brief: (project, store, input) =>
        writeBrief(
          {
            drafts: store,
            kits: kitsAt(project),
            files: createProjectFiles(input.root?.path ?? project),
            here: createProjectFiles(project),
            projectFiles: createProjectFiles,
            decisions: () => readDecisionsText(project),
            flows: () => readFlows(project),
            rules: join(PLUGIN_ROOT, 'reference', 'handoff-code.md'),
          },
          input,
        ),
      compare: (_project, store, input) =>
        compareHandoff({ drafts: store, browser: browser(), lookup: addresses }, input),
    }),
    createBrowserCommand({ browser, installer, browsersDir }),
    createDoctorCommand(doctorDeps),
    createStudioCommand(studio),
    createInboxCommand({ lifecycle: studio.lifecycle }),
    createShareCommand({ lifecycle: studio.lifecycle }),
    createRequestCommand({ lifecycle: studio.lifecycle }),
    guidelinesCommand,
  ];
  return runCli(argv, commands, {
    out: (text) => console.log(text),
    err: (text) => console.error(text),
    cwd,
    home: homedir(),
    localesDir: join(PLUGIN_ROOT, 'locales'),
  });
}
