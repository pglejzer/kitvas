import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Compiled, CompiledOpen } from '../../../src/compile/index.ts';
import { createFolderKitWriter } from '../../../src/kit/adapters/folder-writer.ts';
import { type BriefKitDeps, briefKit } from '../../../src/kit/app/brief-kit.ts';
import { compileKit } from '../../../src/kit/app/compile-kit.ts';
import { type KitWriter, loadKit } from '../../../src/kit/index.ts';
import type { KitCompiler } from '../../../src/kit/ports/kit-compiler.ts';
import { KitvasError, projectKitsDir } from '../../../src/shared/index.ts';
import { layeredStore } from '../helpers/project-kit.ts';
import {
  behaviourMember,
  behaviourSkeleton,
  compileDeps,
  compiledOf,
  component,
  example,
  fakeCompiler,
  handCompiled,
  KIT_ID,
  kitDir,
  kitText,
  packageKitJson,
  packageProject,
  recording,
  replaceFiles,
  TABLE_WHY,
  writeKitFile,
} from './fixtures.ts';
import { vueCompiler } from './vue/vue-fixtures.ts';

/** A project whose kit `ng` was compiled from `compiled`, and the compiler that did it. */
async function compiledKit(
  compiled: Compiled,
): Promise<{ project: string; compiler: KitCompiler }> {
  const project = packageProject();
  const compiler = fakeCompiler(compiled);
  await compileKit(compileDeps(project, compiler), KIT_ID);
  return { project, compiler };
}

const briefDeps = (
  project: string,
  compiler: KitCompiler,
  verified: BriefKitDeps['verified'] = () => [],
  kitWriter: KitWriter = createFolderKitWriter(projectKitsDir(project)),
): BriefKitDeps => ({ kits: layeredStore(project), kitWriter, compiler, verified });

type IssueLine = { path: string; message: string; advice: boolean };

/** A kit's verify record: the whole kit's, or with `only` the named components' alone. */
type VerifyRecord = { hash: string; at: string; only?: string[]; issues: IssueLine[] };

/** When the whole run and, later, the run of a part of the kit were made. */
const WHOLE_AT = '2026-12-02T10:00:00.000Z';
const PART_AT = '2026-12-02T11:00:00.000Z';

/** The verify records `kit brief` is given, each of a run whose `original` step ran. */
const records =
  (...list: VerifyRecord[]): BriefKitDeps['verified'] =>
  () =>
    list.map((one) => ({ ...one, original: true }));

/** The hash of the kit as it is on disk now. */
const hashNow = (project: string): string => loadKit(layeredStore(project), KIT_ID).hash;

/** A whole verify of the kit as it is on disk now, with these issues. */
function fresh(project: string, issues: IssueLine[] = []): BriefKitDeps['verified'] {
  return records({ hash: hashNow(project), at: WHOLE_AT, issues });
}

const FILLED_CHECKBOX = [
  'export function useCheckbox() {',
  "  return { _inputId: 'acme-checkbox-1-input', _onInputClick: () => undefined };",
  '}',
  '',
].join('\n');

const namesOf = (report: { briefs: { names: string[] }[] }): string[][] =>
  report.briefs.map((brief) => brief.names);

test('a kit that runs its package has no brief, and passing names what drew and verified', async () => {
  const entry = (name: string, original?: string) => ({
    name,
    category: 'display',
    description: 'A part of the package.',
    import: { from: `components/${name}`, name },
    props: [],
    examples: [{ title: 'Default', code: `<${name} />`, imports: [name], original }],
  });
  const components = [entry('Button', 'originals/Button.1.html'), entry('Chip')];
  const project = packageProject(packageKitJson({ components }), {
    'briefs/1.md': 'of an earlier run\n',
  });
  const compiler = vueCompiler([]);

  assert.deepEqual(await briefKit(briefDeps(project, compiler), KIT_ID), {
    briefs: [],
    passing: null,
    notCompiled: [],
  });
  assert.equal(existsSync(join(kitDir(project), 'briefs')), false);
  const report = await briefKit(briefDeps(project, compiler, fresh(project)), KIT_ID);
  assert.deepEqual(report.passing, ['Button']);

  const source = { type: 'code', path: 'src/ui', runs: 'vue' };
  const folder = packageProject(packageKitJson({ components, source }));
  const own = await briefKit(briefDeps(folder, fakeCompiler(), fresh(folder)), KIT_ID);
  assert.deepEqual([own.briefs, own.passing], [[], ['Button']]);
});

