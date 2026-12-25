// `kit compile` with facts at rest: when the package drew every example of a component, the kit
// compiles once more with what it drew as the kit keeps it, writes that answer, and counts the
// components whose copy took a fact apart from those read from the source.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  type Compiled,
  describeIr,
  type Ir,
  type IrComponent,
  type IrExpr,
} from '../../../src/compile/index.ts';
import { createFolderKitWriter } from '../../../src/kit/adapters/folder-writer.ts';
import { compileKit } from '../../../src/kit/app/compile-kit.ts';
import { REFERENCE_FILE, type ReferenceRun } from '../../../src/kit/index.ts';
import type { KitCompiler } from '../../../src/kit/ports/kit-compiler.ts';
import { projectKitsDir } from '../../../src/shared/index.ts';
import { layeredStore } from '../helpers/project-kit.ts';
import {
  behaviourSkeleton,
  compileDeps,
  drawAll,
  drawnHtml,
  fakeCompiler,
  fakeReference,
  handCompiled,
  handIr,
  KIT_ID,
  kitText,
  MEASURED_LINE,
  PACKAGE_CSS,
  type Passes,
  packageProject,
  recording,
  replaceFiles,
  withCompiledViews,
  withFacts,
  writeKitFile,
} from './fixtures.ts';

/** Chip's skeleton as the pass with the package's drawing writes it: its one member measured. */
const CHIP_MEASURED = behaviourSkeleton('Chip', ['_hasFocus']).replace(
  '    _hasFocus: undefined,',
  "    /** Measured in the package's own render. */\n    _hasFocus: (..._args: unknown[]): unknown => false,",
);

/** The hand description's two passes: with the package's drawing, Button and Chip took a fact. */
const twoPasses = (compiled: Compiled): Passes => ({
  read: compiled,
  measured: replaceFiles(withFacts(compiled, ['Button', 'Chip']), {
    'components/Chip.behaviour.ts': CHIP_MEASURED,
  }),
});

/** The passes of a description where only `names` took a fact. */
const factsOf = (compiled: Compiled, names: string[]): Passes => ({
  read: compiled,
  measured: withFacts(compiled, names),
});

/** The run with what the instance of each drawn example held, by key. */
function withValues(
  run: ReferenceRun,
  values: Record<string, Record<string, unknown>>,
): ReferenceRun {
  if (run.state !== 'ran') return run;
  const examples = run.examples.map((each) =>
    each.state === 'drawn' ? { ...each, values: values[each.key] ?? {} } : each,
  );
  return { ...run, examples };
}

test('a compile whose run gave facts compiles once more, and the second answer is written', async () => {
  const project = packageProject();
  const first = withCompiledViews(handCompiled());
  // The kit holds the compiler's files of a compile before any run.
  await compileKit(compileDeps(project, fakeCompiler(first)), KIT_ID);
  const before = behaviourSkeleton('Chip', ['_hasFocus']);
  assert.equal(kitText(project, 'components/Chip.behaviour.ts'), before);

  const compiler = fakeCompiler(twoPasses(first));
  const run = withValues(drawAll(first), { 'Chip.1': { _hasFocus: false } });
  const deps = compileDeps(project, compiler, undefined, fakeReference(run));
  const report = await compileKit(deps, KIT_ID);

  assert.equal(compiler.calls.length, 2);
  assert.equal(compiler.calls[0]?.drawn, undefined, 'the first pass has no drawing');
  const drawn = compiler.calls[1]?.drawn;
  assert.ok(drawn !== undefined, 'the second pass has the drawing');
  // The original's text as the kit keeps it, and what the instance held; the index from 0.
  assert.equal(drawn('Button', 1)?.html.trim(), drawnHtml('Button', 'Accent'));
  assert.deepEqual(drawn('Button', 1)?.values, {});
  assert.deepEqual(drawn('Chip', 0)?.values, { _hasFocus: false });
  assert.equal(drawn('Button', 2), undefined, 'Button has two examples');
  assert.equal(drawn('Table', 0), undefined, 'Table has none');

  const view = kitText(project, 'components/Button.tsx');
  assert.ok(view.endsWith(`${MEASURED_LINE}\n`), view);
  // The skeleton the compiler wrote before is its own: the measured one takes its place.
  assert.equal(kitText(project, 'components/Chip.behaviour.ts'), CHIP_MEASURED);
  for (const path of ['components/Button.tsx', 'components/Chip.behaviour.ts']) {
    assert.ok(report.changed.includes(path), path);
  }
});

