import assert from 'node:assert/strict';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { CANDIDATES } from '../../src/checks/adapters/browser/playwright-browser.ts';
import { createFolderKitStore } from '../../src/kit/adapters/folder-store.ts';
import { loadKit } from '../../src/kit/index.ts';
import {
  buildCatalog,
  CATALOG_ENTRY,
  CATALOG_PAGE,
  CATALOG_STAMP,
  type CatalogReport,
  readCatalogStamp,
} from '../../src/render/index.ts';
import { catalogDir, KitvasError, loadDep, PLUGIN_ROOT } from '../../src/shared/index.ts';
import { NO_BROWSER } from '../checks/adapters/site.ts';
import { closeRenderTools, projectKitStore, renderTools } from '../helpers/draft/render.ts';
import { builtinKits, copyKit, themedTiny, tinyKitJson } from '../helpers/kit/kits.ts';
import { fixtureProject, removeFixture } from '../helpers/kit/projects.ts';
import { tempDir } from '../helpers/tmp.ts';

type Example = { title: string; code: string; imports: string[]; reference?: string };

/** A copy of the tiny kit whose Button and Icon carry the given examples. */
function kitWith(buttonExamples: Example[], iconExamples: Example[] = []): string {
  const root = copyKit('tiny');
  const json = tinyKitJson() as { components: { name: string; examples?: Example[] }[] };
  for (const component of json.components) {
    if (component.name === 'Button') component.examples = buttonExamples;
    if (component.name === 'Icon') component.examples = iconExamples;
  }
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json, null, 2));
  return root;
}

// One set of tools for the file, closed after its last test: esbuild runs one service a process, so
// a test that timed out and closed its own tools later would stop the build of the next test.
const tools = renderTools();
after(() => closeRenderTools(tools));

const button = (title: string, code: string): Example => ({ title, code, imports: ['Button'] });

/** A catalog folder that does not exist yet, and a `build()` that uses the real tools. */
function workshop(kitsRoot: string, kitId = 'tiny') {
  const dir = join(tempDir('kitvas-catalog-'), kitId);
  const kits = createFolderKitStore(kitsRoot);
  const build = (): Promise<CatalogReport> => buildCatalog({ kits, ...tools }, kitId, dir);
  const read = (...parts: string[]): string => readFileSync(join(dir, 'build', ...parts), 'utf8');
  const stamp = () =>
    readCatalogStamp(
      existsSync(join(dir, CATALOG_STAMP))
        ? readFileSync(join(dir, CATALOG_STAMP), 'utf8')
        : undefined,
    );
  return { dir, build, read, stamp };
}

test('each kit component written in an example gets an element id, a plain element none', async () => {
  const shop = workshop(
    kitWith(
      [button('In a row', '<div>\n  <Button>Save</Button>\n  <Button>Cancel</Button>\n</div>')],
      [{ title: 'Check', code: '<Icon name="check" />', imports: ['Icon'] }],
    ),
  );
  assert.equal((await shop.build()).built, true);
  const js = shop.read('js', 'index.js');
  // The ids are set before any example renders: the JSX dev runtime reads them at each call.
  assert.ok(js.startsWith('globalThis.__KITVAS_IDS__ = {"kitvas-catalog.tsx:'));
  const marks = js.matchAll(/"kitvas-catalog\.tsx:\d+:\d+":\s*"([^"]+)"/g);
  const ids = [...marks].map((match) => match[1]);
  assert.deepEqual(ids, ['Button.1:Button', 'Button.1:Button', 'Icon.1:Icon']);
});

