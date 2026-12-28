import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { tokensStep } from '../../../src/checks/app/verify/tokens.ts';
import {
  type Browser,
  readVerifyFile,
  type TypeChecker,
  VERIFY_FILE,
  VERIFY_ONLY_FILE,
  type VerifyDeps,
  verifyKit,
} from '../../../src/checks/index.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { createFolderKitWriter } from '../../../src/kit/adapters/folder-writer.ts';
import { createLayeredKitStore } from '../../../src/kit/adapters/layered-store.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { type FlatToken, loadKit } from '../../../src/kit/index.ts';
import { createNodeBuildFs } from '../../../src/render/adapters/node-build-fs.ts';
import { catalogDir, KitvasError, projectKitsDir } from '../../../src/shared/index.ts';
import { builtinKits, copyKit, FIXTURE_KITS, tinyKitJson } from '../../helpers/kit/kits.ts';
import { fixtureProject, removeFixture } from '../../helpers/kit/projects.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { keptLog } from '../fixes/support.ts';
import {
  acmeLoaded,
  bundleError,
  catalog,
  type FakeBundler,
  fakeBrowser,
  fakeBundler,
  fakeChecker,
  fakeInspector,
  fakeStyles,
  lineOf,
  tscMessage,
} from './support.ts';

const AT = '2026-11-23T10:00:00.000Z';

type Options = {
  kitsRoot?: string;
  bundler?: FakeBundler;
  types?: TypeChecker;
  browser?: Browser;
};

/** A temp project and the deps of `verifyKit` with fakes for every tool; the disk is real. */
function workshop(options: Options = {}) {
  const project = tempDir('kitvas-verify-');
  const bundler = options.bundler ?? fakeBundler();
  const deps: VerifyDeps = {
    kits: createFolderKitStore(options.kitsRoot ?? FIXTURE_KITS),
    kitWriter: {
      readText: () => undefined,
      writeText: () => {},
      writeBytes: () => {},
      remove: () => {},
      writeAddition: () => {},
      exportFiles: () => {},
    },
    projectStyles: fakeStyles().styles,
    projectFiles: () => {
      throw new Error('a built-in kit has no project to look at');
    },
    render: {
      bundler,
      styles: { compile: async () => ({ css: '', errors: [] }), dispose: async () => {} },
      fs: createNodeBuildFs(),
      runtimeFiles: [],
      utility: {
        build: async () => ({ css: '', unknown: [], errors: [], files: [] }),
        dispose: async () => {},
      },
    },
    types: options.types ?? fakeChecker(),
    browser: options.browser,
    pages: 1,
    now: () => new Date(AT),
  };
  const saved = (kitId: string) => {
    const file = join(catalogDir(project, kitId), VERIFY_FILE);
    return readVerifyFile(existsSync(file) ? readFileSync(file, 'utf8') : undefined);
  };
  return { project, deps, bundler, saved };
}

const tinyHash = (): string => loadKit(createFolderKitStore(FIXTURE_KITS), 'tiny').hash;

test('without a browser the first three steps run and the answer says what was skipped', async () => {
  const shop = workshop();
  const file = await verifyKit(shop.deps, 'tiny', shop.project);
  assert.deepEqual(file, {
    schemaVersion: 3,
    kit: 'tiny',
    hash: tinyHash(),
    at: AT,
    valid: true,
    steps: {
      schema: 'passed',
      imports: 'passed',
      types: 'passed',
      render: 'skipped',
      tokens: 'skipped',
      look: 'skipped',
      original: 'skipped',
    },
    issues: [],
    notes: ['kits.verify.noBrowser'],
  });
  assert.deepEqual(shop.saved('tiny'), file);
  // Nothing was built for a browser that is not there: only the import probe was bundled.
  assert.deepEqual(
    shop.bundler.bundles.map((input) => input.entry.name),
    ['kitvas-imports.ts'],
  );
  assert.equal(shop.bundler.bundles[0]?.workingDir, catalogDir(shop.project, 'tiny'));
  assert.ok(existsSync(catalogDir(shop.project, 'tiny')), 'the tools get a folder that exists');
});