test('a compile whose run drew no component whole compiles once', async () => {
  const compiled = withCompiledViews(handCompiled());
  const refusing = { 'Checkbox.1': 'Checkbox needs a form.', 'Chip.1': 'Chip needs a value.' };
  // Button drew both of its examples: one component drawn whole is enough for a second pass.
  const whole = fakeCompiler(factsOf(compiled, ['Button']));
  const some = fakeReference(drawAll(compiled, refusing));
  await compileKit(compileDeps(packageProject(), whole, undefined, some), KIT_ID);
  assert.equal(whole.calls.length, 2);

  // Button drew one of two, Checkbox and Chip none; Ripple and Table have no example to draw.
  const once = fakeCompiler(factsOf(compiled, ['Button']));
  const none = fakeReference(
    drawAll(compiled, { ...refusing, 'Button.2': 'Button needs a parent.' }),
  );
  const report = await compileKit(compileDeps(packageProject(), once, undefined, none), KIT_ID);
  assert.equal(once.calls.length, 1);
  assert.equal(report.measured, 0);

  // No run at all.
  const without = fakeCompiler(factsOf(compiled, ['Button']));
  await compileKit(compileDeps(packageProject(), without), KIT_ID);
  assert.equal(without.calls.length, 1);
});

test('the report counts components with a fact apart from done', async () => {
  const compiled = withCompiledViews(handCompiled());
  // Ripple is drawn by others and offered to no one: it is not counted, as in `counts`.
  const compiler = fakeCompiler(factsOf(compiled, ['Button', 'Ripple', 'Chip']));
  const reference = fakeReference(drawAll(compiled));
  const deps = compileDeps(packageProject(), compiler, undefined, reference);
  const report = await compileKit(deps, KIT_ID);
  assert.equal(report.measured, 2);
  assert.deepEqual(report.counts, { done: 1, behaviour: 1, look: 1, notCompiled: 1 });
});

const FILLED_CHIP = [
  'export function useChip() {',
  '  return { _hasFocus: () => false };',
  '}',
  '',
].join('\n');

test('a filled behaviour file survives', async () => {
  const project = packageProject();
  const first = withCompiledViews(handCompiled());
  const run = drawAll(first);
  await compileKit(
    compileDeps(project, fakeCompiler(first), undefined, fakeReference(run)),
    KIT_ID,
  );
  writeKitFile(project, 'components/Chip.behaviour.ts', FILLED_CHIP);

  const compiler = fakeCompiler(twoPasses(first));
  const deps = compileDeps(project, compiler, undefined, fakeReference(run));
  const report = await compileKit(deps, KIT_ID);
  assert.equal(compiler.calls.length, 2, 'the run gave facts');
  assert.equal(kitText(project, 'components/Chip.behaviour.ts'), FILLED_CHIP);
  assert.ok(!report.changed.includes('components/Chip.behaviour.ts'));
  const view = kitText(project, 'components/Button.tsx');
  assert.ok(view.endsWith(`${MEASURED_LINE}\n`), 'the second answer is written');
});

/** The package's own render of the hand IR's Badge: one class more than the compiler draws. */
const BADGE_HTML =
  '<acme-badge data-kv-scope="Badge" class="acme-badge acme-badge-filled">Badge</acme-badge>';
const BADGE_RUN: ReferenceRun = {
  state: 'ran',
  examples: [{ key: 'Badge.1', state: 'drawn', html: BADGE_HTML, values: {} }],
  css: PACKAGE_CSS,
  written: [],
};

/** The back end over an IR, with the values and the drawing each pass is handed. */
const irCompiler = (ir: Ir): KitCompiler => ({
  compile: (project, pkg, values, drawn) =>
    Promise.resolve({
      ...describeIr(ir, values, drawn),
      failed: [],
      dir: join(project, 'node_modules', ...pkg.split('/')),
    }),
  describe: () => Promise.resolve(undefined),
  vue: () => undefined,
  vueFolder: () => Promise.resolve(undefined),
  sheetFile: (_project, specifier) => specifier,
});

/** Every file a compile writes into the kit `ng`, by its kit path. */
function kitFiles(project: string): Record<string, string> {
  const store = layeredStore(project);
  const folders = ['components', 'originals', 'styles', 'generated'];
  return {
    ...Object.fromEntries(
      folders.flatMap((folder) => Object.entries(store.readTree?.(KIT_ID, folder) ?? {})),
    ),
    'kit.json': kitText(project, 'kit.json'),
    [REFERENCE_FILE]: kitText(project, REFERENCE_FILE),
  };
}

test('a compile whose run could not happen takes its facts from the originals the kit keeps, and writes the same copy', async () => {
  const project = packageProject();
  const reference = fakeReference(BADGE_RUN);
  const ran = await compileKit(
    compileDeps(project, irCompiler(handIr()), undefined, reference),
    KIT_ID,
  );
  assert.equal(ran.measured, 1);
  const view = kitText(project, 'components/Badge.tsx');
  assert.match(view, /acme-badge-filled/, 'the fact is in the copy');
  const before = kitFiles(project);

  // A compile with no browser: the kit's record and originals stand for the run.
  const kept = await compileKit(compileDeps(project, irCompiler(handIr())), KIT_ID);
  assert.deepEqual(kept.reference, { state: 'kept', why: 'no browser', drawn: 1 });
  assert.equal(kept.measured, 1);
  assert.deepEqual(kept.changed, []);
  assert.deepEqual(kitFiles(project), before);
});