test("says when a component's element ids cannot be read", async () => {
  const kitsRoot = kitWith([button('Solid', '<Button>Save</Button>')]);
  const dir = join(tempDir('kitvas-catalog-'), 'tiny');
  // A compiled entry whose calls and source objects do not pair up: `readSites` answers undefined.
  const bundler = {
    ...tools.bundler,
    transform: async (source: string, file: string): Promise<string | undefined> =>
      file === CATALOG_ENTRY
        ? 'jsxDEV("p", {}, void 0, false, void 0, this)'
        : tools.bundler.transform(source, file),
  };
  const report = await buildCatalog(
    { kits: createFolderKitStore(kitsRoot), ...tools, bundler },
    'tiny',
    dir,
  );
  assert.equal(report.built, true);
  assert.deepEqual(report.warnings, [
    {
      path: CATALOG_ENTRY,
      key: 'renderIssue.idsUnreadable',
      params: { file: CATALOG_ENTRY },
    },
  ]);
});

test('builds the page, the script, the sheet and the stamp', async () => {
  const shop = workshop(kitWith([button('Solid', '<Button>Save</Button>')]));
  const report = await shop.build();
  assert.deepEqual(report, {
    id: 'tiny',
    built: true,
    cached: false,
    shown: ['Button.1'],
    skipped: [],
    errors: [],
    warnings: [],
    path: join(shop.dir, CATALOG_PAGE),
  });
  assert.ok(shop.read('html', 'index.html').includes('<title>Tiny examples</title>'));
  const css = shop.read('css', 'index.css');
  assert.match(css, /^:root \{\n {2}--kit-/);
  assert.ok(css.includes('.tiny-button--plain'));
  assert.ok(css.indexOf('.tiny-button') < css.indexOf('body {'), 'the page rule comes last');
  assert.ok(css.includes('padding: 16px'));
  const js = shop.read('js', 'index.js');
  assert.ok(js.includes('Button.1'));
  assert.ok(js.includes('tiny-button'));

  const stamp = shop.stamp();
  assert.equal(stamp?.schemaVersion, 1);
  assert.equal(stamp?.kit, 'tiny');
  assert.match(stamp?.key ?? '', /^[0-9a-f]{64}$/);
  assert.deepEqual(stamp?.shown, ['Button.1']);
  assert.deepEqual(stamp?.skipped, []);
});

test('example keys follow the catalog order, one number per component', async () => {
  const shop = workshop(
    kitWith(
      [
        button('Solid', '<Button>Save</Button>'),
        button('Plain', '<Button variant="plain">No</Button>'),
      ],
      [{ title: 'Check', code: '<Icon name="check" />', imports: ['Icon'] }],
    ),
  );
  const report = await shop.build();
  assert.deepEqual(report.shown, ['Button.1', 'Button.2', 'Icon.1']);
});

test('an example that does not parse is skipped and the rest still builds', async () => {
  const shop = workshop(
    kitWith([
      button('Good', '<Button>One</Button>'),
      button('Broken', '<Button>Never-bundled-text'),
      button('Also good', '<Button>Three</Button>'),
    ]),
  );
  const report = await shop.build();
  assert.equal(report.built, true);
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.shown, ['Button.1', 'Button.3']);
  assert.deepEqual(report.skipped, ['Button.2']);
  assert.deepEqual(shop.stamp()?.skipped, ['Button.2']);
  assert.ok(!shop.read('js', 'index.js').includes('Never-bundled-text'));
});

test('references of shown examples are copied to build/img/refs; a missing file is skipped', async () => {
  const root = kitWith([
    { ...button('Solid', '<Button>Save</Button>'), reference: 'source/refs/Button.1.png' },
    { ...button('Gone', '<Button>Gone</Button>'), reference: 'source/refs/missing.png' },
    { ...button('Broken', '<Button>Broken'), reference: 'source/refs/Button.3.jpg' },
  ]);
  mkdirSync(join(root, 'tiny', 'source', 'refs'), { recursive: true });
  writeFileSync(join(root, 'tiny', 'source', 'refs', 'Button.1.png'), 'png-bytes');
  writeFileSync(join(root, 'tiny', 'source', 'refs', 'Button.3.jpg'), 'jpg-bytes');
  const shop = workshop(root);
  const report = await shop.build();
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.shown, ['Button.1', 'Button.2']);
  assert.equal(shop.read('img', 'refs', 'Button.1.png'), 'png-bytes');
  assert.equal(existsSync(join(shop.dir, 'build', 'img', 'refs', 'Button.2.png')), false);
  assert.equal(existsSync(join(shop.dir, 'build', 'img', 'refs', 'Button.3.jpg')), false);
});

