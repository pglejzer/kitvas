// `kit compile --names` of a kit read from types: the named components and their families are
// compiled and tried again, and the rest of kit.json stays as it is. The browser is a fake that
// draws from a table of codes; the package and its components are invented.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Described, DescribedComponent } from '../../../../src/compile/index.ts';
import { createProjectFiles } from '../../../../src/kit/adapters/project-files.ts';
import { compileDescribedKit } from '../../../../src/kit/app/compile-described.ts';
import { trialKit } from '../../../../src/kit/app/compile-trial.ts';
import type { DrawExamples } from '../../../../src/kit/ports/draw.ts';
import type { RootFacts } from '../../../../src/kit/ports/project-root.ts';
import { KitvasError } from '../../../../src/shared/index.ts';
import {
  compileDeps,
  fakeCompiler,
  KIT_ID,
  kitDir,
  kitText,
  readKit,
  recording,
  writeKitFile,
} from '../fixtures.ts';
import {
  describedOf,
  drawing,
  examplesOf,
  kitOf,
  npmProject,
  PACKAGE_NAME,
  type Page,
  piece,
  providerOf,
  THREW,
} from './trial-fixtures.ts';

const CARD = piece('Card', 'Card words');
const CARD_NOTE = piece('CardNote', 'Card note');
const FOLD_ROOT = piece('FoldRoot', 'Fold root');
const FOLD_ITEM = piece('FoldItem', 'Fold item');
const ALL = [CARD, CARD_NOTE, FOLD_ROOT, FOLD_ITEM];

/** `one` as its types read after a change. */
const changed = (one: DescribedComponent): DescribedComponent => ({
  ...one,
  description: `${one.name}, described anew.`,
});

/** Compiles the kit of `project` with `names`, then tries what the compile gave. */
async function compileNames(
  project: string,
  described: Described,
  names: string[],
  draw: DrawExamples,
  facts?: RootFacts,
) {
  const { writer, written } = recording(compileDeps(project, fakeCompiler()).kitWriter);
  const compiler = { ...fakeCompiler(), describe: () => Promise.resolve(described) };
  const deps = compileDeps(project, compiler, writer);
  const compiled = await compileDescribedKit(
    {
      ...deps,
      projectFiles: createProjectFiles,
      bundler: {
        exportNames: () =>
          Promise.resolve({ names: described.components.map((c) => c.import.name), errors: [] }),
      },
      root: () => Promise.resolve(facts),
    },
    KIT_ID,
    names,
  );
  assert.ok(compiled !== undefined);
  const { report, described: read, named } = compiled;
  const trying = { ...deps, draw, projectFiles: createProjectFiles };
  const trial = await trialKit(trying, project, KIT_ID, read, named);
  return { report, trial, written };
}

/** The entry of `name` in kit.json, as text. */
const entryText = (project: string, name: string): string =>
  JSON.stringify(readKit(project).components.find((one) => one.name === name));

/** FoldItem throws unless a FoldRoot holds it, and nothing of the other family draws. */
const foldPage = ({ code }: Page) =>
  code.includes('<Card') || (code.includes('<FoldItem') && !code.includes('<FoldRoot'))
    ? THREW
    : {};

test('one member named: its family alone is drawn, in every round', async () => {
  const project = npmProject(ALL);
  const { calls, draw } = drawing(foldPage);
  const { report, trial } = await compileNames(project, describedOf(ALL), ['FoldItem'], draw);
  assert.deepEqual(calls[0]?.keys, ['FoldRoot.1', 'FoldItem.1']);
  assert.ok(calls.length > 1);
  for (const { keys } of calls) {
    assert.ok(
      keys?.every((key) => key.startsWith('Fold')),
      String(keys),
    );
  }
  assert.deepEqual(
    examplesOf(project, 'FoldItem').map((one) => one.code),
    ['<FoldRoot><FoldItem>Fold item</FoldItem></FoldRoot>'],
  );
  assert.deepEqual(trial.open, []);
  assert.equal(trial.drawn, 2);
  assert.deepEqual(report.removed, []);
});

test('the variants tried last still come, with the other family never drawn', async () => {
  const item: DescribedComponent = {
    ...FOLD_ITEM,
    props: [{ name: 'shown', type: 'boolean', default: false }],
  };
  const all = [CARD, CARD_NOTE, FOLD_ROOT, item];
  const project = npmProject(all);
  const { draw } = drawing(({ code }) =>
    code.includes('<FoldItem') && !code.includes('<FoldItem shown') ? THREW : {},
  );
  const { trial } = await compileNames(project, describedOf(all), ['FoldItem'], draw);
  assert.deepEqual(trial.open, []);
  assert.match(examplesOf(project, 'FoldItem')[0]?.code ?? '', /<FoldItem shown/);
});

