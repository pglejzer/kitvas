import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Described } from '../../../src/compile/index.ts';
import type { KitCompiler } from '../../../src/kit/ports/kit-compiler.ts';
import {
  fakeCompiler,
  KIT_ID,
  kitCli,
  packageKitJson,
  packageProject,
} from '../../kit/compile/fixtures.ts';

const PACKAGE_NAME = 'fixture-ui';

const described = (extra: Partial<Described> = {}): Described => ({
  source: { type: 'npm', package: PACKAGE_NAME, version: '2.0.0' },
  components: [
    {
      name: 'Badge',
      import: { from: PACKAGE_NAME, name: 'Badge' },
      description: 'Badge of the test package.',
      deprecated: false,
      host: { tags: [], role: null },
      controls: [],
      props: [],
      pairs: [],
      parts: [],
      styling: [],
      example: null,
      open: ['example'],
    },
  ],
  helpers: [
    {
      name: 'useTheme',
      import: { from: PACKAGE_NAME, name: 'useTheme' },
      description: 'The theme.',
    },
  ],
  styleProps: ['margin'],
  styles: [],
  skipped: [{ name: 'formatPrice', why: 'a function that is no hook' }],
  missing: [],
  ...extra,
});

const npmProject = () =>
  packageProject(
    packageKitJson({
      source: { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' },
      components: [],
    }),
  );

const compilerOf = (answer: Described | undefined): KitCompiler => ({
  ...fakeCompiler(),
  describe: () => Promise.resolve(answer),
});

test('`kit compile <id> --json` on an npm kit answers the described view', async () => {
  const h = kitCli(npmProject(), compilerOf(described()));
  assert.equal(await h.run('compile', KIT_ID, '--json'), 0);
  const data = h.data() as { view: string; id: string; components: number; removed: string[] };
  assert.equal(data.view, 'compile-described');
  assert.equal(data.id, KIT_ID);
  assert.equal(data.components, 1);
  assert.deepEqual(data.removed, []);
});

test('`kit compile` on an npm kit says what it read, what is open and what it left out', async () => {
  const h = kitCli(npmProject(), compilerOf(described({ missing: [`${PACKAGE_NAME}/extra`] })));
  assert.equal(await h.run('compile', KIT_ID), 0);
  const lines = (h.out.at(-1) ?? '').split('\n');
  assert.ok(
    lines.includes(
      'ng: 1 components read from the types of fixture-ui 2.0.0, 1 with open places, 1 hooks as helpers, 1 shared style props.',
    ),
    lines.join('\n'),
  );
  assert.ok(
    lines.includes('Not read, because these modules did not resolve: fixture-ui/extra.'),
    lines.join('\n'),
  );
  assert.ok(
    lines.includes('1 exports are not components and were left out (see --json).'),
    lines.join('\n'),
  );
});

test('`kit compile` of a source no front end reads is KIT_SOURCE_INVALID', async () => {
  const h = kitCli(npmProject(), compilerOf(undefined));
  assert.equal(await h.run('compile', KIT_ID, '--json'), 36);
  assert.equal(h.failure().code, 'KIT_SOURCE_INVALID');
});

test('`kit compile --names` on an npm kit is a usage error', async () => {
  const h = kitCli(npmProject(), compilerOf(described()));
  assert.equal(await h.run('compile', KIT_ID, '--names', 'Badge', '--json'), 2);
  assert.equal(h.failure().code, 'USAGE');
});
