// `kitvas kit new --from code:npm:` and `kitvas kit compile` of a Vue package: one report for both,
// printed and as `--json`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  KIT_ID,
  kitCli,
  PACKAGE,
  packageProject,
  REACT,
  VERSION,
} from '../../kit/compile/fixtures.ts';
import { drawing } from '../../kit/compile/trial/trial-fixtures.ts';
import {
  factsOf,
  factsReader,
  filePiece,
  vueCompiler,
  vueReference,
} from '../../kit/compile/vue/vue-fixtures.ts';
import { tempProject } from '../../kit/helpers/project-kit.ts';

const NAMES = ['Button', 'Chip'];
const WHY = 'Chip needs a parent.';

const cli = (project: string) =>
  kitCli(
    project,
    vueCompiler(NAMES.map((name) => filePiece(name))),
    vueReference({ 'Chip.1': WHY }),
    drawing().draw,
    factsReader(factsOf(NAMES)),
  );

const REPORT = [
  `${KIT_ID}: 2 components read from the types of ${PACKAGE} ${VERSION}, 0 with open places, 0 hooks as helpers, 0 shared style props.`,
  '1 exports are not components and were left out (see --json).',
  '2 component(s) have an example that draws, tried in 0 round(s) after the first.',
  "The package itself drew 1 example(s) in the check's browser.",
  `Chip.1 was refused by the package: ${WHY}`,
];

const REFERENCE = { state: 'ran', drawn: 1, refused: [{ key: 'Chip.1', why: WHY }] };

test('`kit compile` of a Vue package prints what was read, tried, drawn and refused', async () => {
  const h = cli(packageProject());
  assert.equal(await h.run('compile', KIT_ID), 0);
  assert.deepEqual(h.out.at(-1)?.split('\n'), REPORT);

  assert.equal(await h.run('compile', KIT_ID, '--json'), 0);
  const data = h.data() as Record<string, unknown>;
  assert.equal(data.view, 'compile-described');
  assert.deepEqual(data.reference, REFERENCE);
});

test('`kit new` of a folder with .vue files compiles its kit at once', async () => {
  const compiler = {
    ...vueCompiler([filePiece('Tile')]),
    vueFolder: () =>
      Promise.resolve({
        components: [
          {
            path: 'src/ui/Tile.vue',
            name: 'Tile',
            asks: [],
            words: { description: '', props: {} },
          },
        ],
        types: [],
        skipped: [],
      }),
  };
  const read = factsOf(['Tile']);
  const components = read.components.map((one) => ({ ...one, exported: 'default' }));
  const facts = { ...read, components };
  const project = tempProject({ 'src/ui/Tile.vue': '<template><b /></template>\n' }, REACT);
  const h = kitCli(project, compiler, vueReference(), drawing().draw, factsReader(facts));

  assert.equal(await h.run('new', KIT_ID, '--from', 'code:src/ui', '--json'), 0);
  const data = h.data() as { source: unknown; described: Record<string, unknown> };
  assert.deepEqual(data.source, {
    type: 'code',
    path: 'src/ui',
    runs: 'vue',
    styles: [],
    urls: [],
  });
  assert.equal(data.described.components, 1);
  assert.equal(await h.run('compile', KIT_ID), 0);
  assert.match(h.out.at(-1) ?? '', /1 components read from the types of src\/ui/);
});

test('`kit new` of a Vue package prints the kit and the report of its compile', async () => {
  const packages = { [PACKAGE]: { version: VERSION }, ...REACT };
  const from = ['--from', `code:npm:${PACKAGE}`];
  const h = cli(tempProject({}, packages));
  assert.equal(await h.run('new', KIT_ID, ...from), 0);
  assert.deepEqual(h.out.at(-1)?.split('\n').slice(-REPORT.length), REPORT);

  const json = cli(tempProject({}, packages));
  assert.equal(await json.run('new', KIT_ID, ...from, '--json'), 0);
  const data = json.data() as { view: string; described: Record<string, unknown> };
  assert.equal(data.view, 'new');
  assert.deepEqual(data.described.reference, REFERENCE);
});