test('with a browser all steps run: one build, one session, every example opened', async () => {
  const browser = fakeBrowser();
  const shop = workshop({ browser });
  const file = await verifyKit(shop.deps, 'tiny', shop.project);
  assert.deepEqual(file.steps, {
    schema: 'passed',
    imports: 'passed',
    types: 'passed',
    render: 'passed',
    // The tiny kit maps no token onto a variable, and it is not a written kit.
    tokens: 'skipped',
    look: 'skipped',
    original: 'skipped',
  });
  assert.equal(file.valid, true);
  assert.deepEqual(file.issues, []);
  assert.deepEqual(file.notes, ['kits.verify.noTokenMap', 'kits.verify.notWritten']);
  assert.deepEqual([browser.opened, browser.closed], [1, 1]);
  assert.deepEqual(browser.asked, [
    {
      page: join(catalogDir(shop.project, 'tiny'), 'build', 'html', 'index.html'),
      search: '?example=Button.1',
      width: 1280,
      height: 800,
      vars: [],
      // The first family of the kit's font token, asked on the first page.
      fonts: ['Inter'],
      // The class of each component the example writes.
      classes: ['Button.1:Button'],
    },
  ]);
  assert.deepEqual(
    shop.bundler.bundles.map((input) => input.entry.name),
    ['kitvas-imports.ts', 'kitvas-catalog.tsx'],
  );
  assert.deepEqual(shop.saved('tiny'), file);
});

test('a kit that fails schema is not looked at any further', async () => {
  const browser = fakeBrowser();
  const shop = workshop({ kitsRoot: copyKit('tiny', 'other'), browser });
  const file = await verifyKit(shop.deps, 'other', shop.project);
  assert.deepEqual(file, {
    schemaVersion: 3,
    kit: 'other',
    hash: file.hash,
    at: AT,
    valid: false,
    steps: {
      schema: 'failed',
      imports: 'skipped',
      types: 'skipped',
      render: 'skipped',
      tokens: 'skipped',
      look: 'skipped',
      original: 'skipped',
    },
    issues: [
      {
        step: 'schema',
        path: 'id',
        key: 'kitIssue.idMismatch',
        params: { id: 'tiny', folder: 'other' },
      },
    ],
    notes: ['kits.verify.afterSchema'],
  });
  assert.match(file.hash, /^[0-9a-f]{64}$/);
  assert.deepEqual(shop.bundler.bundles, []);
  assert.equal(browser.opened, 0);
  assert.deepEqual(shop.saved('other'), file);
});

test('a kit.json the contract refuses gets an answer without a hash', async () => {
  const shop = workshop();
  const file = await verifyKit(shop.deps, 'broken', shop.project);
  assert.equal(file.valid, false);
  assert.equal(file.hash, '');
  assert.equal(file.steps.schema, 'failed');
  assert.deepEqual(
    file.issues.map((issue) => [issue.step, issue.key, issue.params.id]),
    [['schema', 'error.KIT_INVALID', 'broken']],
  );
  assert.deepEqual(shop.saved('broken'), file);
});

test('a kit that is not there throws and leaves no file', async () => {
  const shop = workshop();
  await assert.rejects(
    verifyKit(shop.deps, 'nope', shop.project),
    (error: unknown) => error instanceof KitvasError && error.code === 'KIT_NOT_FOUND',
  );
  assert.equal(existsSync(catalogDir(shop.project, 'nope')), false);
});

test('failed steps make the kit invalid; the later steps still run', async () => {
  const browser = fakeBrowser({ '?example=Button.1': { example: 'failed' } });
  const types = fakeChecker((input) => {
    const text = readFileSync(input.entry, 'utf8');
    if (!text.includes('variant={"plain"}')) {
      return [tscMessage('build/json/kit-types.tsx', lineOf(text, ', "variant"> ='), 'Not all.')];
    }
    // A value is refused when both its type line and its use have a message.
    return [
      tscMessage(
        'build/json/kit-types.tsx',
        lineOf(text, ', "variant"> = "plain";'),
        'Not a variant.',
      ),
      tscMessage('build/json/kit-types.tsx', lineOf(text, 'variant={"plain"}'), 'Not a variant.'),
    ];
  });
  const shop = workshop({ browser, types });
  const file = await verifyKit(shop.deps, 'tiny', shop.project);
  assert.equal(file.valid, false);
  assert.deepEqual(file.steps, {
    schema: 'passed',
    imports: 'passed',
    types: 'failed',
    render: 'failed',
    tokens: 'skipped',
    look: 'skipped',
    original: 'skipped',
  });
  assert.deepEqual(file.issues, [
    {
      step: 'types',
      path: 'components.0.props.0',
      key: 'kitIssue.propRejected',
      params: { component: 'Button', prop: 'variant', value: 'plain', detail: 'Not a variant.' },
    },
    {
      step: 'render',
      path: 'components.0.examples.0',
      key: 'kitIssue.exampleNotShown',
      params: { key: 'Button.1' },
    },
  ]);
});