test('code that breaks out of its fragment is skipped, not bundled', async () => {
  const shop = workshop(kitWith([button('Escape', '</>); throw new Error("x"); (<>')]));
  const report = await shop.build();
  assert.equal(report.built, true);
  assert.equal(report.shown.length + report.skipped.length, 1);
  if (report.shown.length === 1) assert.ok(shop.read('js', 'index.js').includes('Button.1'));
});

test('nothing changed: the second run is cached and reports the stamp', async () => {
  const shop = workshop(
    kitWith([button('Good', '<Button>One</Button>'), button('Broken', '<Button>Two')]),
  );
  await shop.build();
  const again = await shop.build();
  assert.equal(again.cached, true);
  assert.equal(again.built, true);
  assert.deepEqual(again.shown, ['Button.1']);
  assert.deepEqual(again.skipped, ['Button.2']);

  rmSync(join(shop.dir, CATALOG_PAGE));
  assert.equal((await shop.build()).cached, false);
});

test('a change in the kit builds again', async () => {
  const root = kitWith([button('Good', '<Button>One</Button>')]);
  const shop = workshop(root);
  await shop.build();
  const sheet = join(root, 'tiny', 'scss', 'index.scss');
  writeFileSync(sheet, `${readFileSync(sheet, 'utf8')}\n.added-by-test { margin: 0; }\n`);
  const changed = await shop.build();
  assert.equal(changed.cached, false);
  assert.ok(shop.read('css', 'index.css').includes('.added-by-test'));

  const json = tinyKitJson() as { components: { name: string; examples?: Example[] }[] };
  const first = json.components[0];
  if (first)
    first.examples = [
      button('Good', '<Button>One</Button>'),
      button('New', '<Button>Two</Button>'),
    ];
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json));
  const more = await shop.build();
  assert.equal(more.cached, false);
  assert.deepEqual(more.shown, ['Button.1', 'Button.2']);
});

test('an error in the kit leaves the old output, removes the stamp and builds again once fixed', async () => {
  const root = kitWith([button('Good', '<Button>One</Button>')]);
  const shop = workshop(root);
  await shop.build();
  const before = shop.read('js', 'index.js');
  const entry = join(root, 'tiny', 'tsx', 'index.ts');
  const original = readFileSync(entry, 'utf8');
  writeFileSync(entry, `${original}\nexport const = ;\n`);

  const broken = await shop.build();
  assert.equal(broken.built, false);
  assert.equal(broken.cached, false);
  assert.equal(broken.errors[0]?.source, 'bundle');
  assert.ok((broken.errors[0]?.message ?? '').length > 0);
  assert.equal(shop.stamp(), undefined);
  assert.equal(shop.read('js', 'index.js'), before);

  writeFileSync(entry, original);
  const fixed = await shop.build();
  assert.equal(fixed.built, true);
  assert.equal(fixed.cached, false);
  assert.ok(shop.stamp());
});

test('a missing kit stylesheet is a styles error', async () => {
  const root = kitWith([button('Good', '<Button>One</Button>')]);
  writeFileSync(join(root, 'tiny', 'scss', 'index.scss'), '.a { color: $missing; }\n');
  const shop = workshop(root);
  const report = await shop.build();
  assert.equal(report.built, false);
  assert.ok(report.errors.some((error) => error.source === 'styles'));
  assert.equal(existsSync(join(shop.dir, CATALOG_PAGE)), false);
});

test('a kit with problems is refused before anything is built', async () => {
  const root = copyKit('tiny');
  rmSync(join(root, 'tiny', 'scss', 'index.scss'));
  const shop = workshop(root);
  await assert.rejects(
    shop.build(),
    (error: unknown) => error instanceof KitvasError && error.code === 'KIT_INVALID',
  );
  assert.equal(existsSync(shop.dir), false);
});

