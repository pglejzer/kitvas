// `kit compile` with a package whose look its own code writes into the page of its run: the sheets
// it wrote become one sheet of the kit, listed in its styles, and a theme among them gives a kit
// with none its tokens. The package, its sheets and its properties are invented.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Compiled } from '../../../src/compile/index.ts';
import { compileKit } from '../../../src/kit/app/compile-kit.ts';
import { themeBase } from '../../../src/kit/domain/base/theme-tokens.ts';
import {
  loadKit,
  PACKAGE_STYLES,
  type PackageReference,
  type ReferenceRun,
} from '../../../src/kit/index.ts';
import { ACME_MAP, ACME_TOKENS, layeredStore } from '../helpers/project-kit.ts';
import {
  compileDeps,
  drawAll,
  fakeCompiler,
  fakeReference,
  handCompiled,
  KIT_FOLDER,
  KIT_ID,
  kitDir,
  kitText,
  packageKitJson,
  packageProject,
  readKit,
} from './fixtures.ts';

/** Two parts of the root's properties, as a package writes them: the second sets one again. */
const THEME = ':root,:host{--wd-ink:#102030;--wd-gap:8px}';
const THEME_MORE = ':root,:host{--wd-gap:12px;--wd-radius:4px}';
/** A sheet for the root that sets more than custom properties: no theme. */
const SCHEME =
  ':root,:host{color-scheme:light}@media (prefers-color-scheme: dark){:root,:host{color-scheme:dark}}';
const PARTS = '.wd-swatch{color:var(--wd-ink)}';

const COMPILED_SHEET = 'styles/compiled/Typography.css';
const PAGE = 'styles/page.css';
const TOKENS = 'json/tokens.json';
const MAP = 'json/css-var-map.json';

/** A run that drew every example, in whose page the package's own code wrote `written`. */
function wrote(compiled: Compiled, written: string[]): ReferenceRun {
  const run = drawAll(compiled);
  assert.ok(run.state === 'ran');
  return { ...run, written };
}

const kitHas = (project: string, path: string): boolean =>
  existsSync(join(kitDir(project), ...path.split('/')));

const tokensOf = (project: string): unknown =>
  (JSON.parse(kitText(project, 'kit.json')) as { tokens: unknown }).tokens;

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

test("the sheets a package's code wrote in its run are one sheet of the kit, listed before the compiled ones", async () => {
  const project = packageProject();
  const compiled = handCompiled();
  const reference = fakeReference(wrote(compiled, [PARTS, SCHEME]));
  const deps = compileDeps(project, fakeCompiler(compiled), undefined, reference);

  const report = await compileKit(deps, KIT_ID);

  // Failed while the kit kept nothing of what the package wrote: no such file.
  assert.equal(kitText(project, PACKAGE_STYLES), `${PARTS}\n${SCHEME}\n`);
  assert.ok(report.changed.includes(PACKAGE_STYLES), report.changed.join());
  const kit = readKit(project);
  assert.deepEqual(kit.runtime.styles.files, [PACKAGE_STYLES, COMPILED_SHEET]);
  assert.deepEqual(kit.source.styles, [
    `${KIT_FOLDER}/${PACKAGE_STYLES}`,
    `${KIT_FOLDER}/${COMPILED_SHEET}`,
  ]);
  // None of them is a theme: the kit's tokens stay as they were.
  assert.deepEqual(tokensOf(project), packageKitJson().tokens);
  assert.equal(kitText(project, TOKENS), '{}\n');
  assert.equal(kitHas(project, PAGE), false);

  // The same run again changes nothing: the sheet keeps its place in both lists.
  const again = await compileKit(deps, KIT_ID);
  assert.deepEqual(again.changed, []);
  assert.deepEqual(again.removed, []);
  assert.deepEqual(readKit(project), kit);
});

test('a run whose package wrote no sheet of its own gives the kit none, and takes away the one an earlier run gave', async () => {
  const compiled = handCompiled();
  const fresh = packageProject();
  const none = fakeReference(drawAll(compiled));
  const bare = compileDeps(fresh, fakeCompiler(compiled), undefined, none);
  const first = await compileKit(bare, KIT_ID);
  assert.equal(kitHas(fresh, PACKAGE_STYLES), false);
  assert.deepEqual(first.removed, []);
  assert.deepEqual(readKit(fresh).runtime.styles.files, [COMPILED_SHEET]);
  assert.deepEqual(readKit(fresh).source.styles, [`${KIT_FOLDER}/${COMPILED_SHEET}`]);

  const project = packageProject();
  const reference = fakeReference(wrote(compiled, [PARTS]), drawAll(compiled));
  const deps = compileDeps(project, fakeCompiler(compiled), undefined, reference);
  await compileKit(deps, KIT_ID);
  assert.equal(kitHas(project, PACKAGE_STYLES), true);

  const later = await compileKit(deps, KIT_ID);

  // Failed while a sheet no run gives any more stayed in the kit and in its lists.
  assert.equal(kitHas(project, PACKAGE_STYLES), false);
  assert.ok(later.removed.includes(PACKAGE_STYLES), later.removed.join());
  assert.deepEqual(readKit(project).runtime.styles.files, [COMPILED_SHEET]);
  assert.deepEqual(readKit(project).source.styles, [`${KIT_FOLDER}/${COMPILED_SHEET}`]);
});

