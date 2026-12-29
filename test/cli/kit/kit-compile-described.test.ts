import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Described } from '../../../src/compile/index.ts';
import type { TrialReport } from '../../../src/kit/app/trial-report.ts';
import type { KitCompiler } from '../../../src/kit/ports/kit-compiler.ts';
import {
  fakeCompiler,
  KIT_ID,
  kitCli,
  packageKitJson,
  packageProject,
} from '../../kit/compile/fixtures.ts';
import { drawing, piece } from '../../kit/compile/trial/trial-fixtures.ts';
import { writeText } from '../../kit/helpers/project-kit.ts';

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
      opening: null,
      alone: null,
      bare: null,
      full: null,
      fullOpening: null,
      last: [],
      open: ['example'],
    },
  ],
  helpers: [
    {
      name: 'useTheme',
      import: { from: PACKAGE_NAME, name: 'useTheme' },
      kind: 'hook',
      description: 'The theme.',
    },
  ],
  styleProps: ['margin'],
  styles: [],
  unset: 0,
  skipped: [{ name: 'formatPrice', why: 'a function that is no hook' }],
  missing: [],
  providers: [],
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
  const data = h.data() as {
    view: string;
    id: string;
    components: number;
    removed: string[];
    trial: { browser: boolean };
  };
  assert.equal(data.view, 'compile-described');
  assert.equal(data.id, KIT_ID);
  assert.equal(data.components, 1);
  assert.deepEqual(data.removed, []);
  // The CLI's fake has no browser: the trial is in the answer, skipped.
  assert.equal(data.trial.browser, false);
});