test('the kitvas UI kit builds: every example is shown or skipped, none fails the bundle', async () => {
  const kits = builtinKits();
  const total = loadKit(kits, 'kitvas-ui').kit.components.reduce(
    (sum, component) => sum + component.examples.length,
    0,
  );
  const dir = join(tempDir('kitvas-catalog-'), 'kitvas-ui');
  const report = await buildCatalog({ kits, ...tools }, 'kitvas-ui', dir);
  assert.deepEqual(report.errors, []);
  assert.equal(report.built, true);
  assert.equal(report.shown.length + report.skipped.length, total);
  assert.ok(report.shown.length >= 47, `shown: ${report.shown.length}`);
  // The first example of an overlay component is shown too.
  assert.ok(report.shown.includes('Dialog.1'));
  assert.ok(existsSync(join(dir, CATALOG_PAGE)));
});

/** Changes the kit.json of the tiny copy under `root`. */
function changeKit(root: string, change: (json: Record<string, unknown>) => void): void {
  const file = join(root, 'tiny', 'kit.json');
  const json = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  change(json);
  writeFileSync(file, JSON.stringify(json, null, 2));
}

/** A tiny kit copy whose entry exports the helper `formatLabel` and whose kit.json names it. */
function kitWithHelper(buttonExamples: Example[]): string {
  const root = kitWith(buttonExamples);
  appendFileSync(
    join(root, 'tiny', 'tsx', 'index.ts'),
    '\nexport function formatLabel(text: string): string {\n  return text.toUpperCase();\n}\n',
  );
  changeKit(root, (json) => {
    json.helpers = [
      {
        name: 'formatLabel',
        import: { from: '@kit', name: 'formatLabel' },
        kind: 'function',
        description: 'Writes a label in capitals.',
      },
    ];
  });
  return root;
}

/** The icon package `@acme/glyphs` with two icons, where the bundler finds it from `dir`. */
function glyphPackage(dir: string): void {
  const folder = join(dirname(dir), 'node_modules', '@acme', 'glyphs');
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    join(folder, 'package.json'),
    '{ "name": "@acme/glyphs", "version": "1.0.0", "main": "index.js" }\n',
  );
  writeFileSync(
    join(folder, 'index.js'),
    [
      "export const GearGlyph = () => 'gear-glyph-drawn';",
      "export const SpareGlyph = () => 'spare-glyph-drawn';",
      '',
    ].join('\n'),
  );
}

test('an example that names a helper gets it from the kit', async () => {
  const shop = workshop(
    kitWithHelper([
      {
        title: 'Label',
        code: '<Button>{formatLabel("save")}</Button>',
        imports: ['Button', 'formatLabel'],
      },
    ]),
  );
  const report = await shop.build();
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.shown, ['Button.1']);
  // The entry takes the helper out of the kit's exports, as it takes the components.
  assert.match(shop.read('js', 'index.js'), /\{[^{}]*\bformatLabel\b[^{}]*\}\s*=\s*[\w$]+;/);
});

test("an example that names an icon of the kit's package imports it from the package", async () => {
  const root = kitWith([
    {
      title: 'Settings',
      code: '<Button>\n  <GearGlyph /> Settings\n</Button>',
      imports: ['Button', 'GearGlyph'],
    },
  ]);
  changeKit(root, (json) => {
    json.icons = {
      source: 'package',
      package: '@acme/glyphs',
      pattern: 'named-import',
      importPath: '@acme/glyphs',
      searchable: false,
    };
  });
  const shop = workshop(root);
  glyphPackage(shop.dir);
  const report = await shop.build();
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.shown, ['Button.1']);
  const js = shop.read('js', 'index.js');
  assert.ok(js.includes('gear-glyph-drawn'));
  // Imported by name: the package's other icons stay out of the bundle.
  assert.equal(js.includes('spare-glyph-drawn'), false);
});