test('seven open components of one file make two briefs', async () => {
  const names = ['ListA', 'ListB', 'ListC', 'ListD', 'ListE', 'ListF', 'ListG'];
  const { project, compiler } = await compiledKit(
    compiledOf(
      names.map((name) =>
        component(name, {
          state: 'behaviour',
          share: 0.5,
          open: [behaviourMember('_id')],
          definitions: [{ name: '_id', text: "_id = 'acme-list-' + nextId++;" }],
          file: 'fesm2022/list.mjs',
        }),
      ),
    ),
  );
  const report = await briefKit(briefDeps(project, compiler), KIT_ID);

  assert.equal(report.briefs.length, 2);
  assert.deepEqual(
    report.briefs.flatMap((brief) => brief.names),
    names,
  );
  for (const brief of report.briefs) {
    assert.ok(brief.names.length <= 6, brief.names.join());
    // One open member each.
    assert.equal(brief.members, brief.names.length);
    const text = readFileSync(brief.path, 'utf8');
    for (const name of brief.names) {
      assert.ok(text.includes(`/components/${name}.behaviour.ts`), name);
    }
  }
  assert.deepEqual(
    report.briefs.map((brief) => brief.path),
    [join(kitDir(project), 'briefs', '1.md'), join(kitDir(project), 'briefs', '2.md')],
  );
});

test('the components of one file stand together in a brief, in IR order', async () => {
  const open = (name: string, file: string) =>
    component(name, { state: 'behaviour', open: [behaviourMember('_id')], file });
  const { project, compiler } = await compiledKit(
    compiledOf([
      open('MenuA', 'fesm2022/menu.mjs'),
      open('TabA', 'fesm2022/tabs.mjs'),
      open('MenuB', 'fesm2022/menu.mjs'),
    ]),
  );
  const report = await briefKit(briefDeps(project, compiler), KIT_ID);
  assert.deepEqual(namesOf(report), [['MenuA', 'MenuB', 'TabA']]);
});

test('a filled behaviour with no issue gets no brief', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  const brief = async () => briefKit(briefDeps(project, compiler, fresh(project)), KIT_ID);
  assert.deepEqual(namesOf(await brief()), [['Checkbox', 'Chip']]);

  writeKitFile(project, 'components/Checkbox.behaviour.ts', FILLED_CHECKBOX);
  assert.deepEqual(namesOf(await brief()), [['Chip']]);
  // Chip's values still hold a fill marker: a filled behaviour alone is not enough.
  writeKitFile(project, 'components/Chip.behaviour.ts', 'export const useChip = () => ({});\n');
  assert.deepEqual(namesOf(await brief()), [['Chip']]);
  writeKitFile(
    project,
    'components/Chip.values.json',
    '{\n  "Default": {\n    "_hasFocus": false\n  }\n}\n',
  );
  assert.deepEqual(namesOf(await brief()), []);
});

test('an issue of a fresh verify brings a filled component back into a brief', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  writeKitFile(project, 'components/Checkbox.behaviour.ts', FILLED_CHECKBOX);
  const wider = 'The copy is 4 px wider than its original.';
  const verified = fresh(project, [
    // The original step names a component by its place in kit.json: Checkbox is the second.
    { path: 'components.1.examples.0', message: wider, advice: false },
    // Button has no open member, so nothing in it is for an agent to fill.
    { path: 'components.Button', message: 'Button does not render.', advice: false },
  ]);
  const report = await briefKit(briefDeps(project, compiler, verified), KIT_ID);
  assert.deepEqual(namesOf(report), [['Checkbox', 'Chip']]);
  assert.ok(kitText(project, 'briefs/1.md').includes(wider));
  assert.deepEqual(report.passing, []);
});