test('one problem met by two steps is listed once, where it came first', async () => {
  const browser = fakeBrowser();
  const bundler = fakeBundler([bundleError('../x/index.js', 3, 'Unexpected "}"')]);
  const shop = workshop({ browser, bundler });
  const file = await verifyKit(shop.deps, 'tiny', shop.project);
  assert.deepEqual(file.steps, {
    schema: 'passed',
    imports: 'failed',
    types: 'passed',
    render: 'failed',
    tokens: 'skipped',
    look: 'skipped',
    original: 'skipped',
  });
  assert.deepEqual(file.issues, [
    {
      step: 'imports',
      path: 'runtime.entry',
      key: 'checkRule.tool',
      params: { text: 'Unexpected "}" (../x/index.js:3)' },
    },
  ]);
  // The catalog did not build, so there was no page to open.
  assert.deepEqual(browser.asked, []);
  assert.deepEqual([browser.opened, browser.closed], [1, 1]);
});

test('a browser that cannot start, or cannot inspect, skips render and tokens with the note', async () => {
  const missing: Browser = {
    async open() {
      throw new KitvasError('BROWSER_MISSING', { dir: 'x' });
    },
  };
  const first = workshop({ browser: missing });
  const none = await verifyKit(first.deps, 'tiny', first.project);
  assert.deepEqual([none.steps.render, none.steps.tokens], ['skipped', 'skipped']);
  assert.deepEqual(none.notes, ['kits.verify.noBrowser']);
  assert.equal(none.valid, true);

  let closed = 0;
  const blind: Browser = {
    async open() {
      return {
        name: 'fake',
        async visit() {
          throw new Error('never visited');
        },
        async close() {
          closed += 1;
        },
      };
    },
  };
  const second = workshop({ browser: blind });
  const old = await verifyKit(second.deps, 'tiny', second.project);
  assert.deepEqual([old.steps.render, old.steps.tokens], ['skipped', 'skipped']);
  assert.deepEqual(old.notes, ['kits.verify.noBrowser']);
  assert.equal(closed, 1);
});

test('any other failure of the browser is not swallowed', async () => {
  const broken: Browser = {
    async open() {
      throw new Error('the socket closed');
    },
  };
  const shop = workshop({ browser: broken });
  await assert.rejects(verifyKit(shop.deps, 'tiny', shop.project), /the socket closed/);
});

/** The tiny kit with an example of `Icon` too, so a run can name one of two components. */
function twoExamples(): string {
  const root = copyKit('tiny');
  const json = tinyKitJson();
  const [, icon] = json.components as { examples?: unknown }[];
  if (icon) icon.examples = [{ title: 'Check', code: '<Icon name="check" />', imports: ['Icon'] }];
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json));
  return root;
}

test('with `only`, the browser opens the named components alone and verify.json is not written', async () => {
  const browser = fakeBrowser();
  const shop = workshop({ kitsRoot: twoExamples(), browser });
  const file = await verifyKit(shop.deps, 'tiny', shop.project, ['Icon']);
  assert.deepEqual(
    browser.asked.map((asked) => asked.search),
    ['?example=Icon.1'],
  );
  assert.deepEqual(file.only, ['Icon']);
  assert.equal(file.steps.render, 'passed');
  // The record of the kit is the last whole run's: a part of the kit never replaces it.
  assert.equal(shop.saved('tiny'), undefined);
});