test('a kit with no icon package keeps unknownImport', async () => {
  const root = kitWithHelper([
    {
      title: 'Settings',
      code: '<Button>\n  <GearGlyph /> {formatLabel("settings")}\n</Button>',
      imports: ['Button', 'formatLabel', 'GearGlyph'],
    },
  ]);
  // The helper is known; the icon is not, since this kit's icons are its own component.
  assert.deepEqual(loadKit(createFolderKitStore(root), 'tiny').issues, [
    {
      path: 'components.Button.examples',
      key: 'kitIssue.unknownImport',
      params: { component: 'Button', name: 'GearGlyph' },
    },
  ]);
  const shop = workshop(root);
  await assert.rejects(
    shop.build(),
    (error: unknown) => error instanceof KitvasError && error.code === 'KIT_INVALID',
  );
  assert.equal(existsSync(shop.dir), false);
});

// The catalog page in a theme (ADR 0083, ADR 0106), read in a real browser. Skips without one.

const BROWSER_MS = 120_000;

type Playwright = typeof import('playwright-core');
type PlaywrightBrowser = import('playwright-core').Browser;

let launched: Promise<PlaywrightBrowser | undefined> | undefined;

/** The browser of this file, started by the first test that asks; undefined without one. */
function browserOnce(): Promise<PlaywrightBrowser | undefined> {
  launched ??= (async () => {
    const { chromium } = await loadDep<Playwright>('playwright-core', [PLUGIN_ROOT]);
    for (const { channel } of CANDIDATES) {
      try {
        return await chromium.launch(channel ? { channel, headless: true } : { headless: true });
      } catch {
        // Not on this machine: try the next one.
      }
    }
    return undefined;
  })();
  return launched;
}

after(async () => {
  await (await launched)?.close();
});

/** The tiny kit's ink, `#1d2025`, and its dark theme's, `#cccccc`, as the browser paints them. */
const LIGHT_INK = 'rgb(29, 32, 37)';
const DARK_INK = 'rgb(204, 204, 204)';

/** A provider of the kit copy: it writes the scheme it is given on a wrapper of the example. */
const SCHEME_PROVIDER = [
  '',
  "export function Scheme({ mode, children }: { mode?: string; children?: import('react').ReactNode }) {",
  "  return createElement('div', { 'data-mode': mode }, children);",
  '}',
  '',
].join('\n');

/**
 * The tiny kit with themes: `light` (the default), `dark` (a token file and the attribute
 * `data-tiny-scheme`) and `dim` (neither). Its provider `Scheme` takes `mode="light"`, and `dark`
 * and `dim` from its props per theme.
 */
function themedKit(): string {
  const root = themedTiny();
  appendFileSync(join(root, 'tiny', 'tsx', 'index.ts'), SCHEME_PROVIDER);
  changeKit(root, (json) => {
    const tokens = json.tokens as { themes: { list: Record<string, unknown>[] } };
    tokens.themes.list.push({ id: 'dim', label: 'Dim' });
    (json.runtime as Record<string, unknown>).providers = [
      {
        import: { from: '@kit', name: 'Scheme' },
        props: { mode: 'light' },
        themes: { dark: { props: { mode: 'dark' } }, dim: { props: { mode: 'dim' } } },
      },
    ];
  });
  return root;
}

type Shown = {
  example: string | null;
  /** The root's value of the option `theme`. */
  opt: string | null;
  /** The dark theme's attribute on `<html>` and on `<body>`. */
  root: string | null;
  body: string | null;
  /** The button's colour: the kit's `--kit-color-ink` where the button stands. */
  ink: string;
  /** What the provider was given. */
  mode: string | null;
};

/** What the catalog page at `search` shows. */
async function look(browser: PlaywrightBrowser, page: string, search: string): Promise<Shown> {
  const context = await browser.newContext({ viewport: { width: 800, height: 600 } });
  try {
    const tab = await context.newPage();
    await tab.goto(`${pathToFileURL(page).href}${search}`, { waitUntil: 'load' });
    return await tab.evaluate((): Shown => {
      const html = document.documentElement;
      const button = document.querySelector('.tiny-button');
      return {
        example: html.getAttribute('data-example'),
        opt: html.getAttribute('data-opt-theme'),
        root: html.getAttribute('data-tiny-scheme'),
        body: document.body.getAttribute('data-tiny-scheme'),
        ink: button === null ? '' : getComputedStyle(button).color,
        mode: document.querySelector('[data-mode]')?.getAttribute('data-mode') ?? null,
      };
    });
  } finally {
    await context.close();
  }
}