/** The record of a run of the package, as it sits beside `origins.json`: Chip.1 by `by`. */
const referenceOf = (by: 'package' | 'compiler'): string =>
  `${JSON.stringify(
    {
      source: { package: '@acme/ng', version: '3.1.0' },
      examples: {
        'Chip.1':
          by === 'package'
            ? {
                by,
                markup: '<span class="acme-chip">Tag</span>',
                values: { _hasFocus: { tone: 'warm' } },
              }
            : { by, why: 'the example did not settle' },
      },
    },
    null,
    2,
  )}\n`;

test('a brief asks no value for an example the package drew', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  const brief = async () => {
    await briefKit(briefDeps(project, compiler), KIT_ID);
    return kitText(project, 'briefs/1.md');
  };
  const values = `Fill \`${kitDir(project).replaceAll('\\', '/')}/components/Chip.values.json\``;
  assert.ok((await brief()).includes(values));
  writeKitFile(project, 'reference.json', referenceOf('package'));
  assert.ok(!(await brief()).includes(values));
});

test("a brief holds each open member's measured value for each example", async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  writeKitFile(project, 'reference.json', referenceOf('package'));
  await briefKit(briefDeps(project, compiler), KIT_ID);
  const line = kitText(project, 'briefs/1.md')
    .split('\n')
    .find((one) => one.includes('`Default`') && one.includes('`_hasFocus`'));
  assert.ok(line?.includes('{"tone":"warm"}'), String(line));
});

test('a brief of a component the package did not draw is the one of today', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  await briefKit(briefDeps(project, compiler), KIT_ID);
  const today = kitText(project, 'briefs/1.md');
  writeKitFile(project, 'reference.json', referenceOf('compiler'));
  await briefKit(briefDeps(project, compiler), KIT_ID);
  assert.equal(kitText(project, 'briefs/1.md'), today);
});

test('passing is null without a fresh verify', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  const none = await briefKit(briefDeps(project, compiler), KIT_ID);
  assert.equal(none.passing, null);
  assert.deepEqual(none.notCompiled, [{ name: 'Table', why: TABLE_WHY }]);

  const stale = await briefKit(
    briefDeps(
      project,
      compiler,
      records({ hash: 'the hash of an older kit', at: WHOLE_AT, issues: [] }),
    ),
    KIT_ID,
  );
  assert.equal(stale.passing, null);

  // Fresh and with no issue: the done and behaviour components whose every example is drawn.
  const passed = await briefKit(briefDeps(project, compiler, fresh(project)), KIT_ID);
  assert.deepEqual(passed.passing, ['Button', 'Checkbox']);
});

test('a fresh verify that skipped `original` makes no component passing', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  const hash = hashNow(project);
  // No browser: the run found no issue because it compared nothing.
  const skipped = { hash, at: WHOLE_AT, original: false, issues: [] };
  const none = await briefKit(
    briefDeps(project, compiler, () => [skipped]),
    KIT_ID,
  );
  assert.equal(none.passing, null);

  // The whole run compared; the later run of Checkbox did not, and Checkbox is read from that one.
  const whole = { hash, at: WHOLE_AT, original: true, issues: [] };
  const part = { hash, at: PART_AT, only: ['Checkbox'], original: false, issues: [] };
  const one = await briefKit(
    briefDeps(project, compiler, () => [whole, part]),
    KIT_ID,
  );
  assert.deepEqual(one.passing, ['Button']);
});

test('kit brief writes nothing but briefs/, which it empties first', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  writeKitFile(project, 'briefs/9.md', 'A brief of an earlier run.\n');
  const kitJson = kitText(project, 'kit.json');
  const seen = recording(createFolderKitWriter(projectKitsDir(project)));
  await briefKit(briefDeps(project, compiler, undefined, seen.writer), KIT_ID);
  assert.deepEqual(seen.removed, ['briefs']);
  assert.deepEqual(seen.written, ['briefs/1.md']);
  assert.equal(existsSync(join(kitDir(project), 'briefs', '9.md')), false);
  assert.equal(kitText(project, 'kit.json'), kitJson);
});

