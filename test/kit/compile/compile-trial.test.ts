// `trialKit`: the examples of a kit read from types, tried in the catalog round after round, and
// kit.json written with what drew. The browser is a fake that draws from a table of codes; the
// trial's rules are the compiler's own. The package and its components are invented.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type {
  Described,
  DescribedComponent,
  DescribedProvider,
  Drawing,
} from '../../../src/compile/index.ts';
import { trialKit } from '../../../src/kit/app/compile-trial.ts';
import { describedEntry } from '../../../src/kit/domain/described/entry.ts';
import type { DrawExamples } from '../../../src/kit/ports/draw.ts';
import type { Json } from '../helpers/project-kit.ts';
import {
  asJson,
  compileDeps,
  fakeCompiler,
  KIT_ID,
  kitDir,
  kitText,
  packageKitJson,
  packageProject,
  writeKitFile,
} from './fixtures.ts';

const PACKAGE_NAME = 'fixture-ui';

/** A component with words for children: its example, alone and opening; no bare form. */
function piece(name: string, words: string): DescribedComponent {
  const example = { title: 'Default', code: `<${name}>${words}</${name}>`, imports: [name] };
  return {
    name,
    import: { from: PACKAGE_NAME, name },
    description: `${name} of the test package.`,
    deprecated: false,
    host: { tags: [], role: null },
    controls: [],
    props: [],
    pairs: [],
    parts: [],
    styling: [],
    example,
    opening: `<${name}>`,
    alone: example,
    bare: null,
    open: [],
  };
}

const providerOf = (name: string): DescribedProvider => ({
  import: { from: PACKAGE_NAME, name },
  props: {},
  bindings: {},
});

const describedOf = (
  components: DescribedComponent[],
  providers: DescribedProvider[] = [],
): Described => ({
  source: { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' },
  components,
  helpers: [],
  styleProps: [],
  styles: [],
  skipped: [],
  missing: [],
  providers,
});

/** A project whose npm kit holds `components` as the compile wrote them, and `providers`. */
const npmProject = (components: DescribedComponent[], providers: Json[] = []): string =>
  packageProject(
    packageKitJson({
      source: { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' },
      components: components.map((one) => asJson(describedEntry(one))),
      runtime: {
        packages: [
          { name: PACKAGE_NAME, version: '1.0.0' },
          { name: 'react', version: '19.3.1' },
        ],
        entry: 'generated/kit.ts',
        styles: { files: [], generated: 'none', imports: [] },
        providers,
        clientOnly: false,
      },
    }),
  );

type RawKit = {
  components: { name: string; examples: { code: string; imports: string[] }[] }[];
  runtime: { providers: { import: { name: string } }[]; styles: { files: string[] } };
};

const kitOf = (project: string): RawKit => JSON.parse(kitText(project, 'kit.json')) as RawKit;

const examplesOf = (project: string, name: string) =>
  kitOf(project).components.find((one) => one.name === name)?.examples ?? [];

/** What a page holds: the example's code, the providers around it, the kit's style files. */
type Page = { code: string; providers: string[]; files: string[] };

/** A page that threw past the example's boundary. */
const THREW: Partial<Drawing> = { shown: false, clean: false };

/**
 * A browser that draws each asked example of kit.json as it stands on disk: shown, clean and with a
 * font unless `answer` says otherwise. It records the keys and the providers of each call.
 */
function drawing(answer: (page: Page) => Partial<Drawing & { font: boolean }> = () => ({})) {
  const calls: { keys: string[] | undefined; providers: string[] }[] = [];
  const draw: DrawExamples = (project, _id, keys) => {
    const kit = kitOf(project);
    const providers = kit.runtime.providers.map((one) => one.import.name);
    calls.push({ keys: keys === undefined ? undefined : [...keys], providers });
    const every = kit.components.flatMap((one) =>
      one.examples.map((each, index) => ({ key: `${one.name}.${index + 1}`, code: each.code })),
    );
    const asked = keys === undefined ? every : every.filter((one) => keys.includes(one.key));
    return Promise.resolve(
      asked.map(({ key, code }) => ({
        key,
        shown: true,
        clean: true,
        tags: {},
        font: true,
        ...answer({ code, providers, files: kit.runtime.styles.files }),
      })),
    );
  };
  return { calls, draw };
}

const trial = (project: string, described: Described, draw: DrawExamples) => {
  const { kits, kitWriter } = compileDeps(project, fakeCompiler());
  return trialKit({ kits, kitWriter, draw }, project, KIT_ID, described);
};

const CARD = piece('Card', 'Card words');
const BADGE = piece('Badge', 'New');
const FOLD_ROOT = piece('FoldRoot', 'Fold root');
const FOLD_ITEM = piece('FoldItem', 'Fold item');

/** FoldItem throws unless a FoldRoot holds it. */
const foldDraw = () =>
  drawing(({ code }) => (code.includes('<FoldItem') && !code.includes('<FoldRoot') ? THREW : {}));

test('no browser: kit.json stays as the compile wrote it, and the report says so', async () => {
  const project = npmProject([CARD]);
  const before = kitText(project, 'kit.json');
  const report = await trial(project, describedOf([CARD], [providerOf('PaintProvider')]), () =>
    Promise.resolve(undefined),
  );
  assert.equal(report.browser, false);
  assert.equal(kitText(project, 'kit.json'), before);
  assert.equal(existsSync(join(kitDir(project), 'styles', 'page.css')), false);
});

test('a page provider under which the failing sample draws is kept and written', async () => {
  const project = npmProject([CARD, BADGE]);
  const { calls, draw } = drawing(({ code, providers }) =>
    code.includes('<Card') && !providers.includes('PaintProvider') ? THREW : {},
  );
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('PaintProvider')]),
    draw,
  );
  assert.deepEqual(calls, [
    // Round 0: every example.
    { keys: undefined, providers: [] },
    // The candidate, judged on the first example of each failing name.
    { keys: ['Card.1'], providers: ['PaintProvider'] },
    // Every example again under the provider kept.
    { keys: undefined, providers: ['PaintProvider'] },
  ]);
  assert.deepEqual(kitOf(project).runtime.providers, [asJson(providerOf('PaintProvider'))]);
  assert.deepEqual(report.providers, ['PaintProvider']);
  assert.deepEqual(report.open, []);
});

