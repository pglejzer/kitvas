import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Compiled } from '../../../src/compile/index.ts';
import { createFolderKitWriter } from '../../../src/kit/adapters/folder-writer.ts';
import { compileKit } from '../../../src/kit/app/compile-kit.ts';
import { compiledEntry } from '../../../src/kit/domain/compiled-entry.ts';
import {
  entrySource,
  loadKit,
  PACKAGE_SHEET,
  REFERENCE_FILE,
  type ReferenceRecord,
} from '../../../src/kit/index.ts';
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
  drawAll,
  drawnHtml,
  examplesOf,
  fakeCompiler,
  fakeReference,
  handCompiled,
  KIT_FOLDER,
  KIT_ID,
  kitDir,
  kitText,
  laterRelease,
  PACKAGE,
  PACKAGE_CSS,
  packageKitJson,
  packageProject,
  readKit,
  recording,
  replaceFiles,
  TABLE_WHY,
  VERSION,
  valuesSkeleton,
  withCompiledViews,
  writeKitFile,
} from './fixtures.ts';

const ONLY_PACKAGE = 'kitvas compiles the kit of an installed package only.';
const NO_FRONT_END =
  'kitvas compiles Angular and Vue packages so far. A folder of your project still works: code:<folder>.';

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
      { name: 'Checkbox', state: 'behaviour', share: 0.75, entry: true },
      { name: 'Chip', state: 'look', share: 0.5, entry: true },
      { name: 'Table', state: 'not-compiled', share: 0, entry: false },
    ],
    changed: compiled.files.map((file) => file.path),
    removed: [],
    notCompiled: [{ name: 'Table', why: TABLE_WHY }],
    failed: [SELECT_FAILED],
    skipped: [{ name: 'AcmeBase', why: 'a base class with no selector' }],
    leftOut: [{ name: 'Button', titles: ['Disabled'] }],
    inPlace: [],
    reference: { state: 'not-run', why: 'no browser' },
    measured: 0,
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

