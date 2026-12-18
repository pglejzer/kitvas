import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Described, DescribedComponent } from '../../../src/compile/index.ts';
import {
  compileDescribedKit,
  type RuntimeExports,
} from '../../../src/kit/app/compile-described.ts';
import { describedEntry } from '../../../src/kit/domain/described/entry.ts';
import type { KitCompiler } from '../../../src/kit/ports/kit-compiler.ts';
import type { ExportsInput } from '../../../src/render/ports/bundler.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import {
  asJson,
  compileDeps,
  fakeCompiler,
  KIT_ID,
  kitText,
  packageKitJson,
  packageProject,
  readKit,
} from './fixtures.ts';

const PACKAGE_NAME = 'fixture-ui';

const part = (name: string, extra: Partial<DescribedComponent> = {}): DescribedComponent => ({
  name,
  import: { from: PACKAGE_NAME, name },
  description: `${name} of the test package.`,
  deprecated: false,
  host: { tags: [], role: null },
  controls: [],
  props: [{ name: 'tone', type: 'enum', values: ['solid', 'plain'], default: 'solid' }],
  pairs: [],
  parts: [],
  styling: [],
  example: null,
  open: [],
  ...extra,
});

const BUTTON = part('Button', {
  host: { tags: ['button'], role: null },
  example: { title: 'Default', code: '<Button>Save</Button>', imports: ['Button'] },
});
const BADGE = part('Badge', { open: ['example'] });

const described = (extra: Partial<Described> = {}): Described => ({
  source: { type: 'npm', package: PACKAGE_NAME, version: '2.0.0' },
  components: [BUTTON, BADGE],
  helpers: [
    {
      name: 'useTheme',
      import: { from: PACKAGE_NAME, name: 'useTheme' },
      description: 'The theme.',
    },
  ],
  styleProps: ['margin'],
  styles: [`${PACKAGE_NAME}/styles.css`],
  skipped: [{ name: 'formatPrice', why: 'a function that is no hook' }],
  missing: [],
  ...extra,
});

/** A compiler whose `describe` answers `answers` in turn, the last again, and records its calls. */
function describing(...answers: (Described | undefined)[]) {
  const calls: { project: string; source: unknown; resolve: unknown }[] = [];
  const compiler: KitCompiler & { calls: typeof calls } = {
    ...fakeCompiler(),
    calls,
    describe(project, source, resolve) {
      calls.push({ project, source, resolve });
      return Promise.resolve(answers[Math.min(calls.length, answers.length) - 1]);
    },
  };
  return compiler;
}

/** A bundler whose run exports `names`, recording what it was asked. */
function exporting(names: string[]) {
  const asked: ExportsInput[] = [];
  return {
    asked,
    exportNames(input: ExportsInput) {
      asked.push(input);
      return Promise.resolve({ names, errors: [] });
    },
  };
}

/** The use case's deps; by default the run exports every component of `described()`. */
const deps = (
  project: string,
  compiler: KitCompiler,
  bundler: RuntimeExports = exporting(['Badge', 'Button', 'useTheme']),
) => ({ ...compileDeps(project, compiler), bundler });