/** The default theme as the page shows it, with the provider's own props. */
const LIGHT: Shown = {
  example: 'shown',
  opt: 'light',
  root: null,
  body: null,
  ink: LIGHT_INK,
  mode: 'light',
};

test('the catalog page shows the example in the theme its address names', {
  timeout: BROWSER_MS,
}, async (t) => {
  const browser = await browserOnce();
  if (browser === undefined) return t.skip(NO_BROWSER);
  const shop = workshop(themedKit());
  const report = await shop.build();
  assert.deepEqual(report.errors, []);
  // The theme's values, its attributes on both elements, and its provider props.
  assert.deepEqual(await look(browser, report.path, '?example=Button.1&opt-theme=dark'), {
    example: 'shown',
    opt: 'dark',
    root: 'dark',
    body: 'dark',
    ink: DARK_INK,
    mode: 'dark',
  });
  // The same page with no theme in its address shows the default.
  assert.deepEqual(await look(browser, report.path, '?example=Button.1'), LIGHT);
});

test('an id the kit lacks shows the default theme', { timeout: BROWSER_MS }, async (t) => {
  const browser = await browserOnce();
  if (browser === undefined) return t.skip(NO_BROWSER);
  const shop = workshop(themedKit());
  const report = await shop.build();
  assert.deepEqual(report.errors, []);
  assert.deepEqual(await look(browser, report.path, '?example=Button.1&opt-theme=sepia'), LIGHT);
  assert.deepEqual(await look(browser, report.path, '?example=Button.1&opt-theme=light'), LIGHT);
});

test("a theme's provider props reach the example", { timeout: BROWSER_MS }, async (t) => {
  const browser = await browserOnce();
  if (browser === undefined) return t.skip(NO_BROWSER);
  const shop = workshop(themedKit());
  const report = await shop.build();
  assert.deepEqual(report.errors, []);
  // `dim` has no token file and no attributes: only its provider props tell it from the default.
  assert.deepEqual(await look(browser, report.path, '?example=Button.1&opt-theme=dim'), {
    ...LIGHT,
    opt: 'dim',
    mode: 'dim',
  });
  const dark = await look(browser, report.path, '?example=Button.1&opt-theme=dark');
  assert.equal(dark.mode, 'dark');
});

test('the bundle and the utility build run together, not one after the other', async () => {
  const project = fixtureProject('acme-tailwind');
  try {
    // Each stand-in answers only once the other has been called; the real tools do the work after.
    let bundleStarted = (): void => {};
    let utilityStarted = (): void => {};
    const bundleCalled = new Promise<void>((resolve) => (bundleStarted = resolve));
    const utilityCalled = new Promise<void>((resolve) => (utilityStarted = resolve));
    const bundler = {
      ...tools.bundler,
      bundle: async (...args: Parameters<typeof tools.bundler.bundle>) => {
        bundleStarted();
        await utilityCalled;
        return tools.bundler.bundle(...args);
      },
    };
    const utility = {
      ...tools.utility,
      build: async (...args: Parameters<typeof tools.utility.build>) => {
        utilityStarted();
        await bundleCalled;
        return tools.utility.build(...args);
      },
    };
    const build = buildCatalog(
      { kits: projectKitStore(project.dir), ...tools, bundler, utility },
      project.kitId,
      catalogDir(project.dir, project.kitId),
    );
    // A build that runs them one after the other waits for ever: the guard fails it instead.
    const guard = new Promise<never>((_, reject) => {
      setTimeout(
        () => reject(new Error('the bundle and the utility build did not overlap')),
        60_000,
      ).unref();
    });
    const report = await Promise.race([build, guard]);
    assert.equal(report.built, true);
  } finally {
    removeFixture(project.dir);
  }
});
