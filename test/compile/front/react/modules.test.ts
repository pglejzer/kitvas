import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reactModules, rootStyles } from '../../../../src/compile/domain/front/react/modules.ts';
import { fakeSource } from '../../fixtures/react-facts.ts';

function npm(manifest: Record<string, unknown>) {
  return fakeSource('fixture-ui', '1.0.0', { 'package.json': JSON.stringify(manifest) });
}

test('npm: react in dependencies with an exports map gives the package first, then the typed keys', () => {
  const source = npm({
    dependencies: { react: '^19.0.0' },
    exports: {
      '.': { types: './index.d.ts', import: './index.js' },
      './forms': { types: './forms.d.ts', import: './forms.js' },
      './styles.css': './styles.css',
      './icons/*': { types: './icons/*.d.ts' },
      './data.json': { types: './data.d.ts' },
      './plain': { import: './plain.js' },
      './layout': { types: './layout.d.ts' },
    },
  });
  assert.deepEqual(reactModules(source, 'npm'), [
    'fixture-ui',
    'fixture-ui/forms',
    'fixture-ui/layout',
  ]);
});

test('npm: react in peerDependencies with a types field gives the package alone', () => {
  const source = npm({ peerDependencies: { react: '>=18' }, types: './dist/index.d.ts' });
  assert.deepEqual(reactModules(source, 'npm'), ['fixture-ui']);
});

test('npm: the typings field counts as types', () => {
  const source = npm({ dependencies: { react: '^19.0.0' }, typings: './index.d.ts' });
  assert.deepEqual(reactModules(source, 'npm'), ['fixture-ui']);
});

test('npm: no react, or no manifest, is no React source', () => {
  assert.equal(
    reactModules(npm({ dependencies: { other: '1.0.0' }, types: './index.d.ts' }), 'npm'),
    undefined,
  );
  assert.equal(reactModules(fakeSource('fixture-ui', '1.0.0', {}), 'npm'), undefined);
});

test('npm: react with no types is read from its main', () => {
  assert.deepEqual(reactModules(npm({ dependencies: { react: '^19.0.0' } }), 'npm'), [
    'fixture-ui',
  ]);
});

test('npm: with no types and no exports, a module field is the first module', () => {
  const source = npm({ dependencies: { react: '^19.0.0' }, module: 'esm/index.js' });
  assert.deepEqual(reactModules(source, 'npm'), ['fixture-ui/esm/index.js']);
});

test('npm: with no types, an exports map wins over the module field', () => {
  const source = npm({
    dependencies: { react: '^19.0.0' },
    module: 'esm/index.js',
    exports: { '.': { import: './esm/index.js', require: './cjs/index.js' } },
  });
  assert.deepEqual(reactModules(source, 'npm'), ['fixture-ui']);
});

test('npm: a key that is the require target of another key is its CommonJS twin and is not read', () => {
  const typed = (extra: Record<string, unknown>) => ({ types: './t.d.ts', ...extra });
  const folders = npm({
    dependencies: { react: '^19.0.0' },
    exports: {
      './lib/a': typed({ import: './lib/a.js', require: './cjs/a.js' }),
      './cjs/a': typed({ require: './cjs/a.js' }),
    },
  });
  assert.deepEqual(reactModules(folders, 'npm'), ['fixture-ui', 'fixture-ui/lib/a']);
  const extensions = npm({
    dependencies: { react: '^19.0.0' },
    exports: {
      './esm/b': typed({ import: './esm/b.mjs', require: './dist/b.cjs' }),
      './dist/b': typed({ require: './dist/b.cjs' }),
      './dist/c': typed({ require: './dist/c.cjs' }),
    },
  });
  assert.deepEqual(reactModules(extensions, 'npm'), [
    'fixture-ui',
    'fixture-ui/esm/b',
    'fixture-ui/dist/c',
  ]);
});

test('npm: a CommonJS-only key whose require is its own file is still read', () => {
  const source = npm({
    dependencies: { react: '^19.0.0' },
    exports: { './x': { types: './x.d.ts', require: './x.js' } },
  });
  assert.deepEqual(reactModules(source, 'npm'), ['fixture-ui', 'fixture-ui/x']);
});

test('rootStyles: a top-level style sheet is read when the package has no exports map', () => {
  const source = npm({ style: 'lib/css/x.css' });
  assert.deepEqual(rootStyles(source), ['fixture-ui/lib/css/x.css']);
});

test('rootStyles: a top-level style sheet is read when exports covers it with a wildcard', () => {
  const source = npm({ exports: { './*': './*' }, style: './styles.css' });
  assert.deepEqual(rootStyles(source), ['fixture-ui/styles.css']);
});

test('rootStyles: a top-level style sheet is read when an exports key names it', () => {
  const source = npm({ exports: { './dist/x.css': './dist/x.css' }, style: 'dist/x.css' });
  assert.deepEqual(rootStyles(source), ['fixture-ui/dist/x.css']);
});

test('rootStyles: a style an exports map does not cover, a style that is no css and scripts.style are not read', () => {
  assert.deepEqual(rootStyles(npm({ exports: { '.': './index.js' }, style: './dist/x.css' })), []);
  assert.deepEqual(rootStyles(npm({ style: 'lib/x.scss' })), []);
  assert.deepEqual(rootStyles(npm({ scripts: { style: 'lib/x.css' } })), []);
});

test('rootStyles: the first root-level css key of exports, else none', () => {
  const source = npm({
    exports: {
      '.': { types: './index.d.ts' },
      './nested/deep.css': './nested/deep.css',
      './styles.css': './dist/styles.css',
      './extra.css': './dist/extra.css',
    },
  });
  assert.deepEqual(rootStyles(source), ['fixture-ui/styles.css']);
  assert.deepEqual(rootStyles(npm({ exports: { '.': './index.js' } })), []);
  assert.deepEqual(rootStyles(npm({})), []);
});

test('repo: every .ts and .tsx file as a sorted project path, without declarations, tests and stories', () => {
  const source = fakeSource('src/ui', '', {
    'Button.tsx': '',
    'Button.test.tsx': '',
    'Button.stories.tsx': '',
    'Button.spec.ts': '',
    'types.d.ts': '',
    'util.ts': '',
    'notes.md': '',
    'parts/Item.tsx': '',
    'parts/Item.test.tsx': '',
  });
  assert.deepEqual(reactModules(source, 'repo'), [
    'src/ui/Button.tsx',
    'src/ui/parts/Item.tsx',
    'src/ui/util.ts',
  ]);
});

test('repo: JavaScript modules are read too', () => {
  const source = fakeSource('src/ui', '', { 'A.jsx': '', 'b.js': '' });
  assert.deepEqual(reactModules(source, 'repo'), ['src/ui/A.jsx', 'src/ui/b.js']);
});

test('repo: a folder with no module is no React source', () => {
  const source = fakeSource('src/lib', '', { 'README.md': '' });
  assert.equal(reactModules(source, 'repo'), undefined);
});
