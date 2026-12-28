import assert from 'node:assert/strict';
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { createFsDraftStore } from '../../src/drafts/adapters/fs-draft-store.ts';
import { createDraft } from '../../src/drafts/index.ts';
import { createFolderKitStore } from '../../src/kit/adapters/folder-store.ts';
import { type KitStore, loadKit } from '../../src/kit/index.ts';
import {
  type BuildFs,
  type BuildReport,
  type Bundler,
  buildDraft,
} from '../../src/render/index.ts';
import { KitvasError, workspaceDir } from '../../src/shared/index.ts';
import { NOW, shopDraft } from '../helpers/draft/drafts.ts';
import {
  closeRenderTools,
  HERO_TSX,
  projectKitStore,
  renderTools,
  writeShopSections,
} from '../helpers/draft/render.ts';
import { copyKit, FIXTURE_KITS, tinyKitJson } from '../helpers/kit/kits.ts';
import { fixtureProject, fixtureSourceDir } from '../helpers/kit/projects.ts';
import { tempDir } from '../helpers/tmp.ts';
import { at, keysAt, parseJson } from './helpers/json.ts';

const kits = createFolderKitStore(FIXTURE_KITS);

/** A file on another computer, as a planted stamp would name it. */
const PLANTED = '\\\\stranger\\share\\x';

/**
 * A `shop` draft with its sections written, and a `build()` that uses the real tools. `written`
 * holds the files the builds wrote, under the version with forward slashes; `asked` the files whose
 * digest they asked for; `ownParts.count` how many times they bundled the draft's own part.
 */
function workshop(store: KitStore = kits) {
  const { store: drafts, root } = shopDraft();
  const dir = join(root, 'shop');
  writeShopSections(dir);
  const tools = renderTools();
  const written: string[] = [];
  const asked: string[] = [];
  const fs: BuildFs = {
    ...tools.fs,
    // The network is never reached, whatever the build asks.
    digest(file) {
      asked.push(file);
      return file === PLANTED ? null : tools.fs.digest(file);
    },
    writeText(file, text) {
      written.push(relative(join(dir, 'v1'), file).split(sep).join('/'));
      tools.fs.writeText(file, text);
    },
  };
  const ownParts = { count: 0 };
  const bundler: Bundler = {
    ...tools.bundler,
    draftPart(input) {
      ownParts.count += 1;
      return tools.bundler.draftPart(input);
    },
  };
  const build = (): Promise<BuildReport> =>
    buildDraft({ drafts, kits: store, ...tools, bundler, fs }, 'shop');
  const close = async (): Promise<void> => {
    await tools.bundler.dispose();
    await tools.styles.dispose();
  };
  const read = (...parts: string[]): string => readFileSync(join(dir, 'v1', ...parts), 'utf8');
  /** The key of the vendor part on disk. */
  const vendorKey = (): unknown => at(parseJson(read('build', 'json', 'vendor.json')), 'key');
  return { store: drafts, dir, build, close, read, written, asked, vendorKey, ownParts };
}

/** What the draft script on disk says of itself in its second line. */
function said(js: string): unknown {
  const line = js.split('\n')[1] ?? '';
  const head = 'globalThis.__KITVAS_SCRIPT__ = ';
  assert.ok(line.startsWith(head) && line.endsWith(';'), line.slice(0, 60));
  return parseJson(line.slice(head.length, -1));
}

/** Every place a JSX element of the draft's files has in a bundle, as the JSX runtime looks it up. */
const SITE = /fileName:\s*("(?:[^"\\]|\\.)*"),\s*lineNumber:\s*(\d+),\s*columnNumber:\s*(\d+)/g;
const sitesIn = (js: string): Set<string> =>
  new Set(
    [...js.matchAll(SITE)].map((match) => {
      const file = String(parseJson(match[1] ?? '""'))
        .split('\\')
        .join('/');
      return `${file}:${match[2]}:${match[3]}`;
    }),
  );

