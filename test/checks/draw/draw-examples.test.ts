// `drawExamples`: the kit's catalog built and the pages of its examples opened, each report read as
// what the trial of `kit compile` needs: shown, clean, the tag each component's mark landed on, the
// components whose element id the class probe shows as a class, whether the page shows anything and
// whether it keeps a font. The disk is real; the bundler and the browser are fakes.

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { type Browser, drawExamples, type InspectReport } from '../../../src/checks/index.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { createNodeBuildFs } from '../../../src/render/adapters/node-build-fs.ts';
import type { BundleSession, SassVariables } from '../../../src/render/index.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { copyKit, tinyKitJson } from '../../helpers/kit/kits.ts';
import { tempDir } from '../../helpers/tmp.ts';
import {
  layeredStore,
  repoKitJson,
  tempProject,
  writeProjectKit,
} from '../../kit/helpers/project-kit.ts';
import {
  bundleError,
  fakeBrowser,
  fakeBundler,
  fakeChecker,
  lineOf,
  report,
  tscMessage,
} from '../verify/support.ts';

/** A copy of the tiny kit where Icon has an example too: Button.1 and Icon.1 with `iconCode`. */
function twoExamples(iconCode = '<Icon name="check" />'): string {
  const root = copyKit('tiny');
  const json = tinyKitJson();
  const [, icon] = json.components as { examples?: unknown }[];
  if (icon) icon.examples = [{ title: 'Check', code: iconCode, imports: ['Icon'] }];
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json));
  return root;
}

/**
 * A bundler whose sessions note in `log` when one is opened, bundles and is closed; the bundle of
 * the number `failing` throws.
 */
function sessionBundler(failing?: number) {
  const log: string[] = [];
  const session = (): BundleSession => {
    log.push('open');
    return {
      async bundle() {
        log.push('bundle');
        if (log.filter((one) => one === 'bundle').length === failing) throw new Error('stopped');
        return { js: '', css: '', errors: [] };
      },
      async close() {
        log.push('close');
      },
    };
  };
  return { log, bundler: { ...fakeBundler(), session } };
}

