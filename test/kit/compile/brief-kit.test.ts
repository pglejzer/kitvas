import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Compiled } from '../../../src/compile/index.ts';
import { createFolderKitWriter } from '../../../src/kit/adapters/folder-writer.ts';
import { type BriefKitDeps, briefKit } from '../../../src/kit/app/brief-kit.ts';
import { compileKit } from '../../../src/kit/app/compile-kit.ts';
import { type KitWriter, loadKit } from '../../../src/kit/index.ts';
import type { KitCompiler } from '../../../src/kit/ports/kit-compiler.ts';
import { projectKitsDir } from '../../../src/shared/index.ts';
import { layeredStore } from '../helpers/project-kit.ts';
import {
  behaviourMember,
  compileDeps,
  compiledOf,
  component,
  fakeCompiler,
  handCompiled,
  KIT_ID,
  kitDir,
  kitText,
  packageProject,
  recording,
  writeKitFile,
} from './fixtures.ts';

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
  verified: BriefKitDeps['verified'] = () => undefined,
  kitWriter: KitWriter = createFolderKitWriter(projectKitsDir(project)),
): BriefKitDeps => ({ kits: layeredStore(project), kitWriter, compiler, verified });

/** A verify of the kit as it is on disk now, with these issues. */
function fresh(
  project: string,
  issues: { path: string; message: string }[] = [],
): BriefKitDeps['verified'] {
  const { hash } = loadKit(layeredStore(project), KIT_ID);
  return () => ({ hash, issues });
}

const FILLED_CHECKBOX = [
  'export function useCheckbox() {',
  "  return { _inputId: 'acme-checkbox-1-input', _onInputClick: () => undefined };",
  '}',
  '',
].join('\n');

const namesOf = (report: { briefs: { names: string[] }[] }): string[][] =>
  report.briefs.map((brief) => brief.names);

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
  // Chip's values still hold a null: a filled behaviour alone is not enough.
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
    { path: 'components.1.examples.0', message: wider },
    // Button has no open member, so nothing in it is for an agent to fill.
    { path: 'components.Button', message: 'Button does not render.' },
  ]);
  const report = await briefKit(briefDeps(project, compiler, verified), KIT_ID);
  assert.deepEqual(namesOf(report), [['Checkbox', 'Chip']]);
  assert.ok(kitText(project, 'briefs/1.md').includes(wider));
  assert.deepEqual(report.passing, []);
});

test('passing is null without a fresh verify', async () => {
  const { project, compiler } = await compiledKit(handCompiled());
  const none = await briefKit(briefDeps(project, compiler), KIT_ID);
  assert.equal(none.passing, null);
  assert.deepEqual(none.notCompiled, ['Table']);

  const stale = await briefKit(
    briefDeps(project, compiler, () => ({ hash: 'the hash of an older kit', issues: [] })),
    KIT_ID,
  );
  assert.equal(stale.passing, null);

  // Fresh and with no issue: the done and behaviour components whose every example is drawn.
  const passed = await briefKit(briefDeps(project, compiler, fresh(project)), KIT_ID);
  assert.deepEqual(passed.passing, ['Button', 'Checkbox']);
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