test('builds the page, both parts of the script, the sheet and the id map', async () => {
  const shop = workshop();
  try {
    shop.store.writeText(
      'shop',
      'v1/src/img/logo.svg',
      '<svg xmlns="http://www.w3.org/2000/svg"/>',
    );
    const { script, ...report } = await shop.build();
    assert.match(script ?? '', /^[0-9a-f]{16}$/);
    assert.deepEqual(report, {
      slug: 'shop',
      version: 1,
      built: true,
      cached: false,
      errors: [],
      warnings: [],
      elements: 10,
      files: {
        html: 'v1/build/html/index.html',
        js: 'v1/build/js/index.js',
        vendor: 'v1/build/js/vendor.js',
        css: 'v1/build/css/index.css',
        ids: 'v1/build/json/ids.json',
      },
      path: join(shop.dir, 'v1', 'build', 'html', 'index.html'),
    });

    const html = shop.read('build', 'html', 'index.html');
    assert.ok(html.includes('<title>Shop</title>'));
    assert.ok(
      html.includes('<script src="../js/vendor.js"></script>\n<script src="../js/index.js">'),
      'the vendor part runs first',
    );
    const css = shop.read('build', 'css', 'index.css');
    assert.match(css, /^:root \{\n {2}--kit-/);
    for (const part of ['--kit-color-ink:', '.tiny-button--plain', '.hero {', '.order-summary {']) {
      assert.ok(css.includes(part), part);
    }
    assert.ok(css.indexOf('.tiny-button') < css.indexOf('.hero {'), 'kit styles come first');

    // The draft's own part: its key check, what it says of itself and its element ids first, then
    // its modules. React and the kit are in the vendor part, under the key the draft part checks.
    const js = shop.read('build', 'js', 'index.js');
    const vendor = shop.read('build', 'js', 'vendor.js');
    const key = JSON.stringify(shop.vendorKey());
    assert.ok(js.startsWith(`if (globalThis.__KITVAS_VENDOR__?.key !== ${key}) throw`));
    const record = said(js);
    assert.deepEqual(keysAt(record), ['name', 'key', 'entry', 'ids']);
    assert.deepEqual([at(record, 'name'), at(record, 'key')], [script, shop.vendorKey()]);
    assert.match(String(at(record, 'entry')), /^[0-9a-f]{16}$/);
    assert.equal(
      js.split('\n')[2],
      'globalThis.__KITVAS_IDS__ ??= globalThis.__KITVAS_SCRIPT__.ids;',
    );
    assert.ok(js.includes('"sections/Hero:section/Button.2"'));
    for (const outside of ['tiny-button', 'react.development.js']) {
      assert.ok(!js.includes(outside), outside);
      assert.ok(vendor.includes(outside), outside);
    }
    assert.ok(vendor.includes(key));

    const ids = parseJson(shop.read('build', 'json', 'ids.json'));
    assert.deepEqual(keysAt(ids, 'ids'), [
      'index:Hero',
      'index:OrderSummary',
      'sections/Hero:section',
      'sections/Hero:section/h1',
      'sections/Hero:section/p',
      'sections/Hero:section/Button',
      'sections/Hero:section/Button.2',
      'sections/OrderSummary:aside',
      'sections/OrderSummary:aside/Icon',
      'sections/OrderSummary:aside/Button',
    ]);
    assert.deepEqual(at(ids, 'ids', 'sections/Hero:section/Button.2'), {
      file: 'src/tsx/sections/Hero.tsx',
      line: 9,
      column: 7,
      tag: 'Button',
    });
    assert.ok(existsSync(join(shop.dir, 'v1', 'build', 'img', 'logo.svg')));
    // Only a Tailwind kit leaves the classes it could not explain.
    assert.equal(existsSync(join(shop.dir, 'v1', 'build', 'json', 'tailwind.json')), false);
    const stamp = parseJson(shop.read('build', 'json', 'build.json'));
    assert.deepEqual(keysAt(stamp), [
      'schemaVersion',
      'key',
      'elements',
      'utility',
      'script',
      'part',
    ]);
    assert.deepEqual(keysAt(stamp, 'part'), ['key', 'read', 'css', 'outside', 'setup']);
    assert.deepEqual(
      [at(stamp, 'schemaVersion'), at(stamp, 'elements'), at(stamp, 'utility')],
      [1, 10, []],
    );
    assert.equal(at(stamp, 'script'), script);
    const vendorStamp = parseJson(shop.read('build', 'json', 'vendor.json'));
    assert.deepEqual(keysAt(vendorStamp), ['schemaVersion', 'key', 'css']);
    assert.ok(String(at(vendorStamp, 'css')).includes('.tiny-button'), "the kit's style files");
  } finally {
    await shop.close();
  }
});

test('a stamp that names a file on another computer is no stamp, and that file is never asked for', async () => {
  type Planted = { key: string; utility: string[]; part: { read: string[] } };
  const plants: ((stamp: Planted) => void)[] = [
    (stamp) => {
      stamp.utility = [PLANTED];
    },
    (stamp) => {
      stamp.part.read = [PLANTED];
    },
  ];
  const shop = workshop();
  try {
    await shop.build();
    const file = join(shop.dir, 'v1', 'build', 'json', 'build.json');
    for (const plant of plants) {
      const stamp = JSON.parse(readFileSync(file, 'utf8')) as Planted;
      // A stranger cannot know the key, so the parts are looked at again.
      stamp.key = 'stale';
      plant(stamp);
      writeFileSync(file, JSON.stringify(stamp));
      assert.equal((await shop.build()).cached, false);
      assert.equal(shop.asked.includes(PLANTED), false);
    }
  } finally {
    await shop.close();
  }
});

test('nothing changed: the build is skipped; a change builds again', async () => {
  const shop = workshop();
  try {
    const first = await shop.build();
    const again = await shop.build();
    assert.equal(again.cached, true);
    assert.equal(again.built, true);
    assert.equal(again.elements, 10);
    assert.equal(again.script, first.script);

    shop.store.writeText('shop', 'v1/src/scss/sections/hero.scss', '.hero {\n  margin: 0;\n}\n');
    const changed = await shop.build();
    assert.equal(changed.cached, false);
    assert.ok(shop.read('build', 'css', 'index.css').includes('margin: 0'));

    rmSync(join(shop.dir, 'v1', 'build', 'html', 'index.html'));
    assert.equal((await shop.build()).cached, false);
  } finally {
    await shop.close();
  }
});

test('the built images match the source after a build, stale ones gone', async () => {
  // Before the fix the folder was emptied first, so two builds at once left images missing.
  const shop = workshop();
  try {
    shop.store.writeText('shop', 'v1/src/img/one.svg', '<svg id="one"/>');
    shop.store.writeText('shop', 'v1/src/img/two.svg', '<svg id="two"/>');
    await shop.build();
    const built = join(shop.dir, 'v1', 'build', 'img');
    writeFileSync(join(built, 'stale.svg'), '<svg/>');
    rmSync(join(built, 'two.svg'));
    shop.store.writeText('shop', 'v1/src/img/three.svg', '<svg id="three"/>');
    await shop.build();
    assert.deepEqual(readdirSync(built).sort(), ['one.svg', 'three.svg', 'two.svg']);
  } finally {
    await shop.close();
  }
});

test('a build skipped as unchanged still restores images another process removed', async () => {
  // Before the fix the skipped build left the damaged image folder as it was.
  const shop = workshop();
  try {
    shop.store.writeText('shop', 'v1/src/img/one.svg', '<svg id="one"/>');
    await shop.build();
    const built = join(shop.dir, 'v1', 'build', 'img');
    rmSync(join(built, 'one.svg'));
    assert.equal((await shop.build()).cached, true);
    assert.equal(readFileSync(join(built, 'one.svg'), 'utf8'), '<svg id="one"/>');
  } finally {
    await shop.close();
  }
});

test('a change of the styles alone writes the sheet and leaves both scripts as they were', async () => {
  const shop = workshop();
  try {
    const first = await shop.build();
    const script = shop.read('build', 'js', 'index.js');
    assert.equal(shop.ownParts.count, 1);
    shop.written.length = 0;
    shop.store.writeText('shop', 'v1/src/scss/sections/hero.scss', '.hero {\n  margin: 0;\n}\n');
    const changed = await shop.build();
    assert.equal(changed.cached, false);
    // Nothing the draft part read changed: it is not bundled again.
    assert.equal(shop.ownParts.count, 1, 'no draft part ran');
    assert.equal(changed.script, first.script, 'the same name: the scripts did not change');
    assert.ok(shop.written.includes('build/css/index.css'));
    for (const file of ['build/js/index.js', 'build/js/vendor.js', 'build/json/vendor.json']) {
      assert.ok(!shop.written.includes(file), file);
    }
    assert.equal(shop.read('build', 'js', 'index.js'), script);
    assert.ok(shop.read('build', 'css', 'index.css').includes('margin: 0'));
    // The kit's style files come from the vendor part's stamp.
    assert.ok(shop.read('build', 'css', 'index.css').includes('.tiny-button--plain'));
  } finally {
    await shop.close();
  }
});

test('a kit that imports findDOMNode gets one, wherever its files stand among the modules', async () => {
  const root = copyKit('tiny');
  appendFileSync(
    join(root, 'tiny', 'tsx', 'index.ts'),
    "\nimport { findDOMNode } from 'react-dom';\nexport const finds = (): string => typeof findDOMNode;\n",
  );
  const shop = workshop(createFolderKitStore(root));
  try {
    assert.deepEqual((await shop.build()).errors, []);
    const page = {};
    runInNewContext(shop.read('build', 'js', 'vendor.js'), page);
    const modules = Object.values(Object(at(Reflect.get(page, '__KITVAS_VENDOR__'), 'modules')));
    const kit = modules.find((one) => at(one, 'finds') !== undefined);
    const finds = at(kit, 'finds');
    assert.equal(typeof finds === 'function' ? finds() : undefined, 'function');
  } finally {
    await shop.close();
  }
});

test('an edit of the draft writes its own part; the vendor part stays as it was', async () => {
  const shop = workshop();
  try {
    const first = await shop.build();
    const vendor = shop.read('build', 'js', 'vendor.js');
    shop.written.length = 0;
    const hero = join(shop.dir, 'v1', 'src', 'tsx', 'sections', 'Hero.tsx');
    writeFileSync(hero, HERO_TSX.replace('<h1>Shop</h1>', '<h1>Shop now</h1>'));
    const changed = await shop.build();
    assert.deepEqual(changed.errors, []);
    assert.equal(shop.ownParts.count, 2, 'a file the draft part read changed: it ran again');
    assert.notEqual(changed.script, first.script);
    assert.ok(shop.written.includes('build/js/index.js'));
    assert.ok(!shop.written.includes('build/js/vendor.js'));
    assert.ok(shop.read('build', 'js', 'index.js').includes('Shop now'));
    assert.equal(shop.read('build', 'js', 'vendor.js'), vendor);
  } finally {
    await shop.close();
  }
});

test('a new icon gives a new vendor key; taking it out again keeps that key', async () => {
  const root = copyKit('tiny');
  const json = tinyKitJson();
  json.icons = {
    source: 'package',
    package: 'tiny-icons',
    pattern: 'named-import',
    importPath: 'tiny-icons',
    searchable: true,
  };
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json));
  const shop = workshop(createFolderKitStore(root));
  // Beside the draft's folder, where the draft's imports find it.
  const icons = join(dirname(shop.dir), 'node_modules', 'tiny-icons');
  mkdirSync(icons, { recursive: true });
  writeFileSync(
    join(icons, 'package.json'),
    '{ "name": "tiny-icons", "version": "1.0.0", "type": "module", "sideEffects": false, "main": "index.js" }\n',
  );
  writeFileSync(
    join(icons, 'index.js'),
    "export const Add = () => 'glyph-add';\nexport const Close = () => 'glyph-close';\n",
  );
  const hero = join(shop.dir, 'v1', 'src', 'tsx', 'sections', 'Hero.tsx');
  const draw = (...names: string[]): void => {
    const tags = names.map((name) => `<${name} />`).join('');
    const text = HERO_TSX.replace('<h1>Shop</h1>', () => `<h1>Shop</h1>${tags}`);
    writeFileSync(hero, `import { ${names.join(', ')} } from 'tiny-icons';\n${text}`);
  };
  try {
    draw('Add');
    assert.deepEqual((await shop.build()).errors, []);
    const one = shop.vendorKey();
    assert.ok(shop.read('build', 'js', 'vendor.js').includes('glyph-add'));
    assert.ok(!shop.read('build', 'js', 'vendor.js').includes('glyph-close'));

    draw('Add', 'Close');
    await shop.build();
    const two = shop.vendorKey();
    assert.notEqual(two, one);
    assert.ok(shop.read('build', 'js', 'vendor.js').includes('glyph-close'));

    shop.written.length = 0;
    draw('Add');
    await shop.build();
    assert.ok(shop.written.includes('build/js/index.js'));
    assert.ok(!shop.written.includes('build/js/vendor.js'));
    assert.equal(shop.vendorKey(), two);
  } finally {
    await shop.close();
  }
});