test('a gap the compile filled leaves, one still missing and one under a component stay', async () => {
  const open = [
    { path: 'Table', reason: 'missing' },
    { path: 'Button.tone', reason: 'unsupported' },
  ];
  const project = packageProject(
    packageKitJson({ gaps: [{ path: 'Button', reason: 'missing' }, ...open] }),
  );
  await compileKit(compileDeps(project, fakeCompiler(handCompiled())), KIT_ID);
  const { gaps } = JSON.parse(kitText(project, 'kit.json')) as { gaps: unknown };
  assert.deepEqual(gaps, open);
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
    ['Button', 'Checkbox', 'Chip', 'Table'],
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

  const again = await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.deepEqual(again.removed, ['originals/Button.2.html', 'originals/Checkbox.1.html']);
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

  const named = await compileKit(compileDeps(project, compiler), KIT_ID, ['Button']);
  assert.deepEqual(named.removed, []);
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

const THEME = 'node_modules/@acme/ng/prebuilt-themes/azure.css';
const HAND_KEYS = ['Button.1', 'Button.2', 'Checkbox.1', 'Chip.1'];

const recordOf = (project: string): ReferenceRecord =>
  JSON.parse(kitText(project, REFERENCE_FILE)) as ReferenceRecord;

test("a compile with a reference writes the package's originals, the sheet and the record", async () => {
  const project = packageProject(
    packageKitJson({
      source: { type: 'code', package: PACKAGE, version: VERSION, styles: [THEME], urls: [] },
    }),
  );
  const compiled = handCompiled();
  const reference = fakeReference(drawAll(compiled));
  const deps = compileDeps(project, fakeCompiler(compiled), undefined, reference);
  const report = await compileKit(deps, KIT_ID);

  assert.equal(reference.requests.length, 1);
  const [request] = reference.requests;
  assert.equal(request?.project, project);
  assert.equal(request?.package, PACKAGE);
  // The page loads the kit's own sheets as kit.json had them before this compile.
  assert.deepEqual(request?.styles, [THEME]);
  assert.deepEqual(
    request?.examples.map((each) => each.key),
    HAND_KEYS,
  );
  for (const { key, name, title } of examplesOf(compiled)) {
    assert.equal(kitText(project, `originals/${key}.html`), `${drawnHtml(name, title)}\n`, key);
  }
  assert.equal(kitText(project, PACKAGE_SHEET), PACKAGE_CSS);
  const record = recordOf(project);
  assert.equal(kitText(project, REFERENCE_FILE), `${JSON.stringify(record, null, 2)}\n`);
  assert.deepEqual(record.source, { package: PACKAGE, version: VERSION });
  assert.deepEqual(Object.keys(record.examples), HAND_KEYS);
  // Chip's one example waited for its value; the package drew it, so no values file is asked.
  assert.equal(kitHas(project, 'components/Chip.values.json'), false);
  const chip = readKit(project).components.find((entry) => entry.name === 'Chip');
  assert.deepEqual(chip?.examples, [
    {
      title: 'Default',
      code: '<Chip>Tag</Chip>',
      imports: ['Chip'],
      original: 'originals/Chip.1.html',
    },
  ]);
  assert.deepEqual(report.reference, { state: 'ran', drawn: 4, refused: [] });
  for (const path of ['originals/Chip.1.html', PACKAGE_SHEET, REFERENCE_FILE]) {
    assert.ok(report.changed.includes(path), path);
  }
});

test('a second compile with the same answer writes nothing', async () => {
  const project = packageProject();
  const compiled = withCompiledViews(handCompiled());
  const reference = fakeReference(drawAll(compiled));
  await compileKit(compileDeps(project, fakeCompiler(compiled), undefined, reference), KIT_ID);
  const seen = recording(createFolderKitWriter(projectKitsDir(project)));
  const deps = compileDeps(project, fakeCompiler(compiled), seen.writer, reference);
  const again = await compileKit(deps, KIT_ID);
  assert.deepEqual(again.changed, []);
  assert.deepEqual(seen.written, []);
  assert.deepEqual(seen.removed, []);
  assert.deepEqual(again.reference, { state: 'ran', drawn: 4, refused: [] });
});

/** That the kit holds the compiler's files only: no package original, no sheet, no record. */
function assertToday(project: string, compiled: Compiled): void {
  for (const file of compiled.files) {
    assert.equal(kitText(project, file.path), file.text, file.path);
  }
  assert.equal(kitHas(project, 'originals/Chip.1.html'), false);
  assert.equal(kitHas(project, PACKAGE_SHEET), false);
  assert.equal(kitHas(project, REFERENCE_FILE), false);
}

test('with no reference dep the kit is the one of today, and the report says the run did not happen', async () => {
  const project = packageProject();
  const compiled = handCompiled();
  const report = await compileKit(compileDeps(project, fakeCompiler(compiled)), KIT_ID);
  assert.deepEqual(report.reference, { state: 'not-run', why: 'no browser' });
  assert.deepEqual(
    report.changed,
    compiled.files.map((file) => file.path),
  );
  assertToday(project, compiled);
});

test("a run that did not happen leaves a kit with no record as today's", async () => {
  const project = packageProject();
  const compiled = handCompiled();
  const why = 'the package did not settle in 60 s';
  const reference = fakeReference({ state: 'not-run', why });
  const deps = compileDeps(project, fakeCompiler(compiled), undefined, reference);
  const report = await compileKit(deps, KIT_ID);
  assert.equal(reference.requests.length, 1);
  assert.deepEqual(report.reference, { state: 'not-run', why });
  assert.deepEqual(
    report.changed,
    compiled.files.map((file) => file.path),
  );
  assertToday(project, compiled);
});

test("a compile where the run did not happen keeps the package's originals the kit holds, and says so", async () => {
  const project = packageProject();
  const compiled = withCompiledViews(handCompiled());
  const reference = fakeReference(drawAll(compiled), { state: 'not-run', why: 'no browser' });
  const deps = (): ReturnType<typeof compileDeps> =>
    compileDeps(project, fakeCompiler(compiled), undefined, reference);
  await compileKit(deps(), KIT_ID);
  const paths = [REFERENCE_FILE, PACKAGE_SHEET, 'originals/Button.1.html', 'originals/Chip.1.html'];
  const before = paths.map((path) => kitText(project, path));

  const report = await compileKit(deps(), KIT_ID);
  assert.deepEqual(report.reference, { state: 'kept', why: 'no browser', drawn: 4 });
  assert.deepEqual(
    paths.map((path) => kitText(project, path)),
    before,
  );
  assert.deepEqual(report.changed, []);
});

test("a compile with names asks every example and writes only the named components' originals", async () => {
  const project = packageProject();
  const compiled = handCompiled();
  const reference = fakeReference(drawAll(compiled));
  const deps = compileDeps(project, fakeCompiler(compiled), undefined, reference);
  const report = await compileKit(deps, KIT_ID, ['Chip']);
  assert.deepEqual(
    reference.requests.map((request) => request.examples.map((each) => each.key)),
    [HAND_KEYS],
  );
  assert.equal(kitText(project, 'originals/Chip.1.html'), `${drawnHtml('Chip', 'Default')}\n`);
  for (const path of [
    'originals/Button.1.html',
    'originals/Button.2.html',
    'originals/Checkbox.1.html',
  ]) {
    assert.equal(kitHas(project, path), false, path);
  }
  assert.equal(kitText(project, PACKAGE_SHEET), PACKAGE_CSS);
  assert.deepEqual(report.reference, { state: 'ran', drawn: 4, refused: [] });
  // The record changes the named components' entries only and keeps the others as the kit has them.
  assert.deepEqual(Object.keys(recordOf(project).examples), ['Chip.1']);
  await compileKit(deps, KIT_ID, ['Button']);
  assert.deepEqual(Object.keys(recordOf(project).examples), ['Button.1', 'Button.2', 'Chip.1']);
});

test('a whole compile removes the record entry and the original of an example the package no longer has', async () => {
  const project = packageProject();
  const first = withCompiledViews(handCompiled());
  const later = laterRelease((one) =>
    one.name === 'Button' ? { ...one, examples: one.examples.slice(0, 1) } : one,
  );
  const compiler = fakeCompiler(first, later);
  const reference = fakeReference(drawAll(first), drawAll(later));
  await compileKit(compileDeps(project, compiler, undefined, reference), KIT_ID);
  assert.ok(kitHas(project, 'originals/Button.2.html'));
  assert.deepEqual(Object.keys(recordOf(project).examples), HAND_KEYS);

  await compileKit(compileDeps(project, compiler, undefined, reference), KIT_ID);
  assert.equal(kitHas(project, 'originals/Button.2.html'), false);
  assert.deepEqual(Object.keys(recordOf(project).examples), ['Button.1', 'Checkbox.1', 'Chip.1']);
  assert.equal(kitText(project, 'originals/Button.1.html'), `${drawnHtml('Button', 'Primary')}\n`);
});

test("an agent's filled behaviour file survives a compile with a reference", async () => {
  const project = packageProject();
  const compiled = withCompiledViews(handCompiled());
  const reference = fakeReference(drawAll(compiled));
  await compileKit(compileDeps(project, fakeCompiler(compiled), undefined, reference), KIT_ID);
  assert.ok(kitHas(project, 'components/Checkbox.behaviour.ts'));
  writeKitFile(project, 'components/Checkbox.behaviour.ts', FILLED_BEHAVIOUR);

  await compileKit(compileDeps(project, fakeCompiler(compiled), undefined, reference), KIT_ID);
  assert.equal(kitText(project, 'components/Checkbox.behaviour.ts'), FILLED_BEHAVIOUR);
});
