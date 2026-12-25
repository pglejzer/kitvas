// What is read of an invented Vue package: whether it is one, its modules and its own sheet.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readsVue, sheetPackages, vueModules, vueStyles } from '../../../../src/compile/index.ts';
import type { PackageSource } from '../../../../src/compile/ports/source.ts';
import { NAME, packageOf } from './package-of.ts';

const needs = (range: string, more: Record<string, string> = {}): PackageSource =>
  packageOf({ peerDependencies: { vue: range, ...more } });

test('a package is read as Vue when its range of vue allows 3 and it needs no other framework', () => {
  for (const range of ['^3.2.0', '3.x', '>=2.7', '^2.6 || ^3.0', '>= 3.0.0 < 4', '*']) {
    assert.equal(readsVue(needs(range)), true, range);
  }
  assert.equal(readsVue(packageOf({ dependencies: { vue: '~3.4' } })), true);
  for (const range of ['^2.7.0', '>=2.0.0 <3', '^30.0.0']) {
    assert.equal(readsVue(needs(range)), false, range);
  }
  assert.equal(readsVue(needs('^3', { react: '^19' })), false);
  assert.equal(readsVue(needs('^3', { '@angular/core': '^20' })), false);
  assert.equal(readsVue(packageOf({ devDependencies: { vue: '^3' } })), false);
});

test('a manifest that names no framework is judged by what its own files import', () => {
  const exports = { '.': { import: './index.mjs' }, './*': { import: './*/index.mjs' } };
  const read = (part: string): boolean =>
    readsVue(
      packageOf(
        { exports },
        {
          'index.mjs': `export * from '${NAME}/tile';`,
          'tile/index.mjs': "import './tile.mjs';",
          'tile/tile.mjs': part,
        },
      ),
    );

  assert.equal(read("import { h } from 'vue';"), true);
  assert.equal(read('module.exports = make(require("vue"));'), true);
  assert.equal(read("import { createElement } from 'react';"), false);
  assert.equal(read("import { Component } from '@angular/core';"), false);
  assert.equal(read('export const tile = 1;'), false);
});

test('a file two keys reach is one module, under the first key', () => {
  const exports = { '.': './es/index.mjs', './es': './es/index.mjs', './a': './x.mjs' };

  assert.deepEqual(vueModules(packageOf({ exports: { ...exports, './b': './x.mjs' } })), [
    NAME,
    `${NAME}/a`,
  ]);
});

test("beside a main entry, a key that is a script's file is left out", () => {
  const build = { './dist/widgets.js': './dist/widgets.js' };

  assert.deepEqual(vueModules(packageOf({ exports: { '.': './index.mjs', ...build } })), [NAME]);
  assert.deepEqual(vueModules(packageOf({ exports: build })), [`${NAME}/dist/widgets.js`]);
});

test("a sheet's key below another sheet's key is a part of it", () => {
  const exports = {
    './styles': './styles/main.css',
    './styles/core': './styles/core.css',
    './styles/colors': './styles/colors.css',
    './styles/layers': './styles/layers.css',
  };

  assert.deepEqual(vueStyles(packageOf({ exports }), []), [`${NAME}/styles`]);
});

test('the modules are the main entry and each key whose target an import reaches as a script', () => {
  const source = packageOf({
    exports: {
      './config': { types: './config.d.ts', import: './config.mjs' },
      '.': { types: './index.d.ts', import: './index.mjs' },
      './icons/*': './icons/*.mjs',
      './theme.css': './theme.css',
      './styles': { default: './styles/main.css' },
      './package.json': './package.json',
      './types': { types: './types.d.ts' },
      './global': './global.d.ts',
      './nuxt': './nuxt.mjs',
    },
  });

  assert.deepEqual(vueModules(source), [NAME, `${NAME}/config`, `${NAME}/nuxt`]);
});

test('a package without exports gives its main entry alone', () => {
  assert.deepEqual(vueModules(packageOf({ module: './index.mjs' })), [NAME]);
});