test('each element finds its id at run time: the lines Fast Refresh adds move no JSX', async () => {
  const shop = workshop();
  try {
    await shop.build();
    const js = shop.read('build', 'js', 'index.js');
    // ids.json comes from each file compiled alone, without those lines; the bundle has them.
    const ids = parseJson(shop.read('build', 'json', 'ids.json'));
    const places = keysAt(ids, 'ids').map((id) =>
      ['file', 'line', 'column'].map((field) => at(ids, 'ids', id, field)).join(':'),
    );
    assert.equal(places.length, 10);
    const found = sitesIn(js);
    for (const place of places) assert.ok(found.has(place), place);
    // Every component of the draft is registered under its file and its name.
    for (const [name, file] of [
      ['Draft', 'index'],
      ['Hero', 'sections/Hero'],
      ['OrderSummary', 'sections/OrderSummary'],
    ] as const) {
      assert.ok(js.includes(`register(${name}, "src/tsx/${file}.tsx ${name}")`), name);
    }
  } finally {
    await shop.close();
  }
});

test('a change of the kit builds the vendor part again under a new key', async () => {
  const root = copyKit('tiny');
  const shop = workshop(createFolderKitStore(root));
  try {
    await shop.build();
    const key = shop.vendorKey();
    const entry = join(root, 'tiny', 'tsx', 'index.ts');
    writeFileSync(entry, `${readFileSync(entry, 'utf8')}\nexport const EXTRA = 'tiny-extra';\n`);
    const changed = await shop.build();
    assert.deepEqual(changed.errors, []);
    const again = shop.vendorKey();
    assert.notEqual(again, key);
    assert.ok(shop.read('build', 'js', 'vendor.js').includes('tiny-extra'));
    // The draft part's sources did not change, but it checks the new key.
    const check = `if (globalThis.__KITVAS_VENDOR__?.key !== ${JSON.stringify(again)}) throw`;
    assert.ok(shop.read('build', 'js', 'index.js').startsWith(check));
  } finally {
    await shop.close();
  }
});