test('a provider only its own family needs is never put around the page: its family takes it by name', async () => {
  const sheetProvider = piece('SheetProvider', 'Sheet provider');
  const sheet = piece('Sheet', 'Sheet words');
  const sheetItem = piece('SheetItem', 'Sheet item');
  const project = npmProject([sheetProvider, sheet, sheetItem]);
  const { calls, draw } = drawing(({ code, providers }) =>
    code.includes('<SheetItem') &&
    !code.includes('<SheetProvider') &&
    !providers.includes('SheetProvider')
      ? THREW
      : {},
  );
  const report = await trial(
    project,
    describedOf([sheetProvider, sheet, sheetItem], [providerOf('SheetProvider')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
  assert.ok(calls.every((call) => call.providers.length === 0));
  assert.deepEqual(
    examplesOf(project, 'SheetItem').map((each) => each.code),
    ['<SheetProvider><Sheet><SheetItem>Sheet item</SheetItem></Sheet></SheetProvider>'],
  );
});

test("the kit's own providers are never touched, and no provider round runs", async () => {
  const own = { import: { from: PACKAGE_NAME, name: 'ToneProvider' }, props: {}, bindings: {} };
  const project = npmProject([CARD, BADGE], [own]);
  // Card never draws, whatever wraps it.
  const { calls, draw } = drawing(({ code }) => (code.includes('<Card') ? THREW : {}));
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('PaintProvider')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, [own]);
  assert.ok(calls.every((call) => call.providers.join() === 'ToneProvider'));
  // Nothing drew: the compiled example stays, named open.
  assert.deepEqual(
    examplesOf(project, 'Card').map((each) => each.code),
    ['<Card>Card words</Card>'],
  );
  assert.deepEqual(report.open, ['Card']);
});

test('a part that throws alone ends with its name-chain example, its imports written', async () => {
  const project = npmProject([FOLD_ROOT, FOLD_ITEM]);
  const { calls, draw } = foldDraw();
  const report = await trial(project, describedOf([FOLD_ROOT, FOLD_ITEM]), draw);
  // Round 0 draws every example; the next round only the variants it tries.
  assert.deepEqual(
    calls.map((call) => call.keys),
    [undefined, ['FoldItem.1']],
  );
  const [item, ...more] = examplesOf(project, 'FoldItem');
  assert.equal(more.length, 0);
  assert.equal(item?.code, '<FoldRoot><FoldItem>Fold item</FoldItem></FoldRoot>');
  assert.deepEqual([...(item?.imports ?? [])].sort(), ['FoldItem', 'FoldRoot']);
  assert.deepEqual(
    examplesOf(project, 'FoldRoot').map((each) => each.code),
    ['<FoldRoot>Fold root</FoldRoot>'],
  );
  assert.deepEqual(report.open, []);
  assert.ok(kitText(project, 'generated/kit.ts').includes('FoldItem'));
});

test('two compiles with the same drawings give the same kit.json, byte for byte', async () => {
  const project = npmProject([FOLD_ROOT, FOLD_ITEM]);
  const compiled = kitText(project, 'kit.json');
  const described = describedOf([FOLD_ROOT, FOLD_ITEM]);
  await trial(project, described, foldDraw().draw);
  const first = [kitText(project, 'kit.json'), kitText(project, 'generated/kit.ts')];
  // The next compile writes the examples from the types again before its trial.
  writeKitFile(project, 'kit.json', compiled);
  await trial(project, described, foldDraw().draw);
  assert.deepEqual([kitText(project, 'kit.json'), kitText(project, 'generated/kit.ts')], first);
});

/** The page sheet with the system's fonts (ADR 0142). */
const SYSTEM_PAGE = [
  'body {',
  '  margin: 0;',
  '  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;',
  '}',
  '',
].join('\n');

test('no font and no base: the page sheet with the system fonts is written once and listed', async () => {
  const project = npmProject([CARD]);
  // The page keeps a font only once the kit lists a page sheet.
  const { draw } = drawing(({ files }) => ({ font: files.includes('styles/page.css') }));
  const report = await trial(project, describedOf([CARD]), draw);
  assert.equal(report.base, 'system');
  assert.equal(kitText(project, 'styles/page.css'), SYSTEM_PAGE);
  assert.deepEqual(kitOf(project).runtime.styles.files, ['styles/page.css']);

  await trial(project, describedOf([CARD]), draw);
  assert.deepEqual(kitOf(project).runtime.styles.files, ['styles/page.css']);
  assert.equal(kitText(project, 'styles/page.css'), SYSTEM_PAGE);
});

test('one shown example whose page has no font is enough for the page sheet, as verify reads it', async () => {
  const project = npmProject([CARD, BADGE]);
  // Card's page has a font of its own; Badge's keeps one only once the kit lists a page sheet.
  const { draw } = drawing(({ code, files }) => ({
    font: code.includes('<Card') || files.includes('styles/page.css'),
  }));
  const report = await trial(project, describedOf([CARD, BADGE]), draw);
  assert.equal(report.base, 'system');
  assert.equal(kitText(project, 'styles/page.css'), SYSTEM_PAGE);
  assert.deepEqual(kitOf(project).runtime.styles.files, ['styles/page.css']);
});
