import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { PLUGIN_ROOT } from '../../src/shared/env/paths.ts';
import { listFiles } from '../helpers/architecture.ts';

// The compiler is one for each source framework, never one for each library (ADR 0139): its code and
// the run that draws a package's originals name no component library, in code or in comments. This
// list is the one place that names them: the packages the compiler is measured on, or will be.
const LIBRARIES = [
  '@angular/material',
  '@angular/cdk',
  'primeng',
  'primeuix',
  'primevue',
  'vuetify',
  'element-plus',
  '@mui/',
  '@mantine/',
  '@chakra-ui/',
  'antd',
  '@carbon/',
  '@fluentui/',
  '@primer/',
  '@radix-ui/',
];

/** The compiler, what runs a package in a page or a draft, and the run that reads its originals. */
const SCOPE = [
  'src/compile',
  'client/starters',
  'client/vue',
  'src/checks/adapters/reference',
  'src/checks/app/reference',
  'src/checks/app/reference-run.ts',
  'src/kit/app/vue/compile-vue.ts',
  'src/render/adapters/vue-files.ts',
  'src/render/adapters/vue-names.ts',
];

test('the compiler and the run of a package name no component library', () => {
  const hits: string[] = [];
  for (const part of SCOPE) {
    const paths = part.endsWith('.ts') ? [part] : listFiles(PLUGIN_ROOT, part);
    assert.ok(paths.length > 0, `${part} holds files`);
    for (const path of paths) {
      const lines = readFileSync(join(PLUGIN_ROOT, path), 'utf8').toLowerCase().split('\n');
      lines.forEach((line, index) => {
        for (const library of LIBRARIES)
          if (line.includes(library)) hits.push(`${path}:${index + 1}: ${library}`);
      });
    }
  }
  assert.deepEqual(hits, []);
});
