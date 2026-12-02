import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { KitCompileView } from '../../../src/cli/commands/kit/kit-compile.ts';
import type { KitView } from '../../../src/cli/index.ts';
import { projectKitsDir } from '../../../src/shared/index.ts';
import {
  fakeCompiler,
  handCompiled,
  KIT_ID,
  kitCli,
  PACKAGE,
  packageKitJson,
  packageProject,
  REACT,
  TABLE_WHY,
  VERSION,
} from '../../kit/compile/fixtures.ts';
import { tempProject } from '../../kit/helpers/project-kit.ts';

const COUNTS = { done: 1, behaviour: 1, look: 1, notCompiled: 1 };
const SELECT_FAILED = {
  name: 'Select',
  why: 'its view does not parse: Expected ";" but found "{"',
};

test('`kit compile <id> --json` answers the compile report', async () => {
  const cwd = packageProject();
  const compiled = handCompiled();
  const compiler = fakeCompiler(compiled);
  const h = kitCli(cwd, compiler);
  assert.equal(await h.run('compile', KIT_ID, '--json'), 0);

  const data = h.data() as KitCompileView;
  assert.deepEqual(Object.keys(data).sort(), [
    'changed',
    'components',
    'counts',
    'failed',
    'id',
    'leftOut',
    'notCompiled',
    'package',
    'share',
    'skipped',
    'version',
    'view',
  ]);
  assert.equal(data.view, 'compile');
  assert.equal(data.id, KIT_ID);
  assert.equal(data.package, PACKAGE);
  assert.equal(data.version, VERSION);
  assert.deepEqual(data.counts, COUNTS);
  assert.equal(data.share, 0.75);
  assert.deepEqual(
    data.changed,
    compiled.files.map((file) => file.path),
  );
  assert.deepEqual(data.notCompiled, [{ name: 'Table', why: TABLE_WHY }]);
  assert.deepEqual(data.leftOut, [{ name: 'Button', titles: ['Disabled'] }]);
  assert.deepEqual(data.failed, []);
  assert.deepEqual(
    compiler.calls.map((call) => [call.project, call.pkg]),
    [[cwd, PACKAGE]],
  );
});

test('`kit compile` says what it compiled, what it did not and what it left out', async () => {
  const compiled = handCompiled();
  const h = kitCli(packageProject(), fakeCompiler({ ...compiled, failed: [SELECT_FAILED] }));
  assert.equal(await h.run('compile', KIT_ID), 0);
  assert.equal(
    h.out.at(-1),
    [
      `Compiled @acme/ng 3.1.0 into kit "ng": 1 done, 1 with behaviour open, 1 with look open, 1 not compiled; ${compiled.files.length} file(s) written.`,
      `Table was not compiled: ${TABLE_WHY}`,
      'Select was left out: its view does not parse: Expected ";" but found "{"',
    ].join('\n'),
  );
});

test('`kit compile --names` writes only the named components and what they use', async () => {
  const h = kitCli(packageProject(), fakeCompiler(handCompiled()));
  assert.equal(await h.run('compile', KIT_ID, '--names', 'Checkbox, Chip', '--json'), 0);
  const data = h.data() as KitCompileView;
  for (const path of ['components/Checkbox.tsx', 'components/Chip.tsx', 'components/Ripple.tsx']) {
    assert.ok(data.changed.includes(path), path);
  }
  assert.ok(!data.changed.some((path) => path.startsWith('components/Button.')));
  // The answer still counts the whole package.
  assert.deepEqual(data.counts, COUNTS);
});

test('`kit compile --names` with a name the kit lacks answers an error that names it', async () => {
  const cwd = packageProject();
  const h = kitCli(cwd, fakeCompiler(handCompiled()));
  assert.equal(await h.run('compile', KIT_ID, '--names', 'Chip, Chekbox', '--json'), 8);
  assert.deepEqual(h.failure(), {
    code: 'KIT_COMPONENT_NOT_FOUND',
    message: 'Kit "ng" has no component "Chekbox".',
  });
  assert.equal(existsSync(join(projectKitsDir(cwd), KIT_ID, 'components')), false);
});

test('`kit compile` of a kit that is not a package code kit is KIT_SOURCE_INVALID', async () => {
  const cwd = packageProject(
    packageKitJson({ source: { type: 'code', path: 'src/app', styles: [], urls: [] } }),
  );
  const compiler = fakeCompiler(handCompiled());
  const h = kitCli(cwd, compiler);
  for (const id of [KIT_ID, 'tiny']) {
    assert.equal(await h.run('compile', id, '--json'), 36, id);
    assert.deepEqual(h.failure(), {
      code: 'KIT_SOURCE_INVALID',
      message:
        'The kit source is not usable: kitvas compiles the kit of an installed package only.',
    });
  }
  assert.deepEqual(compiler.calls, []);
});

test('`kit compile` of a package no front end reads is KIT_SOURCE_INVALID', async () => {
  const h = kitCli(packageProject(), fakeCompiler(undefined));
  assert.equal(await h.run('compile', KIT_ID, '--json'), 36);
  assert.deepEqual(h.failure(), {
    code: 'KIT_SOURCE_INVALID',
    message:
      'The kit source is not usable: kitvas compiles Angular packages so far. A folder of your project still works: code:<folder>.',
  });
});

test('`kit compile` needs a kit id', async () => {
  const h = kitCli(packageProject(), fakeCompiler(handCompiled()));
  assert.equal(await h.run('compile', '--json'), 2);
  assert.equal(h.failure().code, 'USAGE');
  assert.match(h.failure().message, /kit compile needs a kit id/);
});

test('`kit new --from code:npm:` compiles the installed package into the kit at once', async () => {
  const cwd = tempProject({}, { [PACKAGE]: { version: VERSION }, ...REACT });
  const h = kitCli(cwd, fakeCompiler(handCompiled()));
  assert.equal(await h.run('new', KIT_ID, '--from', `code:npm:${PACKAGE}`, '--json'), 0);
  const data = h.data() as Extract<KitView, { view: 'new' }>;
  assert.equal(data.view, 'new');
  assert.equal(data.path, join(projectKitsDir(cwd), KIT_ID));
  assert.deepEqual(data.source, {
    type: 'code',
    package: PACKAGE,
    version: VERSION,
    styles: [],
    urls: [],
  });
  assert.deepEqual(data.compiled?.counts, COUNTS);

  assert.equal(await h.run('new', 'ng-two', '--from', `code:npm:${PACKAGE}`), 0);
  assert.match(h.out.at(-1) ?? '', /^Created kit "ng-two" from @acme\/ng 3\.1\.0 in /);
});