test('beside a main entry, more than 40 keys leave the keys that are an index of several modules', () => {
  const names = Array.from({ length: 41 }, (_, at) => `tile-${at}`);
  const keys = Object.fromEntries(names.map((name) => [`./${name}`, `./${name}/index.mjs`]));
  const files = Object.fromEntries(
    names.map((name) => [`${name}/index.mjs`, "export { Tile } from './tile.mjs';"]),
  );
  files['all/index.mjs'] = "export * from './one.mjs';\nexport * from './two.mjs';";
  const exports = { '.': './index.mjs', ...keys, './all': './all/index.mjs' };

  assert.deepEqual(vueModules(packageOf({ exports }, files)), [NAME, `${NAME}/all`]);
  // With no main entry the keys are the only way in.
  const bare = { ...keys, './all': './all/index.mjs' };
  assert.equal(vueModules(packageOf({ exports: bare }, files)).length, 42);
});

test('the sheet is a key named for the whole package, or one without an ending that is a sheet', () => {
  const source = packageOf({
    exports: {
      '.': './index.mjs',
      './styles': { sass: './lib/main.sass', default: './lib/main.css' },
      './dist/widgets.css': './dist/widgets.css',
      './tile.css': './dist/tile.css',
    },
  });

  assert.deepEqual(vueStyles(source, []), [`${NAME}/styles`, `${NAME}/dist/widgets.css`]);
});

test('a package without exports has its sheet as a root file, and one with none gives nothing', () => {
  const source = packageOf({}, { 'style.css': '', 'tile.css': '', 'index.mjs': '' });

  assert.deepEqual(vueStyles(source, []), [`${NAME}/style.css`]);
  assert.deepEqual(vueStyles(packageOf({ exports: { '.': './index.mjs' } }), []), []);
});

test('a sheet only the manifest declares is taken when an exports key covers it', () => {
  const source = packageOf({ style: 'dist/index.css', exports: { './*': './*' } });

  assert.deepEqual(vueStyles(source, []), [`${NAME}/dist/index.css`]);
});

test('the sheet a package it stands on declares comes first', () => {
  const peerDependencies = { vue: '^3.5.0', 'plain-css': '^5.0.0' };
  const source = packageOf({ peerDependencies }, { 'style.css': '' });
  const peer = { ...packageOf({ style: 'dist/plain.css' }), name: 'plain-css' };

  assert.deepEqual(sheetPackages(source), ['vue', 'plain-css']);
  assert.deepEqual(vueStyles(source, [peer]), ['plain-css/dist/plain.css', `${NAME}/style.css`]);
});

test('a package that names no sheet has the largest of its finished build, never a form of another', () => {
  const files = {
    'dist/reset.css': 'a{}',
    'dist/widgets.css': 'a{} b{}',
    'dist/widgets.rtl.css': 'a{} b{} c{}',
    'dist/tile/more.css': 'a{} b{} c{} d{}',
  };

  assert.deepEqual(vueStyles(packageOf({}, files), []), [`${NAME}/dist/widgets.css`]);
  assert.deepEqual(vueStyles(packageOf({ exports: { '.': './index.mjs' } }, files), []), []);
});

// Failed while only a sheet right in `dist/` was seen, and none with two endings.
test('the largest sheet stands in any folder, and one with two endings alone is a whole one', () => {
  const below = {
    'dist/css/widgets.css': 'a{} b{}',
    'dist/css/more/widgets-plain.css': 'a{} b{} c{}',
  };
  assert.deepEqual(vueStyles(packageOf({}, below), []), [`${NAME}/dist/css/widgets.css`]);
  const all = { 'css/all.bundle.css': 'a{} b{}', 'css/core.css': 'a{}' };
  assert.deepEqual(vueStyles(packageOf({}, all), []), [`${NAME}/css/all.bundle.css`]);
});

test('a package that ships no sheet is drawn in those of the packages it brings', () => {
  const dependencies = { 'plain-css': '^5.0.0' };
  const files = { 'style.css': '' };
  assert.deepEqual(sheetPackages(packageOf({ dependencies })), ['plain-css']);
  assert.deepEqual(sheetPackages(packageOf({ dependencies }, files)), []);
});

test('a module the package calls internal is none of the modules an application imports', () => {
  const exports = {
    '.': './index.mjs',
    './date': './date.mjs',
    './internal': './internal.mjs',
    './date/internals': './internals.mjs',
  };

  assert.deepEqual(vueModules(packageOf({ exports })), [NAME, `${NAME}/date`]);
});