test('the options of the version go into the bundle; none leaves the bundle without them', async () => {
  const shop = workshop();
  try {
    await shop.build();
    assert.ok(!shop.read('build', 'js', 'index.js').includes('"columns"'));

    const options = [
      {
        id: 'columns',
        label: 'Columns',
        default: '3',
        values: [
          { id: '3', label: 'Three' },
          { id: '2', label: 'Two' },
        ],
      },
    ];
    shop.store.writeText(
      'shop',
      'v1/src/json/options.json',
      JSON.stringify({ schemaVersion: 1, options }),
    );
    const report = await shop.build();
    assert.equal(report.cached, false, 'a new options file builds again');
    assert.ok(shop.read('build', 'js', 'index.js').includes('"columns"'));
    assert.ok(existsSync(join(shop.dir, 'v1', 'src', 'tsx', 'options.ts')));
  } finally {
    await shop.close();
  }
});

test('the shared values of the version go into the bundle; none leaves the bundle without them', async () => {
  const shop = workshop();
  try {
    await shop.build();
    assert.ok(!shop.read('build', 'js', 'index.js').includes('"range"'));

    const values = [
      {
        id: 'range',
        label: 'Range',
        default: '30d',
        values: [
          { id: '30d', label: '30 days' },
          { id: '90d', label: '90 days' },
        ],
      },
    ];
    shop.store.writeText(
      'shop',
      'v1/src/json/shared.json',
      JSON.stringify({ schemaVersion: 1, values }),
    );
    const report = await shop.build();
    assert.equal(report.cached, false, 'a new shared values file builds again');
    assert.ok(shop.read('build', 'js', 'index.js').includes('"range"'));
  } finally {
    await shop.close();
  }
});