test('names choose the components to brief, a filled one too', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  writeKitFile(project, 'components/Checkbox.behaviour.ts', FILLED_CHECKBOX);
  const report = await briefKit(briefDeps(project, compiler), KIT_ID, ['Checkbox', 'Button']);
  // Button has no open member: it gets no brief even when named.
  assert.deepEqual(namesOf(report), [['Checkbox']]);
  const text = kitText(project, 'briefs/1.md');
  const dir = kitDir(project).replaceAll('\\', '/');
  assert.ok(text.includes(`${dir}/components/Checkbox.behaviour.ts`), text);
  assert.ok(text.includes(`${dir}/briefs/progress-1.json`), text);
});

test('a name the kit lacks is refused with its name, and the briefs of the last run stay', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  writeKitFile(project, 'briefs/9.md', 'A brief of an earlier run.\n');
  const seen = recording(createFolderKitWriter(projectKitsDir(project)));
  await assert.rejects(
    () =>
      briefKit(briefDeps(project, compiler, undefined, seen.writer), KIT_ID, ['Chip', 'Chekbox']),
    (error: unknown) => {
      assert.ok(error instanceof KitvasError, String(error));
      assert.equal(error.code, 'KIT_COMPONENT_NOT_FOUND');
      assert.equal(error.params.id, KIT_ID);
      assert.equal(error.params.name, 'Chekbox');
      return true;
    },
  );
  assert.deepEqual(seen.removed, []);
  assert.deepEqual(seen.written, []);
  assert.ok(existsSync(join(kitDir(project), 'briefs', '9.md')));
});

/** An open member that changes the look. */
const lookMember = (name: string): CompiledOpen => ({
  name,
  readBy: 'class',
  where: `span.${name}`,
  look: true,
  called: false,
  source: `this.${name}`,
});

test('a member an example reads only after another is filled is offered in a brief', async () => {
  const chip = (members: string[]) =>
    component('Chip', {
      state: 'look',
      share: 0.5,
      examples: [example('Chip', 'Default', '<Chip>Tag</Chip>', null)],
      open: members.map(lookMember),
    });
  const project = packageProject();
  // The first compile reads only _a; once _a has a value the example reads _b too.
  const compiler = fakeCompiler(compiledOf([chip(['_a'])]), compiledOf([chip(['_a', '_b'])]));
  await compileKit(compileDeps(project, compiler), KIT_ID);
  writeKitFile(
    project,
    'components/Chip.values.json',
    '{\n  "Default": {\n    "_a": true\n  }\n}\n',
  );
  // The behaviour file is filled: its first line is gone.
  writeKitFile(
    project,
    'components/Chip.behaviour.ts',
    behaviourSkeleton('Chip', ['_a', '_b']).split('\n').slice(1).join('\n'),
  );

  const report = await briefKit(briefDeps(project, compiler), KIT_ID);
  assert.deepEqual(namesOf(report), [['Chip']]);
  const text = kitText(project, 'briefs/1.md');
  assert.ok(text.includes('- `Default`: `_b`'), text);
  assert.ok(!text.includes('- `Default`: `_a`'), text);
});

test('a brief counts and lists only the keys of the behaviour file', async () => {
  const compiled = replaceFiles(
    compiledOf([
      component('Radio', {
        state: 'behaviour',
        share: 0.5,
        open: [behaviourMember('_id'), behaviourMember('acmeRippleTrigger')],
      }),
    ]),
    { 'components/Radio.behaviour.ts': behaviourSkeleton('Radio', ['_id']) },
  );
  const { project, compiler } = await compiledKit(compiled);
  const report = await briefKit(briefDeps(project, compiler), KIT_ID);

  assert.equal(report.briefs[0]?.members, 1);
  const text = kitText(project, 'briefs/1.md');
  assert.ok(!text.includes('acmeRippleTrigger'), text);
  assert.ok(text.includes('"total":1'), text);
});

test('a component left out as failed is handed on with the ones the compiler could not read', async () => {
  const project = packageProject();
  const compiler = fakeCompiler({
    ...compiledOf([]),
    failed: [{ name: 'Select', why: 'its view does not parse: Expected ";"' }],
  });
  await compileKit(compileDeps(project, compiler), KIT_ID);
  const report = await briefKit(briefDeps(project, compiler), KIT_ID);
  assert.deepEqual(report.notCompiled, [
    { name: 'Select', why: 'its view does not parse: Expected ";"' },
  ]);
});