test('the rest of kit.json stays as it is, also when its types changed', async () => {
  const project = npmProject([CARD, FOLD_ITEM, piece('Gone', 'Gone words'), FOLD_ROOT, CARD_NOTE]);
  const before = readKit(project);
  const described = { ...describedOf(ALL.map(changed)), styleProps: ['margin'] };
  const { report } = await compileNames(
    project,
    { ...described, source: { type: 'npm', package: PACKAGE_NAME, version: '2.0.0' } },
    ['FoldRoot'],
    drawing().draw,
  );
  const after = readKit(project);
  const family = ['FoldItem', 'FoldRoot'];
  const rest = (kit: typeof before) => ({
    ...kit,
    components: kit.components.map((one) => (family.includes(one.name) ? one.name : one)),
  });
  assert.equal(JSON.stringify(rest(after)), JSON.stringify(rest(before)));
  for (const name of family) {
    assert.ok(entryText(project, name).includes(`${name}, described anew.`), name);
  }
  assert.deepEqual(report.removed, []);
});

test('a member that does not draw in this run keeps the entry kit.json holds', async () => {
  const project = npmProject(ALL);
  const kit = readKit(project);
  const root = kit.components.find((one) => one.name === 'FoldRoot');
  assert.ok(root !== undefined);
  Object.assign(root, {
    examples: [{ title: 'Default', code: '<FoldRoot>Drew</FoldRoot>', imports: ['FoldRoot'] }],
    unmarked: true,
  });
  writeKitFile(project, 'kit.json', JSON.stringify(kit));
  const before = entryText(project, 'FoldRoot');
  const { draw } = drawing(({ code }) => (code.includes('<FoldRoot') ? THREW : {}));
  const { trial } = await compileNames(project, describedOf(ALL.map(changed)), ['FoldItem'], draw);
  assert.deepEqual(trial.open, ['FoldRoot']);
  assert.equal(entryText(project, 'FoldRoot'), before);
  assert.ok(entryText(project, 'FoldItem').includes('FoldItem, described anew.'));
});

test('with no browser nothing was tried: every entry stays', async () => {
  const project = npmProject(ALL);
  const before = readKit(project);
  const { trial } = await compileNames(project, describedOf(ALL.map(changed)), ['FoldItem'], () =>
    Promise.resolve(undefined),
  );
  assert.equal(trial.browser, false);
  assert.deepEqual(readKit(project), before);
});

test('a name the description has no component of is refused, and nothing is written', async () => {
  const project = npmProject(ALL);
  const before = kitText(project, 'kit.json');
  const { calls, draw } = drawing();
  await assert.rejects(
    compileNames(project, describedOf(ALL.map(changed)), ['FoldItem', 'Nothing'], draw),
    (error: unknown) => {
      assert.ok(error instanceof KitvasError, String(error));
      assert.equal(error.code, 'KIT_COMPONENT_NOT_FOUND');
      assert.equal(error.params.name, 'Nothing');
      return true;
    },
  );
  assert.equal(kitText(project, 'kit.json'), before);
  assert.equal(existsSync(join(kitDir(project), 'generated', 'kit.ts')), false);
  assert.deepEqual(calls, []);
});

test('no provider is tried or taken, and no sheet is written or added', async () => {
  const project = npmProject(ALL);
  const { runtime } = kitOf(project);
  // Every component fails with no provider, and the page keeps no font.
  const { calls, draw } = drawing(() => ({ ...THREW, font: false }));
  const { report, trial, written } = await compileNames(
    project,
    { ...describedOf(ALL, [providerOf('PaintProvider')]), styles: [`${PACKAGE_NAME}/styles.css`] },
    ['Card'],
    draw,
    {
      file: 'src/main.tsx',
      elements: [{ name: 'PaintProvider', from: PACKAGE_NAME, props: [] }],
      styles: [`${PACKAGE_NAME}/styles.css`],
    },
  );
  assert.ok(calls.every((call) => call.providers.length === 0));
  assert.deepEqual(kitOf(project).runtime, runtime);
  assert.deepEqual(trial.providers, []);
  assert.equal(trial.base, 'kept');
  assert.equal(report.root.file, null);
  assert.ok(!written.includes('styles/page.css'), written.join());
});

test('a named component the kit lacks is added last; one not named is not', async () => {
  const project = npmProject([FOLD_ROOT, CARD]);
  const lamp = piece('Lamp', 'Lamp words');
  const described = describedOf([lamp, piece('Bell', 'Bell words'), FOLD_ROOT, CARD]);
  await compileNames(project, described, ['Lamp'], drawing().draw);
  assert.deepEqual(
    readKit(project).components.map((one) => one.name),
    ['FoldRoot', 'Card', 'Lamp'],
  );
  assert.ok(kitText(project, 'generated/kit.ts').includes('Lamp'));
});