test('twin: without `only` both components are opened and the answer is saved', async () => {
  const browser = fakeBrowser();
  const shop = workshop({ kitsRoot: twoExamples(), browser });
  const file = await verifyKit(shop.deps, 'tiny', shop.project);
  assert.deepEqual(
    browser.asked.map((asked) => asked.search),
    ['?example=Button.1', '?example=Icon.1'],
  );
  assert.equal(file.only, undefined);
  assert.deepEqual(shop.saved('tiny'), file);
});

test('a run of named components writes its answer to verify-only.json and leaves verify.json as it was', async () => {
  const shop = workshop({ kitsRoot: twoExamples(), browser: fakeBrowser() });
  const whole = await verifyKit(shop.deps, 'tiny', shop.project);
  const part = await verifyKit(shop.deps, 'tiny', shop.project, ['Icon']);
  assert.deepEqual(shop.saved('tiny'), whole);
  const beside = join(catalogDir(shop.project, 'tiny'), VERIFY_ONLY_FILE);
  assert.ok(existsSync(beside), 'the answer of the part is kept beside the whole one');
  assert.deepEqual(readVerifyFile(readFileSync(beside, 'utf8')), part);
  assert.deepEqual(part.only, ['Icon']);
});

test('render keeps `pages` pages open at once and tells each example done', async () => {
  const inspector = fakeInspector();
  let running = 0;
  let most = 0;
  const browser: Browser = {
    async open() {
      return {
        name: 'fake',
        async visit() {
          throw new Error('kit verify never visits a draft');
        },
        async inspect(input) {
          running += 1;
          most = Math.max(most, running);
          await new Promise((resolve) => setImmediate(resolve));
          running -= 1;
          return inspector.inspect(input);
        },
        async close() {},
      };
    },
  };
  const shop = workshop({ kitsRoot: twoExamples(), browser });
  const told: [string, number, number][] = [];
  shop.deps.pages = 2;
  shop.deps.progress = (step, done, total) => {
    told.push([step, done, total]);
  };
  const file = await verifyKit(shop.deps, 'tiny', shop.project);
  assert.equal(file.steps.render, 'passed');
  assert.equal(most, 2);
  // The tiny kit is not a written kit: `look` and `original` do not run, so only `render` tells.
  assert.deepEqual(told, [
    ['render', 1, 2],
    ['render', 2, 2],
  ]);
});

test('`only` with a name the kit lacks throws and opens no browser', async () => {
  const browser = fakeBrowser();
  const shop = workshop({ kitsRoot: twoExamples(), browser });
  await assert.rejects(
    verifyKit(shop.deps, 'tiny', shop.project, ['Icon', 'Nope']),
    (error: unknown) => error instanceof KitvasError && error.code === 'KIT_COMPONENT_NOT_FOUND',
  );
  assert.equal(browser.opened, 0);
});

const pageBaseIssues = async (answers: Parameters<typeof fakeBrowser>[0]) => {
  const shop = workshop({ browser: fakeBrowser(answers) });
  const file = await verifyKit(shop.deps, 'tiny', shop.project);
  return file.issues.filter((issue) => issue.key === 'kitIssue.pageBase');
};

test('a kit whose page keeps the browser margin or font is named once, with what is missing', async () => {
  const missing = (margin: boolean, font: boolean) => ({ base: { margin, font } });
  // Two examples see the same page: one issue, not two.
  const both = await pageBaseIssues({
    '?example=Button.1': missing(false, false),
    '?example=Icon.1': missing(false, false),
  });
  assert.deepEqual(
    both.map((issue) => [issue.step, issue.params]),
    [['render', { missing: 'margin and font' }]],
  );
  const margin = await pageBaseIssues({ '?example=Button.1': missing(false, true) });
  assert.deepEqual(
    margin.map((issue) => issue.params),
    [{ missing: 'margin' }],
  );
  const font = await pageBaseIssues({ '?example=Button.1': missing(true, false) });
  assert.deepEqual(
    font.map((issue) => issue.params),
    [{ missing: 'font' }],
  );
});

test('a kit whose base sheet sets the margin and the font has no pageBase issue', async () => {
  assert.deepEqual(await pageBaseIssues({}), []);
  assert.deepEqual(
    await pageBaseIssues({ '?example=Button.1': { base: { margin: true, font: true } } }),
    [],
  );
});

