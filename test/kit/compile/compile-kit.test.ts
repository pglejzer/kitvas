import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Compiled } from '../../../src/compile/index.ts';
import { createFolderKitWriter } from '../../../src/kit/adapters/folder-writer.ts';
import { compileKit } from '../../../src/kit/app/compile-kit.ts';
import { compiledEntry } from '../../../src/kit/domain/compiled-entry.ts';
import { entrySource, loadKit } from '../../../src/kit/index.ts';
import { KitvasError, projectKitsDir } from '../../../src/shared/index.ts';
import {
  type Json,
  layeredStore,
  npmKitJson,
  tempProject,
  writeProjectKit,
} from '../helpers/project-kit.ts';
import {
  asJson,
  behaviourSkeleton,
  compileDeps,
  compiledOf,
  component,
  describedCompiled,
  fakeCompiler,
  handCompiled,
  KIT_FOLDER,
  KIT_ID,
  kitDir,
  kitText,
  PACKAGE,
  packageKitJson,
  packageProject,
  readKit,
  recording,
  replaceFiles,
  TABLE_WHY,
  VERSION,
  valuesSkeleton,
  writeKitFile,
} from './fixtures.ts';

const ONLY_PACKAGE = 'kitvas compiles the kit of an installed package only.';
const NO_FRONT_END =
  'kitvas compiles Angular packages so far. A folder of your project still works: code:<folder>.';

const refused =
  (detail: string) =>
  (error: unknown): boolean => {
    assert.ok(error instanceof KitvasError, String(error));
    assert.equal(error.code, 'KIT_SOURCE_INVALID');
    assert.equal(error.params.detail, detail);
    return true;
  };

/** What the compiled kit's kit.json holds for each component with an entry, in IR order. */
const entriesOf = (compiled: Compiled): unknown[] =>
  compiled.components.flatMap((one) => {
    const entry = compiledEntry(compiled, one, KIT_FOLDER);
    return entry === undefined ? [] : [asJson(entry)];
  });

const SELECT_FAILED = {
  name: 'Select',
  why: 'its view does not parse: Expected ";" but found "{"',
};

test('a package code kit gets an entry for each exported compiled component, in IR order', async () => {
  const project = packageProject();
  const compiled = handCompiled();
  const compiler = fakeCompiler({ ...compiled, failed: [SELECT_FAILED] });
  const report = await compileKit(compileDeps(project, compiler), KIT_ID);

  assert.deepEqual(
    compiler.calls.map((call) => [call.project, call.pkg]),
    [[project, PACKAGE]],
  );
  assert.deepEqual(report, {
    package: PACKAGE,
    version: VERSION,
    counts: { done: 1, behaviour: 1, look: 1, notCompiled: 1 },
    share: 0.75,
    components: [
      { name: 'Button', state: 'done', share: 1, entry: true },
      { name: 'Ripple', state: 'done', share: 1, entry: false },
      { name: 'Checkbox', state: 'behaviour', share: 0.75, entry: true },
      { name: 'Chip', state: 'look', share: 0.5, entry: true },
      { name: 'Table', state: 'not-compiled', share: 0, entry: false },
    ],
    changed: compiled.files.map((file) => file.path),
    notCompiled: [{ name: 'Table', why: TABLE_WHY }],
    failed: [SELECT_FAILED],
    skipped: [{ name: 'AcmeBase', why: 'a base class with no selector' }],
    leftOut: [{ name: 'Button', titles: ['Disabled'] }],
  });

  for (const file of compiled.files)
    assert.equal(kitText(project, file.path), file.text, file.path);
  const kit = readKit(project);
  assert.deepEqual(
    kit.components.map((entry) => entry.name),
    ['Button', 'Checkbox', 'Chip'],
  );
  assert.deepEqual(kit.components, entriesOf(compiled));
  assert.deepEqual(kit.runtime.styles.files, ['styles/compiled/Typography.css']);
  assert.deepEqual(kit.source.styles, ['.kitvas/kits/ng/styles/compiled/Typography.css']);

  const loaded = loadKit(layeredStore(project), KIT_ID);
  assert.deepEqual(loaded.issues, []);
  assert.equal(kitText(project, 'generated/kit.ts'), entrySource(loaded)?.text);
});