test('a member given null in the values file is filled: its component needs no brief', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  writeKitFile(project, 'components/Checkbox.behaviour.ts', FILLED_CHECKBOX);
  writeKitFile(project, 'components/Chip.behaviour.ts', 'export const useChip = () => ({});\n');
  writeKitFile(
    project,
    'components/Chip.values.json',
    '{\n  "Default": {\n    "_hasFocus": null\n  }\n}\n',
  );
  const report = await briefKit(briefDeps(project, compiler), KIT_ID);
  assert.deepEqual(namesOf(report), []);
});

test('a component that is not done and has nothing an agent can write is handed on as not compiled, with its reason', async () => {
  const why = 'not read: <wd-outlet [wdPortal]="_portal">';
  const step = component('Step', {
    state: 'look',
    share: 0.9,
    examples: [{ ...example('Step', 'At rest', '<Step />', null), notCompared: why }],
    open: [lookMember('_portal')],
    file: 'fesm2022/stepper.mjs',
  });
  // Its open part is one the compiler could not read: it wrote no behaviour or values file.
  const whole = compiledOf([step]);
  const { project, compiler } = await compiledKit({
    ...whole,
    files: whole.files.filter(
      (file) => !/^components\/Step\.(?:behaviour\.ts|values\.json)$/.test(file.path),
    ),
  });
  const report = await briefKit(briefDeps(project, compiler), KIT_ID);
  assert.deepEqual(namesOf(report), []);
  const handed = report.notCompiled.find((one) => one.name === 'Step');
  assert.ok(handed, JSON.stringify(report.notCompiled));
  assert.ok(handed.why.includes(why), handed.why);
});

test('a component with a member an agent can write, or one that passes as it is, is not handed on as not compiled', async () => {
  // Divider changes no look, every example is drawn, and its behaviour file names no member.
  const divider = component('Divider', {
    state: 'behaviour',
    open: [behaviourMember('_rippleTrigger')],
    examples: [example('Divider', 'At rest', '<Divider />', '<div class="acme-divider"></div>')],
  });
  const compiled = replaceFiles(compiledOf([...handCompiled().components, divider]), {
    'components/Divider.behaviour.ts': behaviourSkeleton('Divider', []),
  });
  const { project, compiler } = await compiledKit(compiled);
  const report = await briefKit(briefDeps(project, compiler), KIT_ID);
  assert.deepEqual(namesOf(report), [['Checkbox', 'Chip']]);
  assert.deepEqual(
    report.notCompiled.map((one) => one.name),
    ['Table'],
  );
});

test("a component's issues come from the newest fresh record that ran it", async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  writeKitFile(project, 'components/Checkbox.behaviour.ts', FILLED_CHECKBOX);
  const hash = hashNow(project);
  const wider = 'The copy is 4 px wider than its original.';
  // The original step names a component by its place in kit.json: Checkbox is the second.
  const atCheckbox = { path: 'components.1.examples.0', message: wider, advice: false };

  // The whole run found it; the run of Checkbox after the fix round did not.
  const mended = await briefKit(
    briefDeps(
      project,
      compiler,
      records(
        { hash, at: PART_AT, only: ['Checkbox'], issues: [] },
        { hash, at: WHOLE_AT, issues: [atCheckbox] },
      ),
    ),
    KIT_ID,
  );
  assert.deepEqual(namesOf(mended), [['Chip']]);
  assert.deepEqual(mended.passing, ['Button', 'Checkbox']);

  // Twin: the run of Checkbox found what the whole run did not.
  const found = await briefKit(
    briefDeps(
      project,
      compiler,
      records(
        { hash, at: WHOLE_AT, issues: [] },
        { hash, at: PART_AT, only: ['Checkbox'], issues: [atCheckbox] },
      ),
    ),
    KIT_ID,
  );
  assert.deepEqual(namesOf(found), [['Checkbox', 'Chip']]);
  assert.ok(kitText(project, 'briefs/1.md').includes(wider));
  assert.deepEqual(found.passing, ['Button']);
});