test('a style element the package added with nothing in it is no sheet of the kit', async () => {
  const compiled = handCompiled();
  const project = packageProject();
  const reference = fakeReference(wrote(compiled, ['', ' \n']));
  await compileKit(compileDeps(project, fakeCompiler(compiled), undefined, reference), KIT_ID);
  // Failed while the kit kept a sheet of one line break, which stopped every later run's page.
  assert.equal(kitHas(project, PACKAGE_STYLES), false);
  assert.deepEqual(readKit(project).runtime.styles.files, [COMPILED_SHEET]);
});

test("a kit with no theme takes the root's custom properties the package wrote as its tokens, the parts together in page order", async () => {
  const project = packageProject();
  const compiled = handCompiled();
  const reference = fakeReference(wrote(compiled, [THEME, PARTS, THEME_MORE, SCHEME]));
  const deps = compileDeps(project, fakeCompiler(compiled), undefined, reference);

  await compileKit(deps, KIT_ID);

  // The properties of both theme sheets, the one set twice with its later value.
  const base = themeBase([
    { name: '--wd-ink', value: '#102030' },
    { name: '--wd-gap', value: '12px' },
    { name: '--wd-radius', value: '4px' },
  ]);
  assert.equal(base.count, 3);
  // Failed while a theme the package writes only as it runs gave the kit no token.
  assert.deepEqual(tokensOf(project), {
    ...(packageKitJson().tokens as object),
    cssVars: { prefix: '--wd-', map: MAP },
  });
  assert.equal(kitText(project, TOKENS), json(base.tokens));
  assert.equal(kitText(project, MAP), json(base.map));
  assert.equal(kitText(project, PAGE), base.page);
  // The page sheet after the sheet that sets the properties, both before the compiled ones.
  const kit = readKit(project);
  assert.deepEqual(kit.runtime.styles.files, [PACKAGE_STYLES, PAGE, COMPILED_SHEET]);
  assert.deepEqual(kit.source.styles, [
    `${KIT_FOLDER}/${PACKAGE_STYLES}`,
    `${KIT_FOLDER}/${PAGE}`,
    `${KIT_FOLDER}/${COMPILED_SHEET}`,
  ]);
  assert.deepEqual(loadKit(layeredStore(project), KIT_ID).issues, []);

  // The kit has its theme now: a later compile leaves the base as it is.
  const again = await compileKit(deps, KIT_ID);
  assert.deepEqual(again.changed, []);
  assert.deepEqual(readKit(project), kit);
});

// Failed while the originals were drawn before the kit had the page its theme gives: the run's
// page kept the browser's font, and every copy, drawn on the kit's page, measured otherwise.
test('a compile that takes its theme from the run runs the package again, on the page that theme gives the kit', async () => {
  const project = packageProject();
  const compiled = handCompiled();
  const reference = fakeReference(wrote(compiled, [THEME, PARTS]));
  const pages: boolean[] = [];
  const seeing: PackageReference = {
    run(request) {
      pages.push(kitHas(project, PAGE));
      return reference.run(request);
    },
  };
  const deps = compileDeps(project, fakeCompiler(compiled), undefined, seeing);

  const report = await compileKit(deps, KIT_ID);

  const [first, second] = reference.requests;
  assert.equal(reference.requests.length, 2);
  assert.deepEqual(second?.styles, [...(first?.styles ?? []), `${KIT_FOLDER}/${PAGE}`]);
  assert.deepEqual(pages, [false, true]);
  assert.ok(report.changed.includes(PAGE));
  // The kit has its theme now: a later compile runs the package once.
  await compileKit(deps, KIT_ID);
  assert.equal(reference.requests.length, 3);
});

test('a kit that has a theme of its own keeps its tokens and its map', async () => {
  const tokens = {
    file: TOKENS,
    format: 'dtcg-2025.10',
    cssVars: { prefix: '--acme-', map: MAP },
  };
  const project = packageProject(packageKitJson({ tokens }), {
    [TOKENS]: json(ACME_TOKENS),
    [MAP]: json(ACME_MAP),
  });
  const compiled = handCompiled();
  const reference = fakeReference(wrote(compiled, [THEME]));

  await compileKit(compileDeps(project, fakeCompiler(compiled), undefined, reference), KIT_ID);

  assert.deepEqual(tokensOf(project), tokens);
  assert.equal(kitText(project, TOKENS), json(ACME_TOKENS));
  assert.equal(kitText(project, MAP), json(ACME_MAP));
  assert.equal(kitHas(project, PAGE), false);
  // What the package wrote is still the kit's sheet.
  assert.equal(kitText(project, PACKAGE_STYLES), `${THEME}\n`);
  assert.deepEqual(readKit(project).runtime.styles.files, [PACKAGE_STYLES, COMPILED_SHEET]);
});