const SHADOW_TOKEN: FlatToken = {
  path: ['shadow', 'card'],
  type: 'shadow',
  value: [
    {
      color: { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.2 },
      offsetX: { value: 0, unit: 'px' },
      offsetY: { value: 1, unit: 'px' },
      blur: { value: 2, unit: 'px' },
      spread: { value: 0, unit: 'px' },
    },
  ],
};

test('a shadow variable that matches its token gives no tokens issue; one that differs does', async () => {
  const loaded = acmeLoaded(undefined, {
    tokens: [SHADOW_TOKEN],
    cssVarMap: { 'shadow.card': '--acme-shadow' },
  });
  const read = (shadow: string) =>
    fakeInspector({
      '': {
        vars: { '--acme-shadow': '0 1px 2px rgb(0 0 0 / 0.2)' },
        shadows: { '--acme-shadow': shadow },
      },
    });
  const same = await tokensStep({
    loaded,
    build: catalog(),
    inspect: read('rgba(0, 0, 0, 0.2) 0px 1px 2px 0px').inspect,
  });
  assert.deepEqual(same, { state: 'passed', issues: [] });
  const other = await tokensStep({
    loaded,
    build: catalog(),
    inspect: read('rgba(0, 0, 0, 0.2) 0px 1px 4px 0px').inspect,
  });
  assert.deepEqual(
    other.issues.map((issue) => [issue.path, issue.key]),
    [['tokens.shadow.card', 'kitIssue.tokenMismatch']],
  );
});

test('a run of named components records no fix', async () => {
  const root = twoExamples();
  const shop = workshop({
    kitsRoot: root,
    browser: fakeBrowser({ '?example=Icon.1': { example: 'failed' } }),
  });
  const log = keptLog();
  shop.deps.fixLog = log;
  const whole = await verifyKit(shop.deps, 'tiny', shop.project);
  assert.deepEqual(
    whole.issues.map((issue) => [issue.path, issue.key]),
    [['components.1.examples.0', 'kitIssue.exampleNotShown']],
  );

  // The round mends the Icon's entry, and its example shows.
  const kitJson = join(root, 'tiny', 'kit.json');
  const text = readFileSync(kitJson, 'utf8');
  writeFileSync(kitJson, text.replace('Shows an icon.', 'Shows one icon.'));
  shop.deps.browser = fakeBrowser();
  const part = await verifyKit(shop.deps, 'tiny', shop.project, ['Icon']);
  assert.deepEqual(part.issues, []);
  // Its answer is not kept, so the next whole run compares with the last whole one.
  assert.deepEqual(log.fixes, []);

  // Twin: the whole run that follows records the fix, once.
  await verifyKit(shop.deps, 'tiny', shop.project);
  assert.deepEqual(log.fixes, [
    {
      at: AT,
      kind: 'verify',
      place: 'kits/tiny',
      kit: 'tiny',
      source: 'builtin',
      rule: 'kitIssue.exampleNotShown',
      component: 'Icon',
      detail: 'render',
      file: 'kit.json#Icon',
      lines: ['-  "description": "Shows an icon.",', '+  "description": "Shows one icon.",'],
    },
  ]);
});

test('an example that names a helper and an icon of the package is typed with their imports', async () => {
  const root = copyKit('tiny');
  const json = tinyKitJson();
  json.helpers = [
    {
      name: 'formatLabel',
      import: { from: '@kit', name: 'formatLabel' },
      kind: 'function',
      description: 'Writes a label in capitals.',
    },
  ];
  json.icons = {
    source: 'package',
    package: '@acme/glyphs',
    pattern: 'named-import',
    importPath: '@acme/glyphs',
    searchable: false,
  };
  const [button] = json.components as { examples?: unknown }[];
  if (button) {
    button.examples = [
      {
        title: 'Settings',
        code: '<Button>\n  <GearGlyph /> {formatLabel("settings")}\n</Button>',
        imports: ['Button', 'formatLabel', 'GearGlyph'],
      },
    ];
  }
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json));
  let text = '';
  const types = fakeChecker((input) => {
    text = readFileSync(input.entry, 'utf8');
    return [];
  });
  const shop = workshop({ kitsRoot: root, types });
  const file = await verifyKit(shop.deps, 'tiny', shop.project);
  assert.deepEqual(file.issues, []);
  assert.equal(file.steps.types, 'passed');
  // The helper comes from the kit's entry, the icon from the package, as in the catalog.
  assert.ok(text.includes('import { formatLabel } from "@kit";\n'), text);
  assert.ok(text.includes('import { GearGlyph } from "@acme/glyphs";\n'), text);
});