test("a record speaks only for the components it ran, and only while its hash is the kit's", async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  writeKitFile(project, 'components/Checkbox.behaviour.ts', FILLED_CHECKBOX);
  const hash = hashNow(project);
  const wider = 'The copy is 4 px wider than its original.';
  const whole: VerifyRecord = {
    hash,
    at: WHOLE_AT,
    issues: [{ path: 'components.1.examples.0', message: wider, advice: false }],
  };

  // A newer run of Chip alone says nothing of Checkbox.
  const other = await briefKit(
    briefDeps(project, compiler, records(whole, { hash, at: PART_AT, only: ['Chip'], issues: [] })),
    KIT_ID,
  );
  assert.deepEqual(namesOf(other), [['Checkbox', 'Chip']]);
  assert.ok(kitText(project, 'briefs/1.md').includes(wider));

  // A newer run of Checkbox on an older kit is not read.
  const older = await briefKit(
    briefDeps(
      project,
      compiler,
      records(
        { hash: 'the hash of an older kit', at: PART_AT, only: ['Checkbox'], issues: [] },
        whole,
      ),
    ),
    KIT_ID,
  );
  assert.deepEqual(namesOf(older), [['Checkbox', 'Chip']]);
  assert.ok(kitText(project, 'briefs/1.md').includes(wider));
});

test('passing is worked out from the newest fresh record of each component', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  const hash = hashNow(project);
  // The whole run checked an older kit; the run of Checkbox checked the kit as it is.
  const report = await briefKit(
    briefDeps(
      project,
      compiler,
      records(
        { hash: 'the hash of an older kit', at: WHOLE_AT, issues: [] },
        { hash, at: PART_AT, only: ['Checkbox'], issues: [] },
      ),
    ),
    KIT_ID,
  );
  assert.deepEqual(report.passing, ['Checkbox']);
});

test('a values file the compile gives no more is asked of no agent', async () => {
  const chip = (original: string | null) =>
    component('Chip', {
      state: 'look',
      share: 0.5,
      examples: [example('Chip', 'Default', '<Chip>Tag</Chip>', original)],
      open: [lookMember('_a')],
    });
  const project = packageProject();
  // The first compile waits for _a; a later one draws the example without it.
  const compiler = fakeCompiler(compiledOf([chip(null)]), compiledOf([chip('<span>Tag</span>')]));
  await compileKit(compileDeps(project, compiler), KIT_ID);
  assert.ok(kitText(project, 'components/Chip.values.json').includes('$fill'));
  writeKitFile(
    project,
    'components/Chip.behaviour.ts',
    behaviourSkeleton('Chip', ['_a']).split('\n').slice(1).join('\n'),
  );

  const report = await briefKit(briefDeps(project, compiler), KIT_ID);
  assert.deepEqual(namesOf(report), []);
});

test('an advice of a fresh verify opens no brief and stands in none, and its component is not passing', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  writeKitFile(project, 'components/Checkbox.behaviour.ts', FILLED_CHECKBOX);
  writeKitFile(project, 'components/Chip.behaviour.ts', 'export const useChip = () => ({});\n');
  writeKitFile(
    project,
    'components/Chip.values.json',
    '{\n  "Default": {\n    "_hasFocus": false\n  }\n}\n',
  );
  const nothing = 'Checkbox.1 is not compared with its original: it draws nothing where it stands.';
  const advice = { path: 'components.1.examples.0', message: nothing, advice: true };
  const none = await briefKit(briefDeps(project, compiler, fresh(project, [advice])), KIT_ID);
  assert.deepEqual(namesOf(none), []);
  assert.deepEqual(none.passing, ['Button']);

  // Beside a finding, the component is briefed for the finding alone.
  const wider = 'The copy is 4 px wider than its original.';
  const finding = { path: 'components.1.examples.0', message: wider, advice: false };
  const verified = fresh(project, [advice, finding]);
  const one = await briefKit(briefDeps(project, compiler, verified), KIT_ID);
  assert.deepEqual(namesOf(one), [['Checkbox']]);
  const text = kitText(project, 'briefs/1.md');
  assert.ok(text.includes(wider), text);
  assert.ok(!text.includes(nothing), text);
});
