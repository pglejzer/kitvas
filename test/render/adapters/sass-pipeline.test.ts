// The text a project's build puts before each of its Sass sheets.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, test } from 'node:test';
import {
  createSassPipeline,
  type ScssFailure,
  type ScssLookup,
} from '../../../src/render/adapters/sass-pipeline.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempProject } from '../helpers/temp-project.ts';

const sass = createSassPipeline({ roots: [PLUGIN_ROOT] });
after(() => sass.dispose());

const project = tempProject([], {
  'src/styles/_vars.scss': '$gap: 8px;\n',
  'src/card.scss': '@use "./near";\n.card { gap: $gap; }\n',
  'src/_near.scss': '.near { color: red; }\n',
  'src/broken.scss': '.a {\n  color: $nope;\n}\n',
  'src/outer.scss': '@use "./inner";\n',
  'src/_inner.scss': '.inner { gap: $gap; }\n',
  'node_modules/some-lib/card.scss': '.card { gap: $gap; }\n',
  '.kitvas/kits/own/card.scss': '.card { gap: $gap; }\n',
});
const file = (path: string): string => join(project, ...path.split('/'));
const lookup: ScssLookup = {
  paths: { '@/*': [`${project.split('\\').join('/')}/src/*`] },
  loadPaths: [],
  before: '@use "@/styles/vars" as *;\n$ink: blue;',
};

const failure = async (work: Promise<unknown>): Promise<ScssFailure> => {
  try {
    await work;
  } catch (cause) {
    return cause as ScssFailure;
  }
  throw new Error('The sheet compiled.');
};

test('a sheet of the project reads what only the text before it gives, beside its own loads', async () => {
  const { css, loaded } = await sass.compileFile(file('src/card.scss'), lookup);
  assert.match(css, /\.near/);
  assert.match(css, /gap: 8px/);
  assert.ok(loaded.some((path) => path.endsWith('_vars.scss')));
  await assert.rejects(sass.compileFile(file('src/card.scss'), { ...lookup, before: '' }));
});

test('a sheet of a package, one kitvas keeps and one another sheet loads get no text', async () => {
  for (const path of [
    'node_modules/some-lib/card.scss',
    '.kitvas/kits/own/card.scss',
    'src/outer.scss',
  ]) {
    const { message } = await failure(sass.compileFile(file(path), lookup));
    assert.match(message, /Undefined variable/, path);
  }
});

test('an error keeps its line in the file', async () => {
  const { line, column } = await failure(sass.compileFile(file('src/broken.scss'), lookup));
  assert.deepEqual({ line, column }, { line: 2, column: 10 });
});

test('a text gets it in both forms of Sass, never as plain CSS', async () => {
  const at = file('src/Tile.vue');
  const scss = await sass.compileText('.a { color: $ink; }', at, 'scss', lookup);
  assert.match(scss.css, /color: blue/);
  const before = '@use "@/styles/vars" as *';
  const indented = await sass.compileText('.a\n  gap: $gap\n', at, 'indented', {
    ...lookup,
    before,
  });
  assert.match(indented.css, /gap: 8px/);
  const plain = await sass.compileText('.a { color: red; }', at, 'css', lookup);
  assert.equal(plain.css, '.a {\n  color: red;\n}');
});