test('a second compile of the same package writes nothing', async () => {
  const project = packageProject();
  const compiler = fakeCompiler(handCompiled());
  await compileKit(compileDeps(project, compiler), KIT_ID);
  const seen = recording(createFolderKitWriter(projectKitsDir(project)));
  const again = await compileKit(compileDeps(project, compiler, seen.writer), KIT_ID);
  assert.deepEqual(again.changed, []);
  assert.deepEqual(seen.written, []);
  assert.deepEqual(seen.removed, []);
});

const FILLED_BEHAVIOUR = [
  'export function useCheckbox() {',
  "  return { _inputId: 'acme-checkbox-1-input', _onInputClick: () => undefined };",
  '}',
  '',
].join('\n');
const FILLED_VALUES = '{\n  "Default": {\n    "_hasFocus": false\n  }\n}\n';

/** The description after the package gained a member: each skeleton names `_extra` too. */
const withExtraMember = (compiled: Compiled): Compiled =>
  replaceFiles(compiled, {
    'components/Checkbox.behaviour.ts': behaviourSkeleton('Checkbox', [
      '_inputId',
      '_onInputClick',
      '_extra',
    ]),
    'components/Chip.behaviour.ts': behaviourSkeleton('Chip', ['_hasFocus', '_extra']),
    'components/Chip.values.json': valuesSkeleton({ Default: ['_hasFocus', '_extra'] }),
  });

test('a second kit compile after an agent filled the behaviour or the values keeps both byte for byte', async () => {
  const project = packageProject();
  const compiler = fakeCompiler(handCompiled(), withExtraMember(handCompiled()));
  await compileKit(compileDeps(project, compiler), KIT_ID);
  writeKitFile(project, 'components/Checkbox.behaviour.ts', FILLED_BEHAVIOUR);
  writeKitFile(project, 'components/Chip.values.json', FILLED_VALUES);

  const report = await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.equal(kitText(project, 'components/Checkbox.behaviour.ts'), FILLED_BEHAVIOUR);
  assert.equal(kitText(project, 'components/Chip.values.json'), FILLED_VALUES);
  // Chip's behaviour was never filled, so its skeleton follows the members.
  assert.deepEqual(report.changed, ['components/Chip.behaviour.ts']);
  // The compiler reads the values the agent filled, and nothing for a component without them.
  assert.equal(compiler.calls[1]?.values('Chip'), FILLED_VALUES);
  assert.equal(compiler.calls[1]?.values('Button'), undefined);
});

test('a behaviour file with some members written survives a second compile', async () => {
  const project = packageProject();
  const compiler = fakeCompiler(handCompiled());
  await compileKit(compileDeps(project, compiler), KIT_ID);
  // The agent wrote one member and the first line is still there.
  const partial = kitText(project, 'components/Checkbox.behaviour.ts').replace(
    '_inputId: undefined',
    "_inputId: 'acme-checkbox-1-input'",
  );
  writeKitFile(project, 'components/Checkbox.behaviour.ts', partial);

  const report = await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.equal(kitText(project, 'components/Checkbox.behaviour.ts'), partial);
  assert.deepEqual(report.changed, []);
});

test('a skeleton is written again when the members changed', async () => {
  const project = packageProject();
  const later = withExtraMember(handCompiled());
  const compiler = fakeCompiler(handCompiled(), later);
  await compileKit(compileDeps(project, compiler), KIT_ID);
  const report = await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.deepEqual(report.changed, [
    'components/Checkbox.behaviour.ts',
    'components/Chip.behaviour.ts',
    'components/Chip.values.json',
  ]);
  for (const path of report.changed) {
    assert.equal(kitText(project, path), later.files.find((file) => file.path === path)?.text);
  }
});

test("the base tailor's own style entries survive kit compile in their order", async () => {
  const runtime = packageKitJson().runtime as Json;
  const project = packageProject(
    packageKitJson({
      source: {
        type: 'code',
        package: PACKAGE,
        version: VERSION,
        styles: [
          'node_modules/@acme/ng/prebuilt-themes/azure.css',
          '.kitvas/kits/ng/styles/compiled/Old.css',
          'src/styles.css',
        ],
        urls: [],
      },
      runtime: {
        ...runtime,
        styles: {
          files: ['styles/page.css', 'styles/compiled/Old.css', 'styles/fonts.css'],
          generated: 'none',
          imports: [],
        },
      },
    }),
    {
      'styles/page.css': 'body { margin: 0; }\n',
      'styles/fonts.css': '.acme-icon { font-family: serif; }\n',
      'styles/compiled/Old.css': '.acme-old { display: none; }\n',
    },
  );
  // A second run finds its own sheets in the lists and keeps the order all the same.
  for (const run of [1, 2]) {
    await compileKit(compileDeps(project, fakeCompiler(handCompiled())), KIT_ID);
    const kit = readKit(project);
    assert.deepEqual(
      kit.runtime.styles.files,
      ['styles/page.css', 'styles/fonts.css', 'styles/compiled/Typography.css'],
      `run ${run}`,
    );
    assert.deepEqual(
      kit.source.styles,
      [
        'node_modules/@acme/ng/prebuilt-themes/azure.css',
        'src/styles.css',
        '.kitvas/kits/ng/styles/compiled/Typography.css',
      ],
      `run ${run}`,
    );
  }
  assert.equal(kitText(project, 'styles/page.css'), 'body { margin: 0; }\n');
});