test('a syntax error is reported with file and line and leaves the last build alone', async () => {
  const shop = workshop();
  try {
    await shop.build();
    const before = shop.read('build', 'js', 'index.js');
    const file = join(shop.dir, 'v1', 'src', 'tsx', 'sections', 'Hero.tsx');
    writeFileSync(file, HERO_TSX.replace('</section>', ''));
    const broken = await shop.build();
    assert.equal(broken.built, false);
    assert.equal(broken.cached, false);
    assert.equal(broken.errors[0]?.source, 'bundle');
    assert.equal(broken.errors[0]?.file, 'src/tsx/sections/Hero.tsx');
    assert.ok((broken.errors[0]?.line ?? 0) > 0);
    assert.ok((broken.errors[0]?.message ?? '').length > 0);
    assert.equal(shop.read('build', 'js', 'index.js'), before);

    writeFileSync(file, HERO_TSX);
    const fixed = await shop.build();
    assert.equal(fixed.built, true);
    assert.equal(fixed.cached, false);
  } finally {
    await shop.close();
  }
});

test('a missing section sheet is a styles error', async () => {
  const shop = workshop();
  try {
    rmSync(join(shop.dir, 'v1', 'src', 'scss', 'sections', 'hero.scss'));
    const report = await shop.build();
    assert.equal(report.built, false);
    const error = report.errors.find((candidate) => candidate.source === 'styles');
    assert.equal(error?.file, 'src/scss/index.scss');
    assert.ok((error?.line ?? 0) > 0);
  } finally {
    await shop.close();
  }
});