const npmSource = { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' };

const LEARNER = part('Extra');

/** A project with an npm kit holding `components` and `imports`. */
const npmProject = (components: DescribedComponent[] = [], imports: string[] = []): string =>
  packageProject(
    packageKitJson({
      source: npmSource,
      components: components.map((one) => asJson(describedEntry(one))),
      runtime: {
        packages: [{ name: 'react', version: '19.3.1' }],
        entry: 'generated/kit.ts',
        styles: { files: [], generated: 'none', imports },
        providers: [],
        clientOnly: false,
      },
    }),
  );

test('an npm kit gets the described components, helpers, style props and version', async () => {
  const project = npmProject();
  const compiler = describing(described());
  const report = await compileDescribedKit(deps(project, compiler), KIT_ID, undefined);

  assert.deepEqual(
    compiler.calls.map((call) => [call.project, call.source]),
    [[project, { type: 'npm', package: PACKAGE_NAME }]],
  );
  assert.deepEqual(report, {
    source: { type: 'npm', package: PACKAGE_NAME, version: '2.0.0' },
    components: 2,
    open: [{ name: 'Badge', open: ['example'] }],
    helpers: 1,
    styleProps: 1,
    skipped: [{ name: 'formatPrice', why: 'a function that is no hook' }],
    removed: [],
    missing: [],
  });

  const raw = JSON.parse(kitText(project, 'kit.json')) as Record<string, unknown>;
  assert.deepEqual(
    raw.components,
    [BUTTON, BADGE].map((one) => asJson(describedEntry(one))),
  );
  assert.deepEqual(raw.helpers, [
    {
      name: 'useTheme',
      import: { from: PACKAGE_NAME, name: 'useTheme' },
      kind: 'hook',
      description: 'The theme.',
    },
  ]);
  assert.deepEqual(raw.styleProps, ['margin']);
  assert.deepEqual(raw.source, { ...npmSource, version: '2.0.0' });
  assert.equal(raw.id, KIT_ID);
  assert.ok(kitText(project, 'generated/kit.ts').includes('Button'));
});

test('a component the types export and the run does not is skipped before the kit is written', async () => {
  const project = npmProject();
  const bundler = exporting(['Badge', 'Button', 'useTheme']);
  const report = await compileDescribedKit(
    deps(
      project,
      describing(described({ components: [BUTTON, BADGE, part('GhostRoot')] })),
      bundler,
    ),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(
    bundler.asked.map((input) => [input.workingDir, input.modules]),
    [[project, [PACKAGE_NAME]]],
  );
  assert.equal(report?.components, 2);
  assert.deepEqual(report?.skipped, [
    { name: 'formatPrice', why: 'a function that is no hook' },
    { name: 'GhostRoot', why: 'not exported at run time' },
  ]);
  assert.deepEqual(
    readKit(project).components.map((one) => one.name),
    ['Button', 'Badge'],
  );
  assert.ok(!kitText(project, 'generated/kit.ts').includes('GhostRoot'));
});

test('a run that cannot be read skips nothing', async () => {
  const project = npmProject();
  const bundler: RuntimeExports = {
    exportNames: () => Promise.resolve({ names: [], errors: [{ text: 'no such module' }] }),
  };
  const report = await compileDescribedKit(
    deps(project, describing(described()), bundler),
    KIT_ID,
    undefined,
  );
  assert.equal(report?.components, 2);
  assert.deepEqual(report?.skipped, [{ name: 'formatPrice', why: 'a function that is no hook' }]);
});

test('compiling twice gives the same kit.json and the same generated entry', async () => {
  const project = npmProject();
  const compiler = describing(described());
  await compileDescribedKit(deps(project, compiler), KIT_ID, undefined);
  const first = [kitText(project, 'kit.json'), kitText(project, 'generated/kit.ts')];
  await compileDescribedKit(deps(project, compiler), KIT_ID, undefined);
  assert.deepEqual([kitText(project, 'kit.json'), kitText(project, 'generated/kit.ts')], first);
});

test('a component the source no longer holds is removed and listed in its old order', async () => {
  const project = npmProject([LEARNER, BUTTON, part('Gone')]);
  const report = await compileDescribedKit(
    deps(project, describing(described())),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(report?.removed, ['Extra', 'Gone']);
  assert.deepEqual(
    readKit(project).components.map((one) => one.name),
    ['Button', 'Badge'],
  );
});

test("the package's style sheet is imported only when the kit's list is empty", async () => {
  const empty = npmProject();
  await compileDescribedKit(deps(empty, describing(described())), KIT_ID, undefined);
  const filled = npmProject([], ['src/own.css']);
  await compileDescribedKit(deps(filled, describing(described())), KIT_ID, undefined);
  const importsOf = (project: string): unknown =>
    (JSON.parse(kitText(project, 'kit.json')) as { runtime: { styles: { imports: unknown } } })
      .runtime.styles.imports;
  assert.deepEqual(importsOf(empty), [`${PACKAGE_NAME}/styles.css`]);
  assert.deepEqual(importsOf(filled), ['src/own.css']);
});

test('a repo kit is described from its folder', async () => {
  const project = packageProject(
    packageKitJson({ source: { type: 'repo', path: 'src/ds' }, components: [] }),
  );
  const compiler = describing(described({ source: { type: 'repo', path: 'src/ds' } }));
  const bundler = exporting([]);
  const report = await compileDescribedKit(deps(project, compiler, bundler), KIT_ID, undefined);
  assert.deepEqual(
    compiler.calls.map((call) => call.source),
    [{ type: 'repo', path: 'src/ds' }],
  );
  // The run's exports are asked of a package only.
  assert.deepEqual(bundler.asked, []);
  assert.deepEqual(report?.source, { type: 'repo', path: 'src/ds' });
  assert.deepEqual(
    readKit(project).components.map((one) => one.name),
    ['Button', 'Badge'],
  );
});

test('a code kit is no described kit: undefined, and the source is not read', async () => {
  const project = packageProject();
  const compiler = describing(described());
  assert.equal(await compileDescribedKit(deps(project, compiler), KIT_ID, undefined), undefined);
  assert.deepEqual(compiler.calls, []);
});

const refusing =
  (code: string) =>
  (error: unknown): boolean => {
    assert.ok(error instanceof KitvasError, String(error));
    assert.equal(error.code, code);
    return true;
  };

test('names do not apply to a described kit: USAGE', async () => {
  const project = npmProject();
  await assert.rejects(
    compileDescribedKit(deps(project, describing(described())), KIT_ID, ['Button']),
    refusing('USAGE'),
  );
});

test('a source no front end reads is KIT_SOURCE_INVALID and kit.json stays', async () => {
  const project = npmProject([LEARNER]);
  const before = kitText(project, 'kit.json');
  await assert.rejects(
    compileDescribedKit(deps(project, describing(undefined)), KIT_ID, undefined),
    refusing('KIT_SOURCE_INVALID'),
  );
  assert.equal(kitText(project, 'kit.json'), before);
});

test('no components and missing modules is refused, naming them, and kit.json stays', async () => {
  const project = npmProject([LEARNER]);
  const before = kitText(project, 'kit.json');
  await assert.rejects(
    compileDescribedKit(
      deps(project, describing(described({ components: [], missing: [PACKAGE_NAME] }))),
      KIT_ID,
      undefined,
    ),
    (error: unknown) => {
      assert.ok(error instanceof KitvasError, String(error));
      assert.equal(error.code, 'KIT_SOURCE_INVALID');
      assert.match(String(error.params.detail), /fixture-ui/);
      return true;
    },
  );
  assert.equal(kitText(project, 'kit.json'), before);
});

test('no components and nothing missing is refused: no module exports a component; kit.json stays', async () => {
  const project = npmProject([LEARNER]);
  const before = kitText(project, 'kit.json');
  await assert.rejects(
    compileDescribedKit(
      deps(project, describing(described({ components: [], missing: [] }))),
      KIT_ID,
      undefined,
    ),
    (error: unknown) => {
      assert.ok(error instanceof KitvasError, String(error));
      assert.equal(error.code, 'KIT_SOURCE_INVALID');
      assert.match(String(error.params.detail), /exports a component/);
      return true;
    },
  );
  assert.equal(kitText(project, 'kit.json'), before);
});

test('missing modules beside components are reported and the compile goes on', async () => {
  const project = npmProject();
  const report = await compileDescribedKit(
    deps(project, describing(described({ missing: [`${PACKAGE_NAME}/extra`] }))),
    KIT_ID,
    undefined,
  );
  assert.deepEqual(report?.missing, [`${PACKAGE_NAME}/extra`]);
  assert.equal(readKit(project).components.length, 2);
});