/** The deps of `drawExamples` over the kits in `root`, with this browser and bundler. */
const deps = (
  root: string,
  browser: Browser,
  { bundler } = sessionBundler(),
  types = fakeChecker(),
) => ({
  types,
  kits: createFolderKitStore(root),
  kitWriter: {
    readText: () => undefined,
    writeText: () => {},
    writeBytes: () => {},
    remove: () => {},
    writeAddition: () => {},
    exportFiles: () => {},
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
  browser,
  pages: 1,
  starter: (name: string) => `${name}.ts`,
  makeDir: () => {},
  projectFiles: createProjectFiles,
  sassVariables: async () => [],
});

/** One drawing session that draws `keys` of the tiny kit in `root` once, then closes. */
async function drawOnce(
  root: string,
  browser: Browser,
  project: string,
  keys: readonly string[] | undefined,
) {
  const session = await drawExamples(deps(root, browser), project, 'tiny');
  try {
    return await session?.draw(keys);
  } finally {
    await session?.close();
  }
}

test('each page is read as a drawing: errors, failed requests, shown, tags by name and font', async () => {
  const browser = fakeBrowser({
    '?example=Button.1': {
      errors: ['Invalid prop'],
      // The marks of the example's own key, read by kit name.
      tags: { 'Button.1:Button': 'button', 'Button.1:Icon': 'svg' },
      base: { margin: true, font: false },
      unresolved: 2,
    },
    '?example=Icon.1': {
      example: 'failed',
      failed: ['font.woff2 (net::ERR_FILE_NOT_FOUND)'],
      classes: [],
      content: false,
    },
  });
  const project = tempDir('kitvas-draw-');
  const drawn = await drawOnce(twoExamples(), browser, project, undefined);
  assert.deepEqual(drawn, [
    {
      key: 'Button.1',
      shown: true,
      clean: false,
      errors: ['Invalid prop'],
      tags: { Button: 'button', Icon: 'svg' },
      drawn: [],
      rendered: {},
      hosts: {},
      silent: [],
      blank: [],
      roles: {},
      effects: {},
      expands: false,
      // Every class asked about reached the fake's page.
      classed: ['Button', 'Icon'],
      content: true,
      text: '',
      font: false,
      missing: [],
      misses: {},
      provides: {},
      through: {},
      inner: {},
      unresolved: 2,
      lightness: 1,
      deprecations: [],
      root: [],
      paints: [],
      lacking: { classes: [], fonts: [] },
      schemes: [],
    },
    {
      key: 'Icon.1',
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
      font: true,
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
    },
  ]);
  assert.deepEqual([browser.opened, browser.closed], [1, 1]);
});

test('a deprecation line does not spoil a page, goes to deprecations, and any other error still does', async () => {
  const browser = fakeBrowser({
    '?example=Button.1': { errors: ['Warning: Old is deprecated.'] },
    '?example=Icon.1': { errors: ['Warning: Old is deprecated.', 'Invalid prop'] },
  });
  const project = tempDir('kitvas-draw-');
  const drawn = await drawOnce(twoExamples(), browser, project, undefined);
  assert.deepEqual(
    drawn?.map(({ key, clean, deprecations }) => ({ key, clean, deprecations })),
    [
      { key: 'Button.1', clean: true, deprecations: ['Warning: Old is deprecated.'] },
      { key: 'Icon.1', clean: false, deprecations: ['Warning: Old is deprecated.'] },
    ],
  );
});

test('a permissions policy line does not spoil a page, in either shape, and an ordinary error still does', async () => {
  const browser = fakeBrowser({
    '?example=Button.1': {
      errors: ['Permissions policy violation: unload is not allowed in this document.'],
    },
    '?example=Icon.1': {
      errors: ['Permissions policy violation: fullscreen is not allowed in this document.'],
    },
  });
  const project = tempDir('kitvas-draw-');
  const drawn = await drawOnce(twoExamples(), browser, project, undefined);
  assert.deepEqual(
    drawn?.map(({ key, clean, deprecations }) => ({ key, clean, deprecations })),
    [
      { key: 'Button.1', clean: true, deprecations: [] },
      { key: 'Icon.1', clean: true, deprecations: [] },
    ],
  );
  const other = fakeBrowser({
    '?example=Button.1': {
      errors: ['Permissions policy violation: unload is not allowed.', 'Invalid prop'],
    },
  });
  const [one] = (await drawOnce(twoExamples(), other, project, ['Button.1'])) ?? [];
  assert.equal(one?.clean, false);
});

test('React’s line about a script tag it renders does not spoil a page and is no deprecation', async () => {
  const browser = fakeBrowser({
    '?example=Button.1': {
      errors: ['Encountered a script tag while rendering React component. It is never executed.'],
    },
  });
  const [one] =
    (await drawOnce(twoExamples(), browser, tempDir('kitvas-draw-'), ['Button.1'])) ?? [];
  assert.deepEqual([one?.clean, one?.errors, one?.deprecations], [true, [], []]);
});

test('the contexts and the inner tags of the report reach the drawing, the inner by kit name', async () => {
  const browser = fakeBrowser({
    '?example=Button.1': {
      tags: { 'Button.1:Button': 'button' },
      contexts: {
        missing: [3, 5],
        misses: { Button: [3, 5], Icon: [5] },
        provides: { Button: [2], Icon: [] },
        through: {},
        rendered: {},
      },
      inner: {
        'Button.1:Button': ['span', 'svg'],
        'Icon.1:Icon': ['path'],
      },
    },
  });
  const project = tempDir('kitvas-draw-');
  const [one] = (await drawOnce(twoExamples(), browser, project, ['Button.1'])) ?? [];
  assert.deepEqual(one?.missing, [3, 5]);
  assert.deepEqual(one?.misses, { Button: [3, 5], Icon: [5] });
  assert.deepEqual(one?.provides, { Button: [2], Icon: [] });
  // Only the example's own marks, by kit name.
  assert.deepEqual(one?.inner, { Button: ['span', 'svg'] });
});

test('what the page tells of each component reaches the drawing, the marks with a box by kit name', async () => {
  const browser = fakeBrowser({
    '?example=Button.1': {
      tags: { 'Button.1:Button': 'button', 'Button.1:Icon': 'svg' },
      // Icon's mark has no box; a mark of another key is not this example's.
      drawn: ['Button.1:Button', 'Icon.1:Icon'],
      contexts: {
        missing: [],
        misses: {},
        provides: {},
        through: {},
        rendered: { Button: 'button', Icon: '' },
      },
      hosts: { Button: ['button', 'svg'], Icon: ['svg'] },
      silent: ['Icon'],
      blank: ['Button', 'Icon'],
      roles: { Button: 'dialog' },
      effects: { Button: ['listens:resize'] },
      expands: true,
    },
  });
  const project = tempDir('kitvas-draw-');
  const [one] = (await drawOnce(twoExamples(), browser, project, ['Button.1'])) ?? [];
  assert.deepEqual(one?.drawn, ['Button']);
  assert.deepEqual(one?.rendered, { Button: 'button', Icon: '' });
  assert.deepEqual(one?.hosts, { Button: ['button', 'svg'], Icon: ['svg'] });
  assert.deepEqual(one?.silent, ['Icon']);
  assert.deepEqual(one?.blank, ['Button', 'Icon']);
  assert.deepEqual(one?.roles, { Button: 'dialog' });
  assert.deepEqual(one?.effects, { Button: ['listens:resize'] });
  assert.equal(one?.expands, true);
});

test('what is done on a page goes to the looks at its own key, the page kept loaded and the fresh one', async () => {
  const browser = fakeBrowser();
  const project = tempDir('kitvas-draw-');
  const session = await drawExamples(deps(twoExamples(), browser), project, 'tiny');
  await session?.draw(['Button.1', 'Icon.1'], new Map([['Icon.1', { type: 'Pear' }]]));
  await session?.close();
  assert.deepEqual(
    browser.asked.map((asked) => [asked.search, asked.act]),
    [
      ['?example=Button.1', undefined],
      ['?example=Button.1', undefined],
      ['?example=Icon.1', { type: 'Pear' }],
      ['?example=Icon.1', { type: 'Pear' }],
    ],
  );
});

test("every page is opened with the class probe on every kit name's mark of its key; the classes come back by kit name, and content as the page says", async () => {
  const browser = fakeBrowser({
    // Button drops its mark and passes its class on; a class of another key is not this example's.
    '?example=Button.1': { classes: ['Button.1:Button', 'Icon.1:Icon'], content: true },
    '?example=Icon.1': { classes: [], content: false },
  });
  const project = tempDir('kitvas-draw-');
  const drawn = await drawOnce(twoExamples(), browser, project, ['Button.1', 'Icon.1']);
  assert.deepEqual(
    drawn?.map(({ key, classed, content }) => ({ key, classed, content })),
    [
      { key: 'Button.1', classed: ['Button'], content: true },
      { key: 'Icon.1', classed: [], content: false },
    ],
  );
  // The page kept loaded and the fresh one alike.
  assert.deepEqual(
    browser.asked.map((asked) => [asked.search, asked.warm !== undefined, asked.classes]),
    [
      ['?example=Button.1', true, ['Button.1:Button', 'Button.1:Icon']],
      ['?example=Button.1', false, ['Button.1:Button', 'Button.1:Icon']],
      ['?example=Icon.1', true, ['Icon.1:Button', 'Icon.1:Icon']],
    ],
  );
});

test('a draw of every example reads what the root of each fresh page holds, what it paints and what it lacks; a draw of some keys does not ask', async () => {
  const root = [{ name: '--acme-ink', value: '#111111' }];
  const paints = ['rgb(17, 17, 17)'];
  const lacking = { classes: ['glyph-check'], fonts: [{ family: 'Acme Sans', weights: [400] }] };
  const schemes = ['.dark'];
  const browser = fakeBrowser({ '?example=Button.1': { root, paints, lacking, schemes } });
  const project = tempDir('kitvas-draw-');
  const drawn = await drawOnce(twoExamples(), browser, project, undefined);
  assert.deepEqual(
    drawn?.map((one) => [one.root, one.paints, one.lacking, one.schemes]),
    [
      [root, paints, lacking, schemes],
      [[], [], { classes: [], fonts: [] }, []],
    ],
  );
  await drawOnce(twoExamples(), browser, project, ['Icon.1']);
  assert.deepEqual(
    browser.asked.map((asked) => [asked.search, asked.warm !== undefined, asked.root]),
    [
      ['?example=Button.1', true, undefined],
      ['?example=Button.1', false, true],
      ['?example=Icon.1', true, undefined],
      ['?example=Icon.1', false, true],
      ['?example=Icon.1', true, undefined],
      ['?example=Icon.1', false, undefined],
    ],
  );
});

test("the page's visible text reaches the drawing as the report reads it", async () => {
  const browser = fakeBrowser({
    '?example=Button.1': { text: 'Fold words Open fold' },
    '?example=Icon.1': { text: '' },
  });
  const project = tempDir('kitvas-draw-');
  const drawn = await drawOnce(twoExamples(), browser, project, ['Button.1', 'Icon.1']);
  assert.deepEqual(
    drawn?.map(({ key, text }) => ({ key, text })),
    [
      { key: 'Button.1', text: 'Fold words Open fold' },
      { key: 'Icon.1', text: '' },
    ],
  );
});

test('a clean page is clean; only the keys asked for are opened', async () => {
  const browser = fakeBrowser({
    '?example=Icon.1': { tags: { 'Icon.1:Icon': 'svg' }, classes: ['Icon.1:Icon'] },
  });
  const project = tempDir('kitvas-draw-');
  const drawn = await drawOnce(twoExamples(), browser, project, ['Icon.1']);
  assert.deepEqual(drawn, [
    {
      key: 'Icon.1',
      shown: true,
      clean: true,
      errors: [],
      tags: { Icon: 'svg' },
      drawn: [],
      rendered: {},
      hosts: {},
      silent: [],
      blank: [],
      roles: {},
      effects: {},
      expands: false,
      classed: ['Icon'],
      content: true,
      text: '',
      font: true,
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
    },
  ]);
  // Shown on the page kept loaded, so drawn again on a fresh one.
  assert.deepEqual(
    browser.asked.map((asked) => [asked.search, asked.warm !== undefined]),
    [
      ['?example=Icon.1', true],
      ['?example=Icon.1', false],
    ],
  );
});

/** What React made of each component of a page, and nothing else read. */
const contextsOf = (rendered: Record<string, string>): InspectReport['contexts'] => ({
  missing: [],
  misses: {},
  provides: {},
  through: {},
  rendered,
});

/**
 * A browser whose pages kept loaded (`warm`) and fresh pages answer apart, by the query; a query
 * without an answer is a clean, shown page. `asked` holds every inspect in order.
 */
function warmBrowser(
  warm: Record<string, Partial<InspectReport>>,
  fresh: Record<string, Partial<InspectReport>>,
): { browser: Browser; asked: [string, boolean][] } {
  const asked: [string, boolean][] = [];
  const browser: Browser = {
    async open() {
      return {
        name: 'fake',
        async visit() {
          throw new Error('the trial never visits a draft');
        },
        async inspect(input) {
          asked.push([input.search, input.warm !== undefined]);
          return report((input.warm === undefined ? fresh : warm)[input.search]);
        },
        async close() {},
      };
    },
  };
  return { browser, asked };
}

test('a key that fails on the page kept loaded is drawn from that page alone', async () => {
  const { browser, asked } = warmBrowser(
    { '?example=Button.1': { example: 'failed', errors: ['Card needs a title'] } },
    {},
  );
  const project = tempDir('kitvas-draw-');
  const drawn = await drawOnce(twoExamples(), browser, project, ['Button.1']);
  assert.deepEqual(
    drawn?.map(({ key, shown, clean }) => ({ key, shown, clean })),
    [{ key: 'Button.1', shown: false, clean: false }],
  );
  assert.deepEqual(asked, [['?example=Button.1', true]]);
});

test('a key whose component left nothing on the page kept loaded is drawn from that page alone', async () => {
  const none = { classes: [], text: 'Ready', contexts: contextsOf({ Button: '' }) };
  const search = '?example=Button.1';
  const project = tempDir('kitvas-draw-');
  const looks = async (warm: Partial<InspectReport>): Promise<number> => {
    const { browser, asked } = warmBrowser({ [search]: warm }, {});
    await drawOnce(twoExamples(), browser, project, ['Button.1']);
    return asked.length;
  };
  assert.equal(await looks(none), 1);
  assert.equal(await looks({ ...none, contexts: contextsOf({}) }), 1, 'never mounted');
  // Anything of it there, or a page that is not clean, asks for the fresh page.
  assert.equal(await looks({ ...none, tags: { 'Button.1:Button': 'div' } }), 2);
  assert.equal(await looks({ ...none, classes: ['Button.1:Button'] }), 2);
  assert.equal(await looks({ ...none, contexts: contextsOf({ Button: 'div' }) }), 2);
  assert.equal(await looks({ ...none, hosts: { Button: ['script'] } }), 2);
  assert.equal(await looks({ ...none, effects: { Button: ['head:style'] } }), 2);
  assert.equal(await looks({ ...none, text: 'Ready Button' }), 2);
  assert.equal(await looks({ ...none, errors: ['Invalid prop'] }), 2);
  assert.equal(await looks({ ...none, failed: ['font.woff2'] }), 2);
});

test('a key shown on the page kept loaded, or left with no mark there, is drawn from a fresh page', async () => {
  const { browser, asked } = warmBrowser(
    {
      // Clean where a warning was already given once on the page.
      '?example=Button.1': { tags: { 'Button.1:Button': 'div' } },
      '?example=Icon.1': { example: null },
    },
    {
      '?example=Button.1': {
        errors: ['Each child in a list needs a key'],
        tags: { 'Button.1:Button': 'button' },
      },
      '?example=Icon.1': { tags: { 'Icon.1:Icon': 'svg' } },
    },
  );
  const project = tempDir('kitvas-draw-');
  const drawn = await drawOnce(twoExamples(), browser, project, ['Button.1', 'Icon.1']);
  assert.deepEqual(
    drawn?.map(({ key, shown, clean, tags }) => ({ key, shown, clean, tags })),
    [
      { key: 'Button.1', shown: true, clean: false, tags: { Button: 'button' } },
      { key: 'Icon.1', shown: true, clean: true, tags: { Icon: 'svg' } },
    ],
  );
  assert.deepEqual(asked, [
    ['?example=Button.1', true],
    ['?example=Button.1', false],
    ['?example=Icon.1', true],
    ['?example=Icon.1', false],
  ]);
});

test('an example the catalog left out because it does not parse is not shown, its page never opened', async () => {
  const browser = fakeBrowser();
  const project = tempDir('kitvas-draw-');
  // The fake bundler parses no code that holds BROKEN.
  const kits = twoExamples('<Icon name="BROKEN" />');
  const drawn = await drawOnce(kits, browser, project, ['Icon.1']);
  assert.deepEqual(drawn, [
    {
      key: 'Icon.1',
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
    },
  ]);
  assert.deepEqual(browser.asked, []);
});

test('a catalog that does not build is KIT_INVALID with the first error, and no page is opened', async () => {
  const errors = [bundleError('src/ds/Button.tsx', 4, 'No matching export')];
  const bundle = async () => ({ js: '', css: '', errors });
  const made = sessionBundler();
  const bundler = {
    ...made.bundler,
    bundle,
    session: (): BundleSession => ({ bundle, close: async () => {} }),
  };
  const browser = fakeBrowser();
  const session = await drawExamples(
    deps(twoExamples(), browser, { ...made, bundler }),
    tempDir('kitvas-draw-'),
    'tiny',
  );
  await assert.rejects(
    async () => session?.draw(undefined),
    (error: unknown) => {
      assert.ok(error instanceof KitvasError, String(error));
      assert.equal(error.code, 'KIT_INVALID');
      assert.equal(error.params.id, 'tiny');
      assert.match(String(error.params.detail), /No matching export \(src\/ds\/Button\.tsx:4\)/);
      return true;
    },
  );
  assert.deepEqual(browser.asked, []);
  await session?.close();
});

test('no browser to open: undefined, as verify skips its pages', async () => {
  const missing: Browser = {
    open: () => Promise.reject(new KitvasError('BROWSER_MISSING', { dir: 'browsers' })),
  };
  const project = tempDir('kitvas-draw-');
  assert.equal(await drawExamples(deps(twoExamples(), missing), project, 'tiny'), undefined);
});

test('the examples the types refuse are named by their keys, and no page is opened for it', async () => {
  const browser = fakeBrowser();
  const types = fakeChecker(({ entry }) => [
    tscMessage(
      'build/json/kit-types.tsx',
      lineOf(readFileSync(entry, 'utf8'), '<Icon name="check" />'),
      "Type 'string' is not assignable to type 'number'.",
    ),
  ]);
  const session = await drawExamples(
    deps(twoExamples(), browser, sessionBundler(), types),
    tempDir('kitvas-draw-'),
    'tiny',
  );
  assert.deepEqual(await session?.refused(), ['Icon.1']);
  assert.deepEqual(browser.asked, []);
  await session?.close();
});

test('a kit of a project folder exports the variables of its sheets as one object', async () => {
  const project = tempProject({
    'src/ds/tokens.css': '',
    'src/ds/Button.vue': '',
    'src/ds/parts/_tokens.scss': '',
    'src/ds/card.ts': '',
  });
  writeProjectKit(project, repoKitJson(), { 'json/tokens.json': '{}\n' });
  const asked: Parameters<SassVariables>[0][] = [];
  const answers = [[{ path: ['paper'], value: '#f4efe2' }], []];
  const session = await drawExamples(
    {
      ...deps(twoExamples(), fakeBrowser()),
      kits: layeredStore(project),
      sassVariables: async (input) => {
        asked.push(input);
        return answers[asked.length - 1] ?? [];
      },
    },
    project,
    'firma',
  );
  assert.deepEqual(await session?.exported(), [[{ path: ['paper'], value: '#f4efe2' }]]);
  // No variable, no object.
  assert.deepEqual(await session?.exported(), []);
  await session?.close();
  // The page-wide sheets first, then the sheets of the folder.
  assert.deepEqual(asked[0]?.sheets, [
    'src/ds/tokens.css',
    'react-day-picker/style.css',
    'src/ds/Button.vue',
    'src/ds/parts/_tokens.scss',
  ]);
});

/** Draws the kit, takes Icon's example away and draws it again, then closes the session. */
async function drawTwice(made: ReturnType<typeof sessionBundler>, browser: Browser) {
  const root = twoExamples();
  const session = await drawExamples(deps(root, browser, made), tempDir('kitvas-draw-'), 'tiny');
  try {
    await session?.draw(undefined);
    writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(tinyKitJson()));
    await session?.draw(undefined);
  } finally {
    await session?.close();
  }
}

