import assert from 'node:assert/strict';
import { test } from 'node:test';
import { typesConfig } from '../../../src/shared/project/types-config.ts';

const REACT_PATHS = {
  '@kit': ['/k/tsx/index.ts'],
  react: ['/t/react/index.d.ts'],
  'react/jsx-runtime': ['/t/react/jsx-runtime.d.ts'],
  'react/jsx-dev-runtime': ['/t/react/jsx-dev-runtime.d.ts'],
};

const CONFIG_INPUT = {
  entry: '/d/v1/src/tsx/index.tsx',
  kitEntry: '/k/tsx/index.ts',
  reactTypes: '/t/react',
  assets: '/a/assets.d.ts',
};

test('the tsconfig points @kit and React at their files and checks the entry with the asset types', () => {
  assert.deepEqual(typesConfig(CONFIG_INPUT), {
    compilerOptions: {
      noEmit: true,
      strict: true,
      target: 'ES2024',
      lib: ['ES2024', 'DOM', 'DOM.Iterable'],
      module: 'preserve',
      moduleResolution: 'bundler',
      jsx: 'react-jsx',
      allowImportingTsExtensions: true,
      resolveJsonModule: true,
      skipLibCheck: true,
      noUncheckedSideEffectImports: false,
      types: [],
      paths: REACT_PATHS,
    },
    files: ['/d/v1/src/tsx/index.tsx', '/a/assets.d.ts'],
  });
});

test('with no kit entry the tsconfig has no @kit path', () => {
  const { kitEntry: _kit, ...input } = CONFIG_INPUT;
  const { '@kit': _at, ...react } = REACT_PATHS;
  assert.deepEqual(typesConfig(input).compilerOptions.paths, react);
});

test("a project's paths come first; @kit and React stay kitvas's", () => {
  const config = typesConfig({
    ...CONFIG_INPUT,
    project: {
      config: '/p/tsconfig.json',
      paths: {
        '@/*': ['/p/src/*'],
        '*': ['/p/src/*'],
        react: ['/p/preact/compat'],
        'react/*': ['/p/preact/*'],
        '@kit/*': ['/p/kit/*'],
        'react-dom': ['/p/react-dom'],
      },
      types: { files: [], include: [], exclude: [] },
      sassBefore: '',
    },
  });
  assert.deepEqual(config.compilerOptions.paths, {
    '@/*': ['/p/src/*'],
    '*': ['/p/src/*'],
    'react-dom': ['/p/react-dom'],
    ...REACT_PATHS,
  });
  assert.deepEqual(Object.keys(config.compilerOptions.paths), [
    '@/*',
    '*',
    'react-dom',
    '@kit',
    'react',
    'react/jsx-runtime',
    'react/jsx-dev-runtime',
  ]);
  // A project with no type files of its own adds no patterns for tsc to walk.
  assert.deepEqual(config.files, ['/d/v1/src/tsx/index.tsx', '/a/assets.d.ts']);
  assert.ok(!('include' in config));
});

test("a project's type files are read with the entry", () => {
  const config = typesConfig({
    ...CONFIG_INPUT,
    project: {
      config: '/p/tsconfig.json',
      paths: {},
      types: {
        files: ['/p/types/widgets.d.ts'],
        include: ['/p/src/**/*.d.ts'],
        exclude: ['/p/dist'],
      },
      sassBefore: '',
    },
  });
  assert.deepEqual(config.files, [
    '/d/v1/src/tsx/index.tsx',
    '/a/assets.d.ts',
    '/p/types/widgets.d.ts',
  ]);
  assert.deepEqual(
    { include: config.include, exclude: config.exclude },
    { include: ['/p/src/**/*.d.ts'], exclude: ['/p/dist'] },
  );
});