test("entries are replaced by name, new ones follow in IR order, and the base tailor's own entries stay", async () => {
  const table = {
    name: 'Table',
    category: 'display',
    description: 'Written by the base tailor from the package.',
    import: { from: 'components/Table', name: 'Table' },
    props: [],
  };
  const older = {
    name: 'Checkbox',
    category: 'display',
    description: 'Written by an older compile.',
    import: { from: 'components/Checkbox', name: 'Checkbox' },
    props: [],
  };
  const project = packageProject(packageKitJson({ components: [table, older] }));
  const compiled = handCompiled();
  await compileKit(compileDeps(project, fakeCompiler(compiled)), KIT_ID);
  const [button, checkbox, chip] = entriesOf(compiled);
  assert.deepEqual(readKit(project).components, [table, checkbox, button, chip]);
});

test('with names only those components and what they use are written, and the answer counts all', async () => {
  const project = packageProject();
  const report = await compileKit(compileDeps(project, fakeCompiler(handCompiled())), KIT_ID, [
    'Checkbox',
  ]);
  assert.deepEqual(report.changed, [
    'components/Checkbox.behaviour.ts',
    'components/Checkbox.css',
    'components/Checkbox.tsx',
    'components/Ripple.css',
    'components/Ripple.tsx',
    'components/compiled.ts',
    'originals/Checkbox.1.html',
    'styles/compiled/Typography.css',
  ]);
  assert.equal(existsSync(join(kitDir(project), 'components', 'Button.tsx')), false);
  assert.deepEqual(
    readKit(project).components.map((entry) => entry.name),
    ['Checkbox'],
  );
  assert.deepEqual(report.counts, { done: 1, behaviour: 1, look: 1, notCompiled: 1 });
  assert.deepEqual(
    report.components.map((one) => one.name),
    ['Button', 'Ripple', 'Checkbox', 'Chip', 'Table'],
  );
});

test('kit compile refuses a kit that is not a package code kit, and one that is not there', async () => {
  const folder = packageProject(
    packageKitJson({ source: { type: 'code', path: 'src/app', styles: [], urls: [] } }),
  );
  const npm = tempProject();
  writeProjectKit(npm, npmKitJson());
  const compiler = fakeCompiler(handCompiled());
  await assert.rejects(
    () => compileKit(compileDeps(folder, compiler), KIT_ID),
    refused(ONLY_PACKAGE),
  );
  await assert.rejects(() => compileKit(compileDeps(npm, compiler), 'acme'), refused(ONLY_PACKAGE));
  await assert.rejects(
    () => compileKit(compileDeps(folder, compiler), 'tiny'),
    refused(ONLY_PACKAGE),
  );
  await assert.rejects(
    () => compileKit(compileDeps(folder, compiler), 'nope'),
    (error: unknown) => error instanceof KitvasError && error.code === 'KIT_NOT_FOUND',
  );
  assert.deepEqual(compiler.calls, []);
});

test('a package no front end reads is refused and nothing is written', async () => {
  const project = packageProject();
  const before = kitText(project, 'kit.json');
  await assert.rejects(
    () => compileKit(compileDeps(project, fakeCompiler(undefined)), KIT_ID),
    refused(NO_FRONT_END),
  );
  assert.equal(kitText(project, 'kit.json'), before);
  assert.equal(existsSync(join(kitDir(project), 'components')), false);
});

