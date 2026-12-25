// The text of the files of a kit made of an invented Vue package.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type VueFacts, vueFiles } from '../../../../src/compile/index.ts';

const SOURCE = { name: 'acme-widgets', version: '2.1.0' };

const component = (name: string, from: string, exported = name, slots: string[] = []) => ({
  name,
  from,
  exported,
  props: [] as VueFacts['components'][number]['props'],
  inherited: [] as string[],
  defaults: {},
  slots,
  events: [] as string[],
});

const facts = (part: Partial<VueFacts>): VueFacts => ({
  components: [],
  plugins: [],
  calls: [],
  skipped: [],
  ...part,
});

const textOf = (files: { path: string; text: string }[], path: string): string | undefined =>
  files.find((file) => file.path === path)?.text;

test('each component has a file that makes a React component of the export', () => {
  const files = vueFiles(
    SOURCE,
    facts({
      components: [
        component('AcmeTile', 'acme-widgets/components'),
        component('Badge', 'acme-widgets/badge', 'default'),
        component('acme-thing', 'acme-widgets'),
        // Under the same name in a kit as the first: the first stays.
        component('AcmeTile', 'acme-widgets/other'),
      ],
    }),
    [],
    {},
  );

  assert.deepEqual(
    files.map((file) => file.path),
    [
      'components/AcmeTile.tsx',
      'components/Badge.tsx',
      'components/AcmeThing.tsx',
      'components/vue-app.ts',
    ],
  );
  // Some systems read `App.tsx` and `app.ts` as one file.
  const app = vueFiles(SOURCE, facts({ components: [component('App', 'acme-widgets')] }), [], {});
  assert.deepEqual(
    app.map((file) => file.path),
    ['components/App.tsx', 'components/vue-app.ts'],
  );
  assert.equal(
    textOf(files, 'components/AcmeTile.tsx'),
    [
      '// Compiled from `AcmeTile` of acme-widgets 2.1.0.',
      "import { AcmeTile as Own } from 'acme-widgets/components';",
      "import { onReact } from 'kitvas-vue';",
      "import './vue-app';",
      '',
      "export const AcmeTile = onReact<typeof Own, never, never, unknown, 'AcmeTile'>(Own);",
      '',
    ].join('\n'),
  );
  assert.match(
    textOf(files, 'components/Badge.tsx') ?? '',
    /^import Own from 'acme-widgets\/badge';$/m,
  );
  // Both names it may be registered under for templates.
  assert.match(
    textOf(files, 'components/Badge.tsx') ?? '',
    /onReact<typeof Own, never, never, unknown, 'Badge' \| 'default'>\(Own\);$/m,
  );
  assert.match(
    textOf(files, 'components/AcmeThing.tsx') ?? '',
    /^import \{ "acme-thing" as Own \} from 'acme-widgets';$/m,
  );
});

test('a component whose code draws named slots hands their names to its type', () => {
  const tile = component('AcmeTile', 'acme-widgets', 'AcmeTile', ['menu', 'add-icon']);
  assert.match(
    textOf(vueFiles(SOURCE, facts({ components: [tile] }), [], {}), 'components/AcmeTile.tsx') ??
      '',
    /^export const AcmeTile = onReact<typeof Own, 'menu' \| 'add-icon', never, unknown, 'AcmeTile'>\(Own\);$/m,
  );
});

test('content the words of the package name is the slot `default`, once', () => {
  const named = ['default', 'menu'].map((slot) =>
    component('AcmeTile', 'acme-widgets', 'AcmeTile', [slot]),
  );
  const words = { AcmeTile: { description: '', props: { children: 'What a tile holds.' } } };
  assert.deepEqual(
    named.map((tile) =>
      /onReact<typeof Own, (.*), never, unknown, 'AcmeTile'>/
        .exec(
          textOf(
            vueFiles(SOURCE, facts({ components: [tile] }), [], words),
            'components/AcmeTile.tsx',
          ) ?? '',
        )
        ?.at(1),
    ),
    ["'default'", "'menu' | 'default'"],
  );
});

