// The names a project's build gives its files without an import, read from its type files.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readGlobalNames } from '../../../src/shared/index.ts';
import { tempProject } from '../../render/helpers/temp-project.ts';

/** The names of a project with `files`, each as `<module> <export>`, the project's folder as `~`. */
function read(files: Record<string, string>) {
  const project = tempProject([], files);
  const root = `${project.split('\\').join('/')}/`;
  const plain = (names: ReturnType<typeof readGlobalNames>['values']): Record<string, string> =>
    Object.fromEntries(
      Array.from(names, ([name, { from, exported }]) => [
        name,
        `${from.replace(root, () => '~/')} ${exported}`,
      ]),
    );
  const { values, components } = readGlobalNames(project);
  return { values: plain(values), components: plain(components) };
}

test('a global constant typed by a module is a value, its relative module told from its file', () => {
  const { values, components } = read({
    'src/types/given.d.ts': [
      'export {}',
      'declare global {',
      "  const computed: typeof import('vue')['computed']",
      "  const useNotes: typeof import('../notes/useNotes')['default']",
      '  let useCard: typeof import("../card").useCard;',
      '  const amount: number',
      '}',
      'declare global {',
      "  export type { Card } from '../card'",
      '}',
      "declare module 'vue' {",
      '  interface ComponentCustomProperties {',
      "    readonly shown: UnwrapRef<typeof import('../card')['shown']>",
      '  }',
      '}',
    ].join('\n'),
  });
  assert.deepEqual(values, {
    computed: 'vue computed',
    useNotes: '~/src/notes/useNotes default',
    useCard: '~/src/card useCard',
  });
  assert.deepEqual(components, {});
});

test('a path to the folder of a package is that package, and one to a file in it stays a path', () => {
  const { values } = read({
    '.nuxt/types/imports.d.ts': [
      'declare global {',
      "  const watch: typeof import('../../node_modules/vue').watch",
      "  const useParts: typeof import('../../node_modules/@acme/parts')['useParts']",
      "  const useState: typeof import('../../node_modules/nuxt/dist/app/state')['useState']",
      '}',
    ].join('\n'),
  });
  assert.deepEqual(values, {
    watch: 'vue watch',
    useParts: '@acme/parts useParts',
    useState: '~/node_modules/nuxt/dist/app/state useState',
  });
});

test('an entry of the global components, wrapped in a type or not, an exported constant and a constant of a .vue file are components', () => {
  const { values, components } = read({
    'components.d.ts': [
      "declare module 'vue' {",
      '  export interface GlobalComponents {',
      "    BaseCard: typeof import('./src/base/Card.vue')['default']",
      "    'AcmeButton': typeof import('@acme/parts/es')['AcmeButton']",
      "    LateCard: LateComponent<typeof import('./src/base/Card.vue')['default']>",
      "    DeepCard: Late<Kept<typeof import('./src/base/Card.vue')['default']>>",
      '  }',
      '}',
      'declare global {',
      "  const AcmeNote: typeof import('./src/Note.vue')['default']",
      '}',
    ].join('\n'),
    'types/more.d.ts': [
      'interface _GlobalComponents { NoteList: typeof import("../src/NoteList.vue")["default"] }',
      'export const NoteRow: typeof import("../src/NoteRow.vue")[\'default\']',
    ].join('\n'),
  });
  assert.deepEqual(values, {});
  assert.deepEqual(components, {
    AcmeNote: '~/src/Note.vue default',
    BaseCard: '~/src/base/Card.vue default',
    LateCard: '~/src/base/Card.vue default',
    AcmeButton: '@acme/parts/es AcmeButton',
    NoteRow: '~/src/NoteRow.vue default',
    NoteList: '~/src/NoteList.vue default',
  });
});

test('the first file by path keeps a name, and packages, scripts and other folders are not read', () => {
  const from = (name: string): string =>
    `declare global { const useNotes: typeof import('${name}')['useNotes'] }\n`;
  const { values } = read({
    'src/b.d.ts': from('late'),
    'src/a.d.ts': from('early'),
    'src/a.ts': from('script').replace('useNotes', () => 'useScript'),
    'src/node_modules/inner/a.d.ts': from('inner').replace('useNotes', () => 'useInner'),
    'tools/a.d.ts': from('tools').replace('useNotes', () => 'useTools'),
  });
  assert.deepEqual(values, { useNotes: 'early useNotes' });
  assert.deepEqual(read({}), { values: {}, components: {} });
});