test('the draws of a session share one bundle session, closed with it', async () => {
  const made = sessionBundler();
  await drawTwice(made, fakeBrowser());
  assert.deepEqual(made.log, ['open', 'bundle', 'bundle', 'close']);
});

test('a draw that failed leaves the session to be closed, its bundle session and its browser too', async () => {
  const made = sessionBundler(2);
  const browser = fakeBrowser();
  await assert.rejects(drawTwice(made, browser), /stopped/);
  assert.deepEqual(made.log, ['open', 'bundle', 'bundle', 'close']);
  assert.equal(browser.closed, 1);
});

test('one browser session serves every draw, each on its catalog built again and under its own warm name', async () => {
  const browser = fakeBrowser();
  const project = tempDir('kitvas-draw-');
  const root = twoExamples();
  const session = await drawExamples(deps(root, browser), project, 'tiny');
  const first = await session?.draw(undefined);
  // Icon loses its example: the next draw's catalog no longer holds it.
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(tinyKitJson()));
  const second = await session?.draw(undefined);
  assert.deepEqual([browser.opened, browser.closed], [1, 0]);
  await session?.close();
  assert.deepEqual([browser.opened, browser.closed], [1, 1]);
  assert.deepEqual(
    first?.map((one) => one.key),
    ['Button.1', 'Icon.1'],
  );
  assert.deepEqual(
    second?.map((one) => one.key),
    ['Button.1'],
  );
  // The pages kept loaded of the two builds never mix.
  const names = browser.asked.flatMap((asked) => (asked.warm === undefined ? [] : [asked.warm]));
  assert.equal(names.length, 3);
  assert.equal(names[0], names[1]);
  assert.notEqual(names[1], names[2]);
});