test('a component that declares events hands their names to its type after its slots', () => {
  const events = ['update:open', 'hide'];
  const tile = { ...component('AcmeTile', 'acme-widgets', 'AcmeTile', ['menu']), events };
  const badge = { ...component('AcmeBadge', 'acme-widgets'), events };
  const files = vueFiles(SOURCE, facts({ components: [tile, badge] }), [], {});
  assert.match(
    textOf(files, 'components/AcmeTile.tsx') ?? '',
    /^export const AcmeTile = onReact<typeof Own, 'menu', 'update:open' \| 'hide', unknown, 'AcmeTile'>\(Own\);$/m,
  );
  assert.match(
    textOf(files, 'components/AcmeBadge.tsx') ?? '',
    /^export const AcmeBadge = onReact<typeof Own, never, 'update:open' \| 'hide', unknown, 'AcmeBadge'>\(Own\);$/m,
  );
});

test('a composable has a file that makes a hook of it, a function one that passes it on, and a taken name none', () => {
  const files = vueFiles(
    SOURCE,
    facts({
      components: [component('AcmeTile', 'acme-widgets')],
      calls: [
        { exported: 'useAcme', from: 'acme-widgets/acme', kind: 'hook' },
        { exported: 'AcmeNote', from: 'acme-widgets', kind: 'function' },
        { exported: 'acmeTile', from: 'acme-widgets', kind: 'function' },
      ],
    }),
    [],
    {},
  );

  assert.deepEqual(
    files.map((file) => file.path),
    [
      'components/AcmeTile.tsx',
      'components/useAcme.ts',
      'components/AcmeNote.ts',
      'components/vue-app.ts',
    ],
  );
  assert.equal(
    textOf(files, 'components/useAcme.ts'),
    [
      '// Compiled from `useAcme` of acme-widgets 2.1.0.',
      "import { useAcme as Own } from 'acme-widgets/acme';",
      "import { onHook } from 'kitvas-vue';",
      "import './vue-app';",
      '',
      'export const useAcme = onHook(Own);',
      '',
    ].join('\n'),
  );
  assert.equal(
    textOf(files, 'components/AcmeNote.ts'),
    [
      '// Compiled from `AcmeNote` of acme-widgets 2.1.0.',
      "import './vue-app';",
      '',
      "export { AcmeNote } from 'acme-widgets';",
      '',
    ].join('\n'),
  );
  assert.match(
    textOf(files, 'components/vue-app.ts') ?? '',
    /what an application gives the package/,
  );
});

test('with no plugin the application file holds only its first line', () => {
  assert.equal(
    textOf(vueFiles(SOURCE, facts({}), [], {}), 'components/vue-app.ts'),
    '// Compiled from acme-widgets 2.1.0: what an application gives the package.\nexport {};\n',
  );
});

test('the application uses each plugin, a maker called, each default export under its own name', () => {
  const plugins = [
    { exported: 'createAcme', from: 'acme-widgets', make: true },
    { exported: 'default', from: 'acme-widgets/toasts', make: false },
    { exported: 'default', from: 'acme-widgets/dialogs', make: false },
  ];

  assert.equal(
    textOf(vueFiles(SOURCE, facts({ plugins }), [], {}), 'components/vue-app.ts'),
    [
      '// Compiled from acme-widgets 2.1.0: what an application gives the package.',
      "import { createAcme } from 'acme-widgets';",
      "import plugin3 from 'acme-widgets/dialogs';",
      "import plugin2 from 'acme-widgets/toasts';",
      "import { app } from 'kitvas-vue';",
      '',
      'app.use(createAcme());',
      'app.use(plugin2);',
      'app.use(plugin3);',
      '',
    ].join('\n'),
  );
});

