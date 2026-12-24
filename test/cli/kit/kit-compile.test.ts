import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { FIX_BASE_FILE } from '../../../src/checks/index.ts';
import type { KitCompileView } from '../../../src/cli/commands/kit/kit-compile.ts';
import type { KitView } from '../../../src/cli/index.ts';
import { catalogDir, projectKitsDir } from '../../../src/shared/index.ts';
import {
  drawAll,
  fakeCompiler,
  fakeReference,
  handCompiled,
  KIT_ID,
  kitCli,
  laterRelease,
  PACKAGE,
  packageKitJson,
  packageProject,
  REACT,
  TABLE_WHY,
  VERSION,
  withCompiledViews,
  withFacts,
} from '../../kit/compile/fixtures.ts';
import { tempProject } from '../../kit/helpers/project-kit.ts';

const COUNTS = { done: 1, behaviour: 1, look: 1, notCompiled: 1 };
const SELECT_FAILED = {
  name: 'Select',
  why: 'its view does not parse: Expected ";" but found "{"',
};
const NO_BROWSER = "The package was not run in the check's browser: no browser.";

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
    'inPlace',
    'leftOut',
    'measured',
    'notCompiled',
    'package',
    'reference',
    'removed',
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
      NO_BROWSER,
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
      'The kit source is not usable: kitvas compiles Angular and Vue packages so far. A folder of your project still works: code:<folder>.',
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

test('`kit new --from code:npm:` says which theme sheet the base took, or that the package has none', async () => {
  const theme = `node_modules/${PACKAGE}/themes/a.css`;
  const packages = { [PACKAGE]: { version: VERSION }, ...REACT };
  const themed = kitCli(
    tempProject({ [theme]: 'html { --acme-primary: #0b57d0; }' }, packages),
    fakeCompiler(handCompiled()),
  );
  assert.equal(await themed.run('new', KIT_ID, '--from', `code:npm:${PACKAGE}`, '--json'), 0);
  const data = themed.data() as Extract<KitView, { view: 'new' }>;
  assert.deepEqual(data.base, { theme, tokens: 1 });
  assert.equal(await themed.run('new', 'ng-two', '--from', `code:npm:${PACKAGE}`), 0);
  assert.ok(
    (themed.out.at(-1) ?? '')
      .split('\n')
      .includes(`Base from the package's theme sheet ${theme}: 1 token(s) and a page sheet.`),
  );

  const bare = kitCli(tempProject({}, packages), fakeCompiler(handCompiled()));
  assert.equal(await bare.run('new', KIT_ID, '--from', `code:npm:${PACKAGE}`, '--json'), 0);
  assert.deepEqual((bare.data() as Extract<KitView, { view: 'new' }>).base, {
    theme: null,
    tokens: 0,
  });
  assert.equal(await bare.run('new', 'ng-two', '--from', `code:npm:${PACKAGE}`), 0);
  assert.ok(
    (bare.out.at(-1) ?? '')
      .split('\n')
      .includes(
        'The package ships no theme sheet: the tokens, the theme and the page sheet are still to be written.',
      ),
  );
});

/** The lines of the last answer after its first, the counts. */
const afterCounts = (out: string[]): string[] => (out.at(-1) ?? '').split('\n').slice(1);

test('the answer says how many examples the package drew, and each it refused', async () => {
  const compiled = handCompiled();
  const reference = fakeReference(
    drawAll(compiled, { 'Button.2': 'Button needs a parent.', 'Chip.1': 'Chip needs a value.' }),
  );
  const h = kitCli(packageProject(), fakeCompiler(compiled), reference);
  assert.equal(await h.run('compile', KIT_ID), 0);
  assert.deepEqual(afterCounts(h.out), [
    "The package itself drew 2 example(s) in the check's browser.",
    'Button.2 was refused by the package: Button needs a parent.',
    'Chip.1 was refused by the package: Chip needs a value.',
    `Table was not compiled: ${TABLE_WHY}`,
  ]);
});

test('the answer says why the run did not happen', async () => {
  const without = kitCli(packageProject(), fakeCompiler(handCompiled()));
  assert.equal(await without.run('compile', KIT_ID), 0);
  assert.deepEqual(afterCounts(without.out), [NO_BROWSER, `Table was not compiled: ${TABLE_WHY}`]);

  const why = 'the package did not settle in 60 s';
  const reference = fakeReference({ state: 'not-run', why });
  const h = kitCli(packageProject(), fakeCompiler(handCompiled()), reference);
  assert.equal(await h.run('compile', KIT_ID), 0);
  assert.deepEqual(afterCounts(h.out), [
    `The package was not run in the check's browser: ${why}.`,
    `Table was not compiled: ${TABLE_WHY}`,
  ]);
});

test('--json holds the reference report', async () => {
  const compiled = handCompiled();
  const reference = fakeReference(drawAll(compiled, { 'Chip.1': 'Chip needs a value.' }));
  const h = kitCli(packageProject(), fakeCompiler(compiled), reference);
  assert.equal(await h.run('compile', KIT_ID, '--json'), 0);
  const data = h.data() as KitCompileView;
  assert.deepEqual(data.reference, {
    state: 'ran',
    drawn: 3,
    refused: [{ key: 'Chip.1', why: 'Chip needs a value.' }],
  });
});

test('the answer says how many components take what the package drew at rest', async () => {
  const compiled = withCompiledViews(handCompiled());
  const facts = { read: compiled, measured: withFacts(compiled, ['Button', 'Chip']) };
  const h = kitCli(packageProject(), fakeCompiler(facts), fakeReference(drawAll(compiled)));
  assert.equal(await h.run('compile', KIT_ID), 0);
  assert.deepEqual(afterCounts(h.out), [
    "The package itself drew 4 example(s) in the check's browser.",
    '2 component(s) take what the package drew at rest into their copy.',
    `Table was not compiled: ${TABLE_WHY}`,
  ]);

  const json = kitCli(packageProject(), fakeCompiler(facts), fakeReference(drawAll(compiled)));
  assert.equal(await json.run('compile', KIT_ID, '--json'), 0);
  assert.equal((json.data() as KitCompileView).measured, 2);
});

test('the answer names each file a whole compile removed, and says nothing when it removed none', async () => {
  const compiler = fakeCompiler(
    withCompiledViews(handCompiled()),
    // The button loses its second example, and with it that example's original.
    laterRelease((one) =>
      one.name === 'Button' ? { ...one, examples: one.examples.slice(0, 1) } : one,
    ),
  );
  const h = kitCli(packageProject(), compiler);
  assert.equal(await h.run('compile', KIT_ID), 0);
  assert.equal(h.out.at(-1)?.includes('Removed'), false);

  assert.equal(await h.run('compile', KIT_ID), 0);
  const lines = (h.out.at(-1) ?? '').split('\n');
  assert.equal(lines[1], 'Removed 1 file(s) this compile no longer gives: originals/Button.2.html');
});

test('a compile drops the fix base, so the next verify takes no change of the compiler for a fix', async () => {
  const cwd = packageProject();
  const base = join(catalogDir(cwd, KIT_ID), FIX_BASE_FILE);
  mkdirSync(catalogDir(cwd, KIT_ID), { recursive: true });
  writeFileSync(base, '{"files":{"components/Button.tsx":"before"}}');
  const h = kitCli(cwd, fakeCompiler(handCompiled()));
  assert.equal(await h.run('compile', KIT_ID), 0);
  assert.equal(existsSync(base), false);
});