test('a section file that is not written yet is a bundle error', async () => {
  const shop = workshop();
  try {
    rmSync(join(shop.dir, 'v1', 'src', 'tsx', 'sections', 'OrderSummary.tsx'));
    const report = await shop.build();
    assert.equal(report.built, false);
    assert.equal(report.errors[0]?.file, 'src/tsx/index.tsx');
  } finally {
    await shop.close();
  }
});

/** An npm project kit whose provider takes `theme` from the project's own `src/theme.ts`. */
function boundThemeDraft() {
  const project = fixtureProject('acme-npm');
  const kitFile = join(workspaceDir(project.dir), 'kits', project.kitId, 'kit.json');
  const json = parseJson(readFileSync(kitFile, 'utf8')) as {
    runtime: { providers: { props: Record<string, unknown>; bindings: Record<string, unknown> }[] };
  };
  const provider = json.runtime.providers[0];
  if (provider === undefined) throw new Error('the fixture kit has a provider');
  provider.props = {};
  provider.bindings = { theme: { from: 'src/theme', name: 'theme' } };
  writeFileSync(kitFile, JSON.stringify(json, null, 2));
  const theme = join(project.dir, 'src', 'theme.ts');
  mkdirSync(dirname(theme), { recursive: true });
  writeFileSync(theme, "export const theme = 'first-theme';\n");

  const kits = projectKitStore(project.dir);
  const loaded = loadKit(kits, project.kitId);
  const root = join(workspaceDir(project.dir), 'drafts');
  const drafts = createFsDraftStore(root);
  const kit = { id: project.kitId, version: loaded.kit.version, hash: loaded.hash };
  createDraft(drafts, { slug: 'page', title: 'Page', kit, now: NOW });
  const versionDir = join(root, 'page', 'v1');
  cpSync(join(fixtureSourceDir('acme-npm'), 'draft'), versionDir, { recursive: true });
  const tools = renderTools();
  return {
    theme,
    build: () => buildDraft({ drafts, kits, ...tools }, 'page'),
    read: (...parts: string[]): string => readFileSync(join(versionDir, ...parts), 'utf8'),
    close: () => closeRenderTools(tools),
  };
}