test('a component of a folder runs its own file, its types from the kit, one asked for given to the application', () => {
  const file = (name: string, asks: string[]) => ({
    name,
    path: `src/ui/${name}.vue`,
    asks,
    from: `../../src/ui/${name}.vue`,
  });
  const shelf = file('Shelf', ['Tile', 'Gone', 'Other']);
  const folder = {
    files: [file('Tile', []), shelf, file('Gone', [])],
    given: new Map<string, never>(),
    sheets: undefined,
  };
  // `Gone` did not run, and no file gives `Other`.
  const components = ['Tile', 'Shelf'].map((name) =>
    component(name, `C:/shop/src/ui/${name}.vue`, 'default'),
  );
  const source = { name: 'src/ui', version: '0.0.0' };
  const files = vueFiles(source, facts({ components }), [], {}, folder);

  assert.equal(
    textOf(files, 'components/Tile.tsx'),
    [
      '// Compiled from `Tile` of src/ui/Tile.vue.',
      "import Own from '../../src/ui/Tile.vue';",
      "import type Types from '../generated/vue/src/ui/Tile.vue';",
      "import { onReact } from 'kitvas-vue';",
      "import './vue-app';",
      '',
      'export const Tile = onReact<typeof Types, never, never>(Own as never);',
      '',
    ].join('\n'),
  );
  assert.equal(
    textOf(files, 'components/vue-app.ts'),
    [
      '// Compiled from src/ui: what an application gives the folder.',
      "import component1 from '../../src/ui/Tile.vue';",
      "import { app } from 'kitvas-vue';",
      '',
      "app.use((app) => app.component('Tile', component1 as never));",
      '',
    ].join('\n'),
  );

  // The project's application registers it itself.
  const use = { imports: [], consts: [], given: "(app) => app.component('tile', Own)" };
  const own = vueFiles(source, facts({ components }), [use], {}, folder);
  assert.doesNotMatch(textOf(own, 'components/vue-app.ts') ?? '', /component1/);
});

test("a folder's component hands the props its bases declare at run time to its type, a package's all it declares, for one without types", () => {
  const path = 'src/ui/Field.vue';
  const from = `../../${path}`;
  const folder = {
    files: [{ name: 'Field', path, asks: [], from }],
    given: new Map<string, never>(),
    sheets: undefined,
  };
  const field = {
    ...component('Field', `C:/shop/${path}`, 'default'),
    inherited: ['model-value', 'open', 'items', 'format', 'day', 'extra'],
    props: [
      { name: 'label', types: ['String'], required: false },
      { name: 'model-value', types: ['String', 'Number'], required: false },
      { name: 'open', types: ['Boolean'], required: true },
      { name: 'items', types: ['Array', 'Object'], required: false },
      { name: 'format', types: ['Function'], required: false },
      { name: 'day', types: ['Date'], required: false },
      { name: 'extra', types: [''], required: false },
    ],
  };
  const lineOf = (within?: typeof folder) => {
    const files = vueFiles(SOURCE, facts({ components: [field] }), [], {}, within);
    return /^export .*$/m.exec(textOf(files, 'components/Field.tsx') ?? '')?.[0];
  };

  assert.equal(
    lineOf(folder),
    "export const Field = onReact<typeof Types, never, never, { 'model-value'?: string | number; " +
      "'open': boolean; 'items'?: unknown[] | object; " +
      "'format'?: { call(...args: unknown[]): unknown }['call']; 'day'?: unknown; " +
      "'extra'?: unknown }>(Own as never);",
  );
  assert.equal(
    lineOf(),
    "export const Field = onReact<typeof Own, never, never, Untyped<typeof Own, { 'label'?: string; " +
      "'model-value'?: string | number; 'open': boolean; 'items'?: unknown[] | object; " +
      "'format'?: { call(...args: unknown[]): unknown }['call']; 'day'?: unknown; " +
      "'extra'?: unknown }>, 'Field' | 'default'>(Own);",
  );
  const plain = vueFiles(
    SOURCE,
    facts({ components: [component('Rule', 'acme-widgets')] }),
    [],
    {},
  );
  assert.doesNotMatch(textOf(plain, 'components/Rule.tsx') ?? '', /Untyped/);
});