test('`kit compile` with no browser says the trial was skipped and exits 0', async () => {
  const h = kitCli(npmProject(), compilerOf(described()));
  assert.equal(await h.run('compile', KIT_ID), 0);
  const lines = (h.out.at(-1) ?? '').split('\n');
  assert.ok(
    lines.includes(
      'The examples were not tried in a browser: none was found. Run "kitvas browser install", then compile again.',
    ),
    lines.join('\n'),
  );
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

test('`kit compile` names the Tailwind entry it found, and says when it found none', async () => {
  const repoProject = (sheets: string[]): string => {
    const project = packageProject(
      packageKitJson({ source: { type: 'repo', path: 'src/ds' }, components: [] }),
    );
    for (const path of sheets) writeText(join(project, 'src', path), '@import "tailwindcss";\n');
    return project;
  };
  const repo = described({ source: { type: 'repo', path: 'src/ds' } });

  const one = kitCli(repoProject(['index.css']), compilerOf(repo));
  assert.equal(await one.run('compile', KIT_ID), 0);
  const lines = (one.out.at(-1) ?? '').split('\n');
  assert.ok(lines.includes('Tailwind entry: src/index.css.'), lines.join('\n'));

  const two = kitCli(repoProject(['index.css', 'admin.css']), compilerOf(repo));
  assert.equal(await two.run('compile', KIT_ID), 0);
  const open = (two.out.at(-1) ?? '').split('\n');
  assert.ok(
    open.includes('No value found for styles.tailwind.entry: set them in kit.json by hand.'),
    open.join('\n'),
  );
});

test('`kit compile` says a kit has no style import and names where to add one', async () => {
  const bare = kitCli(npmProject(), compilerOf(described()));
  assert.equal(await bare.run('compile', KIT_ID), 0);
  const lines = (bare.out.at(-1) ?? '').split('\n');
  const line = lines.find((one) => one.includes('runtime.styles.imports'));
  assert.ok(line !== undefined, lines.join('\n'));
  // A package that does not use Tailwind has no entry to add.
  assert.ok(!line.includes('styles.tailwind.entry'), line);

  const styled = kitCli(
    npmProject(),
    compilerOf(described({ styles: [`${PACKAGE_NAME}/styles.css`] })),
  );
  assert.equal(await styled.run('compile', KIT_ID), 0);
  const styledLines = (styled.out.at(-1) ?? '').split('\n');
  assert.ok(
    !styledLines.some((one) => one.includes('runtime.styles.imports')),
    styledLines.join('\n'),
  );
});

test('`kit compile` of an unstyled kit says a second thing only when sheets read names none sets', async () => {
  const unset = kitCli(npmProject(), compilerOf(described({ unset: 3 })));
  assert.equal(await unset.run('compile', KIT_ID), 0);
  const lines = (unset.out.at(-1) ?? '').split('\n');
  // The plain sentence stays, and a second one counts the names and says where the sheet goes.
  assert.ok(
    lines.some((one) =>
      one.startsWith("The kit has no style import and no base: add the package's"),
    ),
    lines.join('\n'),
  );
  const second = lines.find((one) => one.includes('3 custom properties that none sets'));
  assert.ok(second?.includes('runtime.styles.imports'), lines.join('\n'));

  // Twin: nothing unset, the plain sentence alone.
  const none = kitCli(npmProject(), compilerOf(described({ unset: 0 })));
  assert.equal(await none.run('compile', KIT_ID), 0);
  const plain = (none.out.at(-1) ?? '').split('\n');
  assert.ok(
    plain.some((one) => one.includes('runtime.styles.imports')),
    plain.join('\n'),
  );
  assert.ok(!plain.some((one) => one.includes('custom properties')), plain.join('\n'));

  // A kit that took a sheet is not unstyled: no second sentence even if names were counted.
  const styled = kitCli(
    npmProject(),
    compilerOf(described({ unset: 3, styles: [`${PACKAGE_NAME}/styles.css`] })),
  );
  assert.equal(await styled.run('compile', KIT_ID), 0);
  const styledLines = (styled.out.at(-1) ?? '').split('\n');
  assert.ok(!styledLines.some((one) => one.includes('custom properties')), styledLines.join('\n'));
});

test('`kit compile` counts the tokens it read from the pages, and then says nothing of a missing base', async () => {
  const { draw } = drawing(() => ({ root: [{ name: '--acme-ink', value: '#111111' }] }));
  const compiler = compilerOf(described({ components: [piece('Badge', 'New')], unset: 3 }));
  const h = kitCli(npmProject(), compiler, undefined, draw);
  assert.equal(await h.run('compile', KIT_ID), 0);
  const lines = (h.out.at(-1) ?? '').split('\n');
  assert.ok(lines.includes("1 design token(s) read from the package's theme."), lines.join('\n'));
  assert.ok(!lines.some((one) => one.includes('runtime.styles.imports')), lines.join('\n'));
});

test('`kit compile` names the other colour schemes its pages hold', async () => {
  const { draw } = drawing(() => ({ schemes: ['.dark'] }));
  const compiler = compilerOf(described({ components: [piece('Badge', 'New')] }));
  const h = kitCli(npmProject(), compiler, undefined, draw);
  assert.equal(await h.run('compile', KIT_ID), 0);
  const lines = (h.out.at(-1) ?? '').split('\n');
  assert.ok(
    lines.includes(
      'The styles of the pages also hold another colour scheme that the kit does not have: .dark.',
    ),
    lines.join('\n'),
  );
});

test('`kit compile` of a source with Tailwind and no entry names the entry too', async () => {
  const project = packageProject(
    packageKitJson({ source: { type: 'repo', path: 'src/ds' }, components: [] }),
  );
  for (const path of ['index.css', 'admin.css']) {
    writeText(join(project, 'src', path), '@import "tailwindcss";\n');
  }
  const h = kitCli(project, compilerOf(described({ source: { type: 'repo', path: 'src/ds' } })));
  assert.equal(await h.run('compile', KIT_ID), 0);
  const lines = (h.out.at(-1) ?? '').split('\n');
  const line = lines.find((one) => one.includes('runtime.styles.imports'));
  assert.ok(line?.includes('styles.tailwind.entry'), lines.join('\n'));
});

test('`kit compile` leaves `category` out of the open places of a component its drawing named one for', async () => {
  const badge = { ...piece('Badge', 'New'), open: ['category', 'description'] };
  const tag = { ...piece('Tag', 'Old'), open: ['category'] };
  const project = packageProject(
    packageKitJson({
      source: { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' },
      components: [],
    }),
  );
  // Badge's first element carries a role; Tag's names nothing.
  const { draw } = drawing(({ code }) =>
    code.includes('<Badge') ? { roles: { Badge: 'dialog' } } : {},
  );
  const h = kitCli(project, compilerOf(described({ components: [badge, tag] })), undefined, draw);
  assert.equal(await h.run('compile', KIT_ID, '--json'), 0);
  const data = h.data() as { open: { name: string; open: string[] }[]; trial: TrialReport };
  assert.deepEqual(data.open, [
    { name: 'Badge', open: ['description'] },
    { name: 'Tag', open: ['category'] },
  ]);
  assert.deepEqual(data.trial.categorised, ['Badge']);
});

test('`kit compile` of a source no front end reads is KIT_SOURCE_INVALID', async () => {
  const h = kitCli(npmProject(), compilerOf(undefined));
  assert.equal(await h.run('compile', KIT_ID, '--json'), 36);
  assert.equal(h.failure().code, 'KIT_SOURCE_INVALID');
});

test('`kit compile --names` on an npm kit tries and reports the named components alone', async () => {
  const badge = { ...piece('Badge', 'New'), open: ['description'] };
  const tag = { ...piece('Tag', 'Old'), open: ['description'] };
  const { calls, draw } = drawing();
  const h = kitCli(
    npmProject(),
    compilerOf(described({ components: [badge, tag] })),
    undefined,
    draw,
  );
  assert.equal(await h.run('compile', KIT_ID, '--json'), 0);
  calls.length = 0;
  assert.equal(await h.run('compile', KIT_ID, '--names', 'Badge', '--json'), 0);
  const data = h.data() as { open: { name: string }[]; trial: TrialReport };
  assert.deepEqual(
    data.open.map((one) => one.name),
    ['Badge'],
  );
  assert.equal(data.trial.drawn, 1);
  assert.deepEqual(
    calls.map((call) => call.keys),
    [['Badge.1']],
  );
});