test('two whole compiles with facts give the same bytes', async () => {
  const project = packageProject();
  const reference = fakeReference(BADGE_RUN);
  await compileKit(compileDeps(project, irCompiler(handIr()), undefined, reference), KIT_ID);
  assert.match(kitText(project, 'components/Badge.tsx'), /acme-badge-filled/);
  const before = kitFiles(project);

  const seen = recording(createFolderKitWriter(projectKitsDir(project)));
  const again = await compileKit(
    compileDeps(project, irCompiler(handIr()), seen.writer, reference),
    KIT_ID,
  );
  assert.deepEqual(again.changed, []);
  assert.deepEqual(seen.written, []);
  assert.deepEqual(seen.removed, []);
  assert.deepEqual(kitFiles(project), before);
});

test('a component whose one fact went to a filled behaviour file is not counted', async () => {
  const project = packageProject();
  const first = withCompiledViews(handCompiled());
  const run = drawAll(first);
  const onlyChip: Passes = {
    read: first,
    measured: replaceFiles(first, { 'components/Chip.behaviour.ts': CHIP_MEASURED }),
  };
  const fresh = await compileKit(
    compileDeps(project, fakeCompiler(onlyChip), undefined, fakeReference(run)),
    KIT_ID,
  );
  assert.equal(fresh.measured, 1, "the compiler's skeleton takes the fact");
  writeKitFile(project, 'components/Chip.behaviour.ts', FILLED_CHIP);
  const deps = compileDeps(project, fakeCompiler(onlyChip), undefined, fakeReference(run));
  assert.equal((await compileKit(deps, KIT_ID)).measured, 0, 'a filled one keeps its own');
});

/** `tone === 'filled'`: what Badge's host class compares. */
const FILLED: IrExpr = {
  kind: 'binary',
  op: '===',
  left: { kind: 'read', from: 'prop', name: 'tone' },
  right: { kind: 'literal', value: 'filled' },
};

/**
 * The hand IR with a prop on Badge whose source starts it with no value: the package sets it at
 * run time. Badge's examples are at rest, which leaves it, and `tone: filled`, which sets it.
 */
function tonedIr(): Ir {
  const ir = handIr();
  return {
    ...ir,
    components: ir.components.map(
      (one): IrComponent => ({
        ...one,
        host: {
          ...one.host,
          bound: [{ target: 'class', name: 'acme-badge-filled', value: FILLED }],
        },
        props: [{ name: 'tone', source: 'tone', kind: 'string', initial: null }],
        stand: { ...one.stand, gives: { tone: [' [tone]="', '"'] } },
      }),
    ),
  };
}

/** The package's own render of Badge, as it sets the prop and as an example sets it alike. */
const FILLED_HTML =
  '<acme-badge data-kv-scope="Badge" class="acme-badge acme-badge-filled">Badge</acme-badge>';

/** The line of a view that takes its props, each with its default. */
const propsLine = (view: string): string => {
  const line = view.split('\n').find((one) => one.startsWith('  const { '));
  return line ?? '';
};

test("a prop the package sets at run time becomes the copy's default, and the report counts it", async () => {
  const project = packageProject();
  const reference = fakeReference({
    state: 'ran',
    examples: [
      { key: 'Badge.1', state: 'drawn', html: FILLED_HTML, values: { tone: 'filled' } },
      { key: 'Badge.2', state: 'drawn', html: FILLED_HTML, values: {} },
    ],
    css: PACKAGE_CSS,
    written: [],
  });
  const report = await compileKit(
    compileDeps(project, irCompiler(tonedIr()), undefined, reference),
    KIT_ID,
  );
  // The run asked the prop of the example that leaves it, under its own name, and of no other.
  assert.deepEqual(
    reference.requests[0]?.examples.map((each) => each.reads),
    [[{ member: 'tone', fields: [], args: null, as: 'tone' }], []],
  );
  const view = kitText(project, 'components/Badge.tsx');
  const line = propsLine(view);
  assert.match(line, /\btone = [^=]*?\bfilled\b/, line);
  assert.match(line, /measured in the package's own render/i, line);
  assert.equal(report.measured, 1);

  // A compile with no browser: the kit's record stands for the run, and the copy stays.
  const kept = await compileKit(compileDeps(project, irCompiler(tonedIr())), KIT_ID);
  assert.equal(kept.measured, 1);
  assert.equal(kitText(project, 'components/Badge.tsx'), view);
});
