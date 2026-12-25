import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { VERIFY_FILE, VERIFY_ONLY_FILE, type VerifyFile } from '../../../src/checks/index.ts';
import type { KitBriefView } from '../../../src/cli/commands/kit/kit-brief.ts';
import type { Compiled } from '../../../src/compile/index.ts';
import { loadKit } from '../../../src/kit/index.ts';
import { catalogDir } from '../../../src/shared/index.ts';
import {
  fakeCompiler,
  handCompiled,
  KIT_ID,
  kitCli,
  kitDir,
  kitText,
  packageProject,
  TABLE_WHY,
  writeKitFile,
} from '../../kit/compile/fixtures.ts';
import { layeredStore, writeText } from '../../kit/helpers/project-kit.ts';

/**
 * A project whose kit `ng` was compiled by `kit compile` from the hand description, and the command
 * over it; `later` is what the compiler gives every call after that one.
 */
async function compiledProject(...later: (Compiled | undefined)[]) {
  const cwd = packageProject();
  const h = kitCli(cwd, fakeCompiler(handCompiled(), ...later));
  assert.equal(await h.run('compile', KIT_ID, '--json'), 0);
  return { cwd, h };
}

/** A verify's answer for the kit as it is on disk now, made at `at`, with these issues. */
function answerNow(cwd: string, at: string, issues: VerifyFile['issues']): VerifyFile {
  return {
    schemaVersion: 3,
    kit: KIT_ID,
    hash: loadKit(layeredStore(cwd), KIT_ID).hash,
    at,
    valid: issues.length === 0,
    steps: {
      schema: 'passed',
      imports: 'passed',
      types: 'passed',
      render: 'passed',
      tokens: 'passed',
      look: 'skipped',
      original: issues.length === 0 ? 'passed' : 'failed',
    },
    issues,
    notes: [],
  };
}

/** Writes the kit's verify.json for the kit as it is on disk now, with these issues. */
function verifyNow(cwd: string, issues: VerifyFile['issues']): void {
  const file = answerNow(cwd, '2026-12-02T10:00:00.000Z', issues);
  writeText(join(catalogDir(cwd, KIT_ID), VERIFY_FILE), JSON.stringify(file));
}

/** Writes the record of a later run of the components `only`, for the kit as it is on disk now. */
function verifyPartNow(cwd: string, only: string[], issues: VerifyFile['issues']): void {
  const file: VerifyFile = { ...answerNow(cwd, '2026-12-02T11:00:00.000Z', issues), only };
  writeText(join(catalogDir(cwd, KIT_ID), VERIFY_ONLY_FILE), JSON.stringify(file));
}

const briefOf = (data: unknown): KitBriefView => data as KitBriefView;

test('`kit brief <id> --json` answers the briefs, the passing and the not compiled', async () => {
  const { cwd, h } = await compiledProject();
  assert.equal(await h.run('brief', KIT_ID, '--json'), 0);
  const path = join(kitDir(cwd), 'briefs', '1.md');
  assert.deepEqual(h.data(), {
    view: 'brief',
    id: KIT_ID,
    briefs: [{ path, names: ['Checkbox', 'Chip'], members: 3 }],
    passing: null,
    notCompiled: [{ name: 'Table', why: TABLE_WHY }],
  });
  assert.ok(existsSync(path));
});

test('`kit brief` reads the run of a part of the kit beside the whole run: the newer speaks for what it ran', async () => {
  const { cwd, h } = await compiledProject();
  verifyNow(cwd, []);
  verifyPartNow(
    cwd,
    ['Checkbox'],
    [
      {
        step: 'original',
        path: 'components.1.examples.0',
        key: 'kitIssue.exportMissing',
        params: { name: 'Checkbox', from: '@acme/ng' },
      },
    ],
  );
  assert.equal(await h.run('brief', KIT_ID, '--json'), 0);
  assert.deepEqual(briefOf(h.data()).passing, ['Button']);
  assert.ok(kitText(cwd, 'briefs/1.md').includes('"Checkbox" is not exported by "@acme/ng".'));
});

test('`kit brief` reads a fresh verify: the passing components, and each issue as its sentence', async () => {
  const { cwd, h } = await compiledProject();
  verifyNow(cwd, []);
  assert.equal(await h.run('brief', KIT_ID, '--json'), 0);
  assert.deepEqual(briefOf(h.data()).passing, ['Button', 'Checkbox']);

  verifyNow(cwd, [
    {
      step: 'original',
      path: 'components.1.examples.0',
      key: 'kitIssue.exportMissing',
      params: { name: 'Checkbox', from: '@acme/ng' },
    },
  ]);
  assert.equal(await h.run('brief', KIT_ID, '--json'), 0);
  assert.deepEqual(briefOf(h.data()).passing, ['Button']);
  assert.ok(kitText(cwd, 'briefs/1.md').includes('"Checkbox" is not exported by "@acme/ng".'));
});

