import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rootBase } from '../../../src/kit/domain/described/root-base.ts';
import type { RootElement, RootFacts } from '../../../src/kit/ports/project-root.ts';

const NPM = { type: 'npm', package: 'shapes-ui' } as const;

const PAINT: RootElement = {
  name: 'PaintProvider',
  from: 'shapes-ui',
  props: [
    { name: 'palette', value: { from: 'src/theme', name: 'palette' } },
    { name: 'mode', value: { text: 'dark' } },
  ],
};

const facts = (extra: Partial<RootFacts> = {}): RootFacts => ({
  file: 'src/main.tsx',
  elements: [PAINT],
  styles: ['shapes-ui/styles.css', 'src/index.css'],
  ...extra,
});

test("the root's provider becomes kit.json's, its styles the imports and the Tailwind entry", () => {
  assert.deepEqual(
    rootBase({
      facts: facts(),
      source: NPM,
      packages: ['react', 'react-dom', 'shapes-ui'],
      own: [],
      tailwind: ['src/index.css'],
    }),
    {
      providers: [
        {
          import: { from: 'shapes-ui', name: 'PaintProvider' },
          props: { mode: 'dark' },
          bindings: { palette: { from: 'src/theme', name: 'palette' } },
        },
      ],
      around: [
        {
          provider: {
            import: { from: 'shapes-ui', name: 'PaintProvider' },
            props: { mode: 'dark' },
            bindings: { palette: { from: 'src/theme', name: 'palette' } },
          },
          open: [],
        },
      ],
      imports: ['shapes-ui/styles.css'],
      tailwind: { entry: 'src/index.css' },
      open: [],
    },
  );
});

test('an open prop is left out of the provider and named open', () => {
  const base = rootBase({
    facts: facts({
      elements: [
        { ...PAINT, props: [...PAINT.props, { name: 'onChange', value: { open: true } }] },
      ],
    }),
    source: NPM,
    packages: ['shapes-ui'],
    own: [],
    tailwind: undefined,
  });
  assert.deepEqual(base.providers, [
    {
      import: { from: 'shapes-ui', name: 'PaintProvider' },
      props: { mode: 'dark' },
      bindings: { palette: { from: 'src/theme', name: 'palette' } },
    },
  ]);
  assert.deepEqual(base.open, ['PaintProvider.onChange']);
});

test("only the kit source's providers are kept: its package and a subpath of it", () => {
  const base = rootBase({
    facts: facts({
      elements: [
        { name: 'RouteProvider', from: 'other-router', props: [] },
        { name: 'PaintProvider', from: 'shapes-ui/paint', props: [] },
        { name: 'StoreProvider', from: 'src/store', props: [] },
      ],
    }),
    source: NPM,
    packages: ['shapes-ui'],
    own: [],
    tailwind: undefined,
  });
  assert.deepEqual(base.providers, [
    { import: { from: 'shapes-ui/paint', name: 'PaintProvider' }, props: {}, bindings: {} },
  ]);
});

test("a repo kit's providers are the ones imported from a module under its folder", () => {
  const base = rootBase({
    facts: facts({
      elements: [
        { name: 'StoreProvider', from: 'src/store', props: [] },
        { name: 'PaintProvider', from: 'src/ds/paint', props: [] },
      ],
    }),
    source: { type: 'repo', path: 'src/ds' },
    packages: [],
    own: [],
    tailwind: undefined,
  });
  assert.deepEqual(base.providers, [
    { import: { from: 'src/ds/paint', name: 'PaintProvider' }, props: {}, bindings: {} },
  ]);
});

test("a provider of the project's packages stands around the source's in the root's order, its open props its own", () => {
  const base = rootBase({
    facts: facts({
      elements: [
        {
          name: 'LookProvider',
          from: '@looks/core',
          props: [{ name: 'look', value: { open: true } }],
        },
        { name: 'StoreProvider', from: 'src/ds/store', props: [] },
        { name: 'CrateProvider', from: 'not-declared', props: [] },
        { name: 'OtherProvider', from: 'src/other', props: [] },
      ],
    }),
    source: { type: 'repo', path: 'src/ds' },
    packages: ['@looks/core'],
    own: [],
    tailwind: undefined,
  });
  assert.deepEqual(
    base.around.map(({ provider, open }) => [provider.import.from, open]),
    [
      ['@looks/core', ['LookProvider.look']],
      ['src/ds/store', []],
    ],
  );
  assert.deepEqual(
    base.providers.map((one) => one.import.name),
    ['StoreProvider'],
  );
  assert.deepEqual(base.open, []);
});

test('a style import is kept when its package is one of the packages, a scoped one too', () => {
  const base = rootBase({
    facts: facts({
      styles: [
        'type-face/latin.css',
        'loose-ui/base.css',
        '@letters/serif/400.css',
        'src/index.css',
        'shapes-ui/styles.css',
      ],
    }),
    source: NPM,
    packages: ['@letters/serif', 'shapes-ui', 'type-face'],
    own: [],
    tailwind: undefined,
  });
  assert.deepEqual(base.imports, [
    'type-face/latin.css',
    '@letters/serif/400.css',
    'shapes-ui/styles.css',
  ]);
});

test("the source's own sheets of the root are kept in its order, but the one Tailwind builds", () => {
  const styles = [
    'src/reset.css',
    'type-face/latin.css',
    'src/tw.css',
    'virtual.css',
    'src/app.scss',
  ];
  const base = rootBase({
    facts: facts({ styles }),
    source: { type: 'repo', path: 'src/ds' },
    packages: ['type-face'],
    own: ['src/reset.css', 'src/tw.css', 'src/app.scss'],
    tailwind: ['src/tw.css'],
  });
  assert.deepEqual(base.imports, ['src/reset.css', 'type-face/latin.css', 'src/app.scss']);
});

test('a source not styled with the project Tailwind gets no entry and names nothing open', () => {
  const base = rootBase({
    facts: facts(),
    source: NPM,
    packages: [],
    own: [],
    tailwind: undefined,
  });
  assert.equal(base.tailwind, undefined);
  assert.deepEqual(base.open, []);
});

test('no Tailwind sheet, or several, gives no entry and names it open', () => {
  for (const tailwind of [[], ['src/a.css', 'src/b.css']]) {
    const base = rootBase({ facts: facts(), source: NPM, packages: [], own: [], tailwind });
    assert.equal(base.tailwind, undefined);
    assert.deepEqual(base.open, ['styles.tailwind.entry']);
  }
});

test('no root gives no provider and no import, and still the one Tailwind sheet', () => {
  assert.deepEqual(
    rootBase({
      facts: undefined,
      source: NPM,
      packages: ['shapes-ui'],
      own: [],
      tailwind: ['src/app.css'],
    }),
    { providers: [], around: [], imports: [], tailwind: { entry: 'src/app.css' }, open: [] },
  );
});