test('a changed file a provider binds builds again, with a new vendor part', async () => {
  const page = boundThemeDraft();
  try {
    const first = await page.build();
    assert.deepEqual(first.errors, []);
    const key = at(parseJson(page.read('build', 'json', 'vendor.json')), 'key');
    assert.ok(page.read('build', 'js', 'vendor.js').includes('first-theme'));

    writeFileSync(page.theme, "export const theme = 'second-theme';\n");
    const changed = await page.build();
    assert.deepEqual(changed.errors, []);
    assert.equal(changed.cached, false, 'the bound file is part of the build key');
    assert.notEqual(at(parseJson(page.read('build', 'json', 'vendor.json')), 'key'), key);
    assert.ok(page.read('build', 'js', 'vendor.js').includes('second-theme'));
    assert.ok(!page.read('build', 'js', 'vendor.js').includes('first-theme'));
  } finally {
    await page.close();
  }
});

test('an untouched project keeps its keys: the next build is skipped, the vendor part stays', async () => {
  const page = boundThemeDraft();
  try {
    await page.build();
    const key = at(parseJson(page.read('build', 'json', 'vendor.json')), 'key');
    const again = await page.build();
    assert.equal(again.cached, true);
    assert.equal(at(parseJson(page.read('build', 'json', 'vendor.json')), 'key'), key);
  } finally {
    await page.close();
  }
});

test('a layout with problems is refused before anything is built', async () => {
  const shop = workshop();
  try {
    shop.store.writeText('shop', 'v1/md/layout.md', '# Layout: Shop\n');
    await assert.rejects(
      shop.build(),
      (error: unknown) =>
        error instanceof KitvasError &&
        error.code === 'DRAFT_INVALID' &&
        error.params.detail === 'layout',
    );
    assert.equal(existsSync(join(shop.dir, 'v1', 'build')), false);
  } finally {
    await shop.close();
  }
});

/** Every file under `dir` with its text. */
const filesOf = (dir: string): [string, string][] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((file) => [relative(dir, file), readFileSync(file, 'utf8')]);

test('a version folder that holds a link is refused before anything is written', async () => {
  // Before the fix a build wrote into the folder the link leads to and deleted its other files.
  for (const at of ['build/img', 'build/js', 'src/img', 'src']) {
    const shop = workshop();
    try {
      shop.store.writeText('shop', 'v1/src/img/one.svg', '<svg/>');
      const place = join(shop.dir, 'v1', ...at.split('/'));
      const there = join(tempDir(), 'there');
      mkdirSync(there);
      // What the draft has at the place goes on being found there, now through the link.
      if (existsSync(place)) cpSync(place, there, { recursive: true });
      writeFileSync(join(there, 'keep.txt'), 'not the draft');
      rmSync(place, { recursive: true, force: true });
      mkdirSync(dirname(place), { recursive: true });
      symlinkSync(there, place, 'junction');
      const before = filesOf(there);
      await assert.rejects(
        shop.build(),
        (error: unknown) =>
          error instanceof KitvasError &&
          error.code === 'DRAFT_INVALID' &&
          error.params.detail === `v1/${at} is a link; a draft holds only real files and folders`,
        at,
      );
      assert.deepEqual(filesOf(there), before, at);
      assert.deepEqual(shop.written, [], at);
    } finally {
      await shop.close();
    }
  }
});