test('an entry whose component takes a class gets className in kit.json, and nothing else changes', async () => {
  const { dir, kitId } = fixtureProject('acme-npm');
  try {
    const kitJson = join(projectKitsDir(dir), kitId, 'kit.json');
    const json = JSON.parse(readFileSync(kitJson, 'utf8')) as {
      components: Record<string, unknown>[];
    };
    const [button, field, badge] = json.components;
    assert.ok(button && field && badge);
    // The fake page shows every class it is asked about: each of the three takes one.
    field.styling = ['style'];
    delete badge.styling;
    writeFileSync(kitJson, JSON.stringify(json, null, 2));
    const shop = workshop({ browser: fakeBrowser() });
    shop.deps.kits = createLayeredKitStore(builtinKits(), {
      dir,
      store: createFolderKitStore(projectKitsDir(dir)),
    });
    shop.deps.kitWriter = createFolderKitWriter(projectKitsDir(dir));
    shop.deps.projectFiles = (project) => createProjectFiles(project);
    const file = await verifyKit(shop.deps, kitId, dir);
    assert.equal(file.steps.render, 'passed', JSON.stringify(file.issues));
    // Added after what the entry lists, nothing taken away; Button listed it already.
    field.styling = ['style', 'className'];
    badge.styling = ['className'];
    assert.equal(readFileSync(kitJson, 'utf8'), `${JSON.stringify(json, null, 2)}\n`);
    // The answer is the kit's as it is now: drafts and the studio take it as current.
    assert.equal(file.hash, loadKit(shop.deps.kits, kitId).hash);
  } finally {
    removeFixture(dir);
  }
});

test('a compiled kit whose component lists className and draws its id with no class loses className, and nothing else changes', async () => {
  const { dir, kitId } = fixtureProject('acme-npm');
  try {
    const kitJson = join(projectKitsDir(dir), kitId, 'kit.json');
    const json = JSON.parse(readFileSync(kitJson, 'utf8')) as {
      components: Record<string, unknown>[];
    };
    const [button] = json.components;
    assert.ok(button);
    button.styling = ['style', 'className'];
    writeFileSync(kitJson, JSON.stringify(json, null, 2));
    // The package drops the class: Button's element is on the page and shows none. The other two
    // components show the class they are asked about, as the fake page does by default.
    const shop = workshop({
      browser: fakeBrowser({
        '?example=Button.1': { marks: ['Button.1:Button'], classes: [] },
        '?example=Button.2': { marks: ['Button.2:Button'], classes: [] },
      }),
    });
    shop.deps.kits = createLayeredKitStore(builtinKits(), {
      dir,
      store: createFolderKitStore(projectKitsDir(dir)),
    });
    shop.deps.kitWriter = createFolderKitWriter(projectKitsDir(dir));
    shop.deps.projectFiles = (project) => createProjectFiles(project);
    const file = await verifyKit(shop.deps, kitId, dir);
    assert.deepEqual(
      file.issues.filter((issue) => issue.key === 'kitIssue.classNotTaken'),
      [],
    );
    assert.equal(file.steps.render, 'passed', JSON.stringify(file.issues));
    button.styling = ['style'];
    assert.equal(readFileSync(kitJson, 'utf8'), `${JSON.stringify(json, null, 2)}\n`);
    // The answer is the kit's as it is now.
    assert.equal(file.hash, loadKit(shop.deps.kits, kitId).hash);
  } finally {
    removeFixture(dir);
  }
});

test("a built-in kit's kit.json is never written, though one of its components takes a class", async () => {
  // Icon lists no styling, and the fake page shows the class of its example.
  const written: string[] = [];
  const shop = workshop({ kitsRoot: twoExamples(), browser: fakeBrowser() });
  shop.deps.kitWriter.writeText = (_id, path) => {
    written.push(path);
  };
  const file = await verifyKit(shop.deps, 'tiny', shop.project);
  assert.equal(file.steps.render, 'passed');
  assert.deepEqual(written, []);
});
