// The variables of a project's own Sass files, with the real compiler and an invented project.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { createSassPipeline } from '../../../src/render/adapters/sass-pipeline.ts';
import { scssLookup } from '../../../src/render/adapters/scss-plugin.ts';
import { createTailwindCss } from '../../../src/render/adapters/tailwind-css.ts';
import { createSassVariables } from '../../../src/render/app/sass-variables.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

/** The variables of `sheets` in a project of `files`, each as its name and value. */
async function variablesOf(
  files: Record<string, string>,
  sheets: string[],
): Promise<[string, string][]> {
  const project = tempDir('kitvas-variables-');
  for (const [name, text] of Object.entries(files)) {
    const file = join(project, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  const pipeline = createSassPipeline({ roots: [PLUGIN_ROOT] });
  const variables = createSassVariables({
    read: (file) => (existsSync(file) ? readFileSync(file, 'utf8') : undefined),
    exists: existsSync,
    lookup: scssLookup,
    compile: pipeline.compileText,
    utility: createTailwindCss(),
  });
  try {
    const found = await variables({ project, sheets, resolve: undefined });
    return found.map(({ path, value }) => [path.join('.'), value]);
  } finally {
    await pipeline.dispose();
  }
}

const style = (...lines: string[]): string =>
  ['<template><p /></template>', '<style lang="scss">', ...lines, '</style>', ''].join('\n');

test('the files the sheets load give their variables, computed, maps opened', async () => {
  const found = await variablesOf(
    {
      'vite.config.js': [
        'export default {',
        "  resolve: { alias: { '@': '/src' } },",
        '  css: { preprocessorOptions: { scss: {',
        '    additionalData: `@use "@/styles/before" as *;`,',
        '  } } },',
        '};',
        '',
      ].join('\n'),
      'src/styles/_before.scss': '$gap: 8px;\n',
      'src/styles/_tokens.scss': [
        '@use "sass:color";',
        '.printed { --printed: 1px; }',
        ':root { --rooted: 2px; }',
        '$paper: #f4efe2;',
        '$radius: 2px;',
        '$steps: (small: 4px, large: 8px);',
        '$deep: color.adjust(#2f5d3a, $lightness: -10%);',
        '$_private: #000000;',
        '',
      ].join('\n'),
      'src/ui/Card.vue': style('@use "../styles/tokens" as t;', '.a { color: t.$paper; }'),
    },
    ['src/ui/Card.vue'],
  );
  const values = Object.fromEntries(found);
  assert.deepEqual(Object.keys(values).sort(), [
    'deep',
    'gap',
    'paper',
    'radius',
    'steps-large',
    'steps-small',
  ]);
  assert.deepEqual(
    [values.gap, values.paper, values.radius, values['steps-small'], values['steps-large']],
    ['8px', '#f4efe2', '2px', '4px', '8px'],
  );
  assert.match(values.deep ?? '', /^(?:#|rgb|hsl)/);
});

test('a private name, a sheet no other loads and a package’s file give nothing', async () => {
  const found = await variablesOf(
    {
      'src/ui/Own.scss': '$own: red;\n.a { color: $own; }\n',
      'src/ui/Card.vue': style('@use "some-lib/lib";', '@use "../styles/hidden";'),
      'src/styles/_hidden.scss': '$_hidden: 1px;\n',
      'node_modules/some-lib/_lib.scss': '$lib: blue;\n',
    },
    ['src/ui/Own.scss', 'src/ui/Card.vue'],
  );
  assert.deepEqual(found, []);
});

test('a file that does not compile stops nothing; of two with one name the first stays', async () => {
  const found = await variablesOf(
    {
      'src/ui/Broken.vue': style('@use "../styles/nowhere";'),
      'src/styles/_first.scss': '$ink: #111111;\n',
      'src/styles/_second.scss': '$ink: #222222;\n$line: 1px;\n',
      'src/styles/global.scss': '@use "first";\n@use "second";\n',
    },
    // A sheet that is not there is passed over too.
    ['src/ui/Broken.vue', 'gone.scss', 'src/styles/global.scss'],
  );
  assert.deepEqual(found, [
    ['ink', '#111111'],
    ['line', '1px'],
  ]);
});