/** The description with the first line the compiler writes at the top of each view. */
function withCompiledViews(compiled: Compiled): Compiled {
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
function laterRelease(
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

const handTable = {
  name: 'Table',
  category: 'display',
  description: 'Written by the base tailor from the package.',
  import: { from: 'components/Table', name: 'Table' },
  props: [],
};

const HAND_VIEW = 'export function Table() {\n  return null;\n}\n';

const sourceVersion = (project: string): string =>
  (JSON.parse(kitText(project, 'kit.json')) as { source: { version: string } }).source.version;

const kitHas = (project: string, path: string): boolean => existsSync(join(kitDir(project), path));

const COMPILED_FILES_OF_CHIP = [
  'components/Chip.tsx',
  'components/Chip.css',
  'components/Chip.behaviour.ts',
  'components/Chip.values.json',
];

test('a whole compile removes the compiled entry the package no longer gives, with its files', async () => {
  const project = packageProject(packageKitJson({ components: [handTable] }));
  writeKitFile(project, 'components/Table.tsx', HAND_VIEW);
  const compiler = fakeCompiler(
    withCompiledViews(handCompiled()),
    laterRelease((one) => (one.name === 'Chip' ? undefined : one)),
  );
  await compileKit(compileDeps(project, compiler), KIT_ID);
  for (const path of COMPILED_FILES_OF_CHIP) assert.ok(kitHas(project, path), path);

  await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.deepEqual(
    readKit(project).components.map((entry) => entry.name),
    ['Table', 'Button', 'Checkbox'],
  );
  for (const path of COMPILED_FILES_OF_CHIP) assert.equal(kitHas(project, path), false, path);
  assert.ok(kitHas(project, 'components/Button.tsx'));
  const loaded = loadKit(layeredStore(project), KIT_ID);
  assert.deepEqual(loaded.issues, []);
  assert.equal(kitText(project, 'generated/kit.ts'), entrySource(loaded)?.text);
});

test('a whole compile keeps a hand-written entry, its view and its originals', async () => {
  const project = packageProject(packageKitJson({ components: [handTable] }));
  writeKitFile(project, 'components/Table.tsx', HAND_VIEW);
  writeKitFile(project, 'originals/Table.1.html', '<table></table>\n');
  const compiler = fakeCompiler(
    withCompiledViews(handCompiled()),
    laterRelease((one) => (one.name === 'Button' ? undefined : one)),
  );
  await compileKit(compileDeps(project, compiler), KIT_ID);
  await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.deepEqual(readKit(project).components[0], handTable);
  assert.equal(kitText(project, 'components/Table.tsx'), HAND_VIEW);
  assert.equal(kitText(project, 'originals/Table.1.html'), '<table></table>\n');
});

test('a whole compile removes an original the fresh compile no longer gives', async () => {
  const project = packageProject();
  writeKitFile(project, 'originals/Handmade.1.html', '<p>by hand</p>\n');
  const compiler = fakeCompiler(
    withCompiledViews(handCompiled()),
    laterRelease((one) => {
      // Button loses its second example; Checkbox's example waits for a value now.
      if (one.name === 'Button') return { ...one, examples: one.examples.slice(0, 1) };
      if (one.name !== 'Checkbox') return one;
      const waiting = one.examples.map((each) => ({
        ...each,
        original: null,
        notCompared: 'open values not filled',
      }));
      return { ...one, examples: waiting };
    }),
  );
  await compileKit(compileDeps(project, compiler), KIT_ID);
  for (const path of [
    'originals/Button.1.html',
    'originals/Button.2.html',
    'originals/Checkbox.1.html',
  ]) {
    assert.ok(kitHas(project, path), path);
  }

  await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.ok(kitHas(project, 'originals/Button.1.html'));
  assert.equal(kitHas(project, 'originals/Button.2.html'), false);
  assert.equal(kitHas(project, 'originals/Checkbox.1.html'), false);
  assert.equal(kitText(project, 'originals/Handmade.1.html'), '<p>by hand</p>\n');
});

test('a compile with names removes nothing and leaves the source version, a whole one moves it', async () => {
  const project = packageProject();
  const compiler = fakeCompiler(
    withCompiledViews(handCompiled()),
    laterRelease((one) => (one.name === 'Chip' ? undefined : one), '3.2.0'),
  );
  await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.equal(sourceVersion(project), VERSION);

  await compileKit(compileDeps(project, compiler), KIT_ID, ['Button']);
  assert.equal(sourceVersion(project), VERSION);
  assert.ok(readKit(project).components.some((entry) => entry.name === 'Chip'));
  for (const path of COMPILED_FILES_OF_CHIP) assert.ok(kitHas(project, path), path);

  await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.equal(sourceVersion(project), '3.2.0');
  assert.equal(
    readKit(project).components.some((entry) => entry.name === 'Chip'),
    false,
  );
});

test('a kit.json the contract refuses is refused before any file is written, and the error names the list', async () => {
  const project = packageProject();
  const before = kitText(project, 'kit.json');
  // The contract holds 12 style sheets in `source.styles`.
  const sheets = Array.from({ length: 13 }, (_, at) => `styles/compiled/Sheet${at}.css`);
  const compiled = compiledOf([component('Badge')], { sheets });
  const seen = recording(createFolderKitWriter(projectKitsDir(project)));
  await assert.rejects(
    () => compileKit(compileDeps(project, fakeCompiler(compiled), seen.writer), KIT_ID),
    (error: unknown) => {
      assert.ok(error instanceof KitvasError, String(error));
      assert.equal(error.code, 'KIT_INVALID');
      assert.match(String(error.params.detail), /source\.styles/);
      return true;
    },
  );
  assert.deepEqual(seen.written, []);
  assert.deepEqual(seen.removed, []);
  assert.equal(kitText(project, 'kit.json'), before);
  assert.equal(existsSync(join(kitDir(project), 'components')), false);
});

test('names the package lacks are refused with the first one, and nothing is written', async () => {
  const project = packageProject();
  const seen = recording(createFolderKitWriter(projectKitsDir(project)));
  await assert.rejects(
    () =>
      compileKit(compileDeps(project, fakeCompiler(handCompiled()), seen.writer), KIT_ID, [
        'Chip',
        'Chekbox',
      ]),
    (error: unknown) => {
      assert.ok(error instanceof KitvasError, String(error));
      assert.equal(error.code, 'KIT_COMPONENT_NOT_FOUND');
      assert.equal(error.params.id, KIT_ID);
      assert.equal(error.params.name, 'Chekbox');
      return true;
    },
  );
  assert.deepEqual(seen.written, []);
  assert.equal(existsSync(join(kitDir(project), 'components')), false);
});

test('a description made by the back end becomes a kit that loads with no issue', async () => {
  const project = packageProject();
  const compiled = describedCompiled();
  const report = await compileKit(compileDeps(project, fakeCompiler(compiled)), KIT_ID);
  assert.deepEqual(compiled.sheets, ['styles/compiled/AcmeTypography.css']);
  assert.deepEqual(
    report.changed,
    compiled.files.map((file) => file.path),
  );
  const kit = readKit(project);
  assert.deepEqual(
    kit.components.map((entry) => entry.name),
    ['Badge'],
  );
  assert.deepEqual(kit.runtime.styles.files, compiled.sheets);
  assert.deepEqual(loadKit(layeredStore(project), KIT_ID).issues, []);
});

/** A later release whose compiler reads Chip's and Checkbox's members itself: no file to fill. */
const readInFull = (): Compiled =>
  laterRelease((one) =>
    one.name === 'Chip' || one.name === 'Checkbox'
      ? {
          ...one,
          open: [],
          examples: one.examples.map((each) => ({
            ...each,
            original: each.original ?? '<span></span>',
            notCompared: null,
          })),
        }
      : one,
  );

const SKELETONS = [
  'components/Chip.values.json',
  'components/Chip.behaviour.ts',
  'components/Checkbox.behaviour.ts',
];

test('a whole compile removes a behaviour and a values skeleton the fresh compile no longer gives', async () => {
  const project = packageProject();
  const compiler = fakeCompiler(withCompiledViews(handCompiled()), readInFull());
  await compileKit(compileDeps(project, compiler), KIT_ID);
  for (const path of SKELETONS) assert.ok(kitHas(project, path), path);

  await compileKit(compileDeps(project, compiler), KIT_ID);
  for (const path of SKELETONS) assert.equal(kitHas(project, path), false, path);
  assert.ok(kitHas(project, 'components/Chip.tsx'));
});

test('a whole compile keeps a behaviour and a values file an agent filled, though it no longer gives them', async () => {
  const project = packageProject();
  const compiler = fakeCompiler(withCompiledViews(handCompiled()), readInFull());
  await compileKit(compileDeps(project, compiler), KIT_ID);
  writeKitFile(project, 'components/Checkbox.behaviour.ts', FILLED_BEHAVIOUR);
  writeKitFile(project, 'components/Chip.values.json', FILLED_VALUES);

  await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.equal(kitText(project, 'components/Checkbox.behaviour.ts'), FILLED_BEHAVIOUR);
  assert.equal(kitText(project, 'components/Chip.values.json'), FILLED_VALUES);
  assert.equal(kitHas(project, 'components/Chip.behaviour.ts'), false);
});