test('`kit brief` names no passing component after a verify that skipped `original`', async () => {
  const { cwd, h } = await compiledProject();
  const answer = answerNow(cwd, '2026-12-02T10:00:00.000Z', []);
  // No browser: the steps that draw did not run.
  const steps: VerifyFile['steps'] = { ...answer.steps, render: 'skipped', original: 'skipped' };
  writeText(join(catalogDir(cwd, KIT_ID), VERIFY_FILE), JSON.stringify({ ...answer, steps }));
  assert.equal(await h.run('brief', KIT_ID, '--json'), 0);
  assert.equal(briefOf(h.data()).passing, null);
});

test('`kit brief --names` briefs only the named components', async () => {
  const { h } = await compiledProject();
  assert.equal(await h.run('brief', KIT_ID, '--names', 'Chip', '--json'), 0);
  assert.deepEqual(
    briefOf(h.data()).briefs.map((brief) => brief.names),
    [['Chip']],
  );
});

test('`kit brief` says where each brief is, and when there is none', async () => {
  const { cwd, h } = await compiledProject();
  assert.equal(await h.run('brief', KIT_ID), 0);
  assert.equal(
    h.out.at(-1),
    [
      'Wrote 1 brief(s) for kit "ng":',
      `  ${join(kitDir(cwd), 'briefs', '1.md')}: Checkbox, Chip (3 member(s))`,
    ].join('\n'),
  );

  writeKitFile(cwd, 'components/Checkbox.behaviour.ts', 'export const useCheckbox = () => ({});\n');
  writeKitFile(cwd, 'components/Chip.behaviour.ts', 'export const useChip = () => ({});\n');
  writeKitFile(
    cwd,
    'components/Chip.values.json',
    '{\n  "Default": {\n    "_hasFocus": false\n  }\n}\n',
  );
  assert.equal(await h.run('brief', KIT_ID), 0);
  assert.equal(h.out.at(-1), 'Kit "ng" has no member left open to brief.');
});

test('`kit brief` of a kit that is not a package code kit, or of a package no front end reads, is KIT_SOURCE_INVALID', async () => {
  const { h } = await compiledProject(undefined);
  assert.equal(await h.run('brief', KIT_ID, '--json'), 36);
  assert.deepEqual(h.failure(), {
    code: 'KIT_SOURCE_INVALID',
    message:
      'The kit source is not usable: kitvas compiles Angular and Vue packages so far. A folder of your project still works: code:<folder>.',
  });
  assert.equal(await h.run('brief', 'tiny', '--json'), 36);
  assert.deepEqual(h.failure(), {
    code: 'KIT_SOURCE_INVALID',
    message: 'The kit source is not usable: kitvas compiles the kit of an installed package only.',
  });
});

test('`kit brief --names` with a name the kit lacks answers an error that names it', async () => {
  const { cwd, h } = await compiledProject();
  assert.equal(await h.run('brief', KIT_ID, '--names', 'Chip, Chekbox', '--json'), 8);
  assert.deepEqual(h.failure(), {
    code: 'KIT_COMPONENT_NOT_FOUND',
    message: 'Kit "ng" has no component "Chekbox".',
  });
  assert.equal(existsSync(join(kitDir(cwd), 'briefs')), false);
});

test('`kit brief` needs a kit id', async () => {
  const { h } = await compiledProject();
  assert.equal(await h.run('brief', '--json'), 2);
  assert.equal(h.failure().code, 'USAGE');
  assert.match(h.failure().message, /kit brief needs a kit id/);
});

test('`kit brief` hands an agent no advice of the verify, and keeps its component out of the passing', async () => {
  const { cwd, h } = await compiledProject();
  verifyNow(cwd, [
    {
      step: 'original',
      path: 'components.1.examples.0',
      key: 'kitIssue.originalNotCompared',
      params: { key: 'Checkbox.1' },
    },
  ]);
  assert.equal(await h.run('brief', KIT_ID, '--json'), 0);
  assert.deepEqual(briefOf(h.data()).passing, ['Button']);
  assert.ok(!kitText(cwd, 'briefs/1.md').includes('is not compared with its original'));
});
