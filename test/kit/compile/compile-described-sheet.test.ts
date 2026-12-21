// `compileDescribedKit` and the theme sheet: the installed packages beside the source go to the
// compiler (`neighbours`, names) for an npm kit only; a sheet the description took from one of them
// is the kit's style import, and its package joins `runtime.packages` with its installed version;
// the report counts the names left unset. The packages are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Described } from '../../../src/compile/index.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { compileDescribedKit } from '../../../src/kit/app/compile-described.ts';
import type { KitCompiler } from '../../../src/kit/ports/kit-compiler.ts';
import { writeText } from '../helpers/project-kit.ts';
import {
  compileDeps,
  fakeCompiler,
  KIT_ID,
  kitText,
  packageKitJson,
  packageProject,
} from './fixtures.ts';

const PACKAGE_NAME = 'fixture-ui';

const described = (extra: Partial<Described> = {}): Described => ({
  source: { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' },
  components: [
    {
      name: 'Button',
      import: { from: PACKAGE_NAME, name: 'Button' },
      description: 'Button of the test package.',
      deprecated: false,
      host: { tags: ['button'], role: null },
      controls: [],
      props: [],
      pairs: [],
      parts: [],
      styling: [],
      example: { title: 'Default', code: '<Button>Save</Button>', imports: ['Button'] },
      opening: null,
      alone: null,
      bare: null,
      full: null,
      fullOpening: null,
      last: [],
      open: [],
    },
  ],
  helpers: [],
  styleProps: [],
  styles: [],
  unset: 0,
  skipped: [],
  missing: [],
  providers: [],
  ...extra,
});

/** A compiler whose `describe` answers `answer` and records what it was asked. */
function describing(answer: Described) {
  const calls: { source: unknown; neighbours: unknown }[] = [];
  const compiler: KitCompiler & { calls: typeof calls } = {
    ...fakeCompiler(),
    calls,
    describe(_project, source, _resolve, neighbours) {
      calls.push({ source, neighbours });
      return Promise.resolve(answer);
    },
  };
  return compiler;
}

/**
 * A project with an npm kit holding `imports` and `packages`, the source package installed with a
 * dependency on `theme-pack`, and `theme-pack` installed at 3.4.0 declaring a sheet.
 */
function project(
  imports: string[] = [],
  packages: { name: string; version: string }[] = [],
): string {
  const dir = packageProject(
    packageKitJson({
      source: { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' },
      components: [],
      runtime: {
        packages: [
          { name: PACKAGE_NAME, version: '1.0.0' },
          { name: 'react', version: '19.3.1' },
          ...packages,
        ],
        entry: 'generated/kit.ts',
        styles: { files: [], generated: 'none', imports },
        providers: [],
        clientOnly: false,
      },
    }),
  );
  writeText(
    join(dir, 'node_modules', PACKAGE_NAME, 'package.json'),
    JSON.stringify({ version: '1.0.0', dependencies: { 'theme-pack': '^3.0.0' } }),
  );
  writeText(
    join(dir, 'node_modules', 'theme-pack', 'package.json'),
    JSON.stringify({ version: '3.4.0', style: 'index.css' }),
  );
  return dir;
}

const run = (dir: string, compiler: KitCompiler) =>
  compileDescribedKit(
    {
      ...compileDeps(dir, compiler),
      projectFiles: createProjectFiles,
      bundler: { exportNames: () => Promise.resolve({ names: ['Button'], errors: [] }) },
      root: () => Promise.resolve(undefined),
    },
    KIT_ID,
    undefined,
  );

type RawKit = {
  runtime: { packages: { name: string; version: string }[]; styles: { imports: string[] } };
};
const kitOf = (dir: string): RawKit => JSON.parse(kitText(dir, 'kit.json')) as RawKit;

test('the compiler is asked with the packages the source depends on, and a theme sheet it took becomes the import', async () => {
  const dir = project();
  const compiler = describing(described({ styles: ['theme-pack/index.css'] }));
  const result = await run(dir, compiler);
  assert.ok(
    ((compiler.calls[0]?.neighbours ?? []) as string[]).includes('theme-pack'),
    JSON.stringify(compiler.calls),
  );
  const kit = kitOf(dir);
  assert.deepEqual(kit.runtime.styles.imports, ['theme-pack/index.css']);
  // Its package joins the kit's packages with the installed version, once.
  assert.deepEqual(
    kit.runtime.packages.filter((one) => one.name === 'theme-pack'),
    [{ name: 'theme-pack', version: '3.4.0' }],
  );
  assert.equal(result?.report.unstyled, false);
  assert.equal(result?.report.unset, 0);
});

test('a kit that already has style imports keeps them and takes no package for a sheet', async () => {
  const dir = project(['src/own.css']);
  const result = await run(dir, describing(described({ styles: ['theme-pack/index.css'] })));
  const kit = kitOf(dir);
  assert.deepEqual(kit.runtime.styles.imports, ['src/own.css']);
  assert.ok(!kit.runtime.packages.some((one) => one.name === 'theme-pack'));
  assert.equal(result?.report.unstyled, false);
});

test('a theme package the kit already lists is not listed twice', async () => {
  const dir = project([], [{ name: 'theme-pack', version: '3.4.0' }]);
  await run(dir, describing(described({ styles: ['theme-pack/index.css'] })));
  assert.equal(kitOf(dir).runtime.packages.filter((one) => one.name === 'theme-pack').length, 1);
});

test('a repo kit asks the compiler for no neighbour packages and takes no theme sheet', async () => {
  const dir = packageProject(
    packageKitJson({ source: { type: 'repo', path: 'src/ds' }, components: [] }),
  );
  const compiler = describing(described({ source: { type: 'repo', path: 'src/ds' } }));
  const result = await run(dir, compiler);
  assert.deepEqual(compiler.calls[0]?.neighbours, []);
  assert.equal(result?.report.unstyled, true);
});

test('the report counts the names left unset and stays unstyled when no sheet was found', async () => {
  const dir = project();
  const result = await run(dir, describing(described({ styles: [], unset: 2 })));
  assert.equal(result?.report.unset, 2);
  assert.equal(result?.report.unstyled, true);
  assert.deepEqual(kitOf(dir).runtime.styles.imports, []);
});