test('the slots a template draws replace those of the code that runs, a form as every name it has', () => {
  const path = 'src/ui/Grid.vue';
  const grid = component('Grid', `C:/shop/${path}`, 'default', ['foot', '*']);
  const slotsOf = (slots?: string[]) => {
    const files = [{ name: 'Grid', path, asks: [], from: `../../${path}`, slots }];
    const folder = { files, given: new Map<string, never>(), sheets: undefined };
    const text = textOf(
      vueFiles(SOURCE, facts({ components: [grid] }), [], {}, folder),
      'components/Grid.tsx',
    );
    return /onReact<typeof Types, (.*), never>/.exec(text ?? '')?.at(1);
  };
  assert.equal(slotsOf(['foot', 'cell-*']), "'foot' | `cell-${string}`");
  assert.equal(slotsOf([]), 'never');
  assert.equal(slotsOf(), "'foot' | '*'");
});

test("a name the project's build gives wins over the folder's own, after the sheets of the application", () => {
  const asks = ['BaseTile', 'Shelf', 'AcmeMark', 'BaseGone'];
  const folder = {
    files: ['Tile', 'Shelf', 'Gone'].map((name) => ({
      name,
      path: `src/ui/${name}.vue`,
      asks: name === 'Tile' ? asks : [],
      from: `../../src/ui/${name}.vue`,
    })),
    given: new Map([
      ['BaseTile', { from: '../../src/ui/Tile.vue', exported: 'default' }],
      ['Shelf', { from: '../../src/other/Shelf.vue', exported: 'default' }],
      ['AcmeMark', { from: 'acme-widgets', exported: 'AcmeMark' }],
      // Its file did not run.
      ['BaseGone', { from: '../../src/ui/Gone.vue', exported: 'default' }],
      ['Unasked', { from: 'acme-widgets', exported: 'Unasked' }],
    ]),
    sheets: '../../src/App.vue',
  };
  const components = ['Tile', 'Shelf'].map((name) =>
    component(name, `C:/shop/src/ui/${name}.vue`, 'default'),
  );
  const source = { name: 'src/ui', version: '0.0.0' };

  assert.equal(
    textOf(vueFiles(source, facts({ components }), [], {}, folder), 'components/vue-app.ts'),
    [
      '// Compiled from src/ui: what an application gives the folder.',
      "import '../../src/App.vue?style';",
      "import component2 from '../../src/other/Shelf.vue';",
      "import component1 from '../../src/ui/Tile.vue';",
      "import { AcmeMark as component3 } from 'acme-widgets';",
      "import { app } from 'kitvas-vue';",
      '',
      "app.use((app) => app.component('BaseTile', component1 as never));",
      "app.use((app) => app.component('Shelf', component2 as never));",
      "app.use((app) => app.component('AcmeMark', component3 as never));",
      '',
    ].join('\n'),
  );

  // With nothing to register the sheets come in alone.
  const alone = { ...folder, files: [] };
  assert.equal(
    textOf(vueFiles(source, facts({}), [], {}, alone), 'components/vue-app.ts'),
    "// Compiled from src/ui: what an application gives the folder.\nimport '../../src/App.vue?style';\n",
  );
});

test("the project's own uses replace every plugin, each import once", () => {
  const preset = 'import Preset from "C:/shop/src/preset";';
  const own = 'import { createAcme } from "acme-widgets";';
  const uses = [
    { imports: [own, preset], consts: ['const dense = true;'], given: 'createAcme({ dense })' },
    { imports: [own], consts: [], given: 'createAcme.extra, { a: 1 }' },
  ];
  const plugins = [{ exported: 'default', from: 'acme-widgets/toasts', make: false }];

  assert.equal(
    textOf(vueFiles(SOURCE, facts({ plugins }), uses, {}), 'components/vue-app.ts'),
    [
      '// Compiled from acme-widgets 2.1.0: what an application gives the package.',
      own,
      preset,
      "import { app } from 'kitvas-vue';",
      '',
      'const dense = true;',
      '',
      'app.use(createAcme({ dense }));',
      'app.use(createAcme.extra, { a: 1 });',
      '',
    ].join('\n'),
  );
});
