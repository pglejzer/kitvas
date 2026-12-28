import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildConfigIn, readNuxtConfig } from '../../../src/shared/project/build-config.ts';
import { readProjectResolve } from '../../../src/shared/project/resolve.ts';
import { tempDir } from '../../helpers/tmp.ts';

const aliasIn = (text: string): [string, string][] => buildConfigIn(text).alias;

test('a target is read in each form people write it', () => {
  const forms: [string, string][] = [
    ["'/src'", '/src'],
    ["'./src'", 'src'],
    ["'src'", 'src'],
    ["'./src/'", 'src'],
    ["path.resolve(__dirname, './src')", 'src'],
    ["resolve(__dirname, 'src', 'x')", 'src/x'],
    ["path.join(__dirname, 'src')", 'src'],
    ["path.resolve(import.meta.dirname, 'src')", 'src'],
    ["fileURLToPath(new URL('./src', import.meta.url))", 'src'],
    ["new URL('./src', import.meta.url).pathname", 'src'],
    [`\`\${__dirname}/src\``, '/src'],
    ["path.resolve(__dirname, '../shared')", '../shared'],
  ];
  for (const [target, expected] of forms) {
    const [found] = aliasIn(`export default { resolve: { alias: { '@': ${target} } } };`);
    assert.deepEqual(found, ['@', expected], target);
  }
});

test('the names of an object: quoted or bare, a slash at the end left out', () => {
  const text = `alias: { '@': 'src', "~": 'app', parts: 'src/parts', 'icons/': 'src/icons/', }`;
  assert.deepEqual(aliasIn(text), [
    ['@', 'src'],
    ['~', 'app'],
    ['parts', 'src/parts'],
    ['icons', 'src/icons'],
  ]);
});

test('a target that is computed any other way is left out, and the next entry is read', () => {
  const text = `alias: {
    ...shared,
    a: isDev ? 'src/a' : 'src/b',
    b: pick('src/b'),
    c: false,
    '@': 'src',
  }`;
  assert.deepEqual(aliasIn(text), [['@', 'src']]);
});

test('the list form is read, without an entry whose find is a regular expression', () => {
  const text = `alias: [
    { find: /^~\\//, replacement: 'src/none' },
    { find: '@', replacement: path.resolve(__dirname, 'src') },
    { replacement: 'src/parts', find: 'parts' },
    ...more,
  ]`;
  assert.deepEqual(aliasIn(text), [
    ['@', 'src'],
    ['parts', 'src/parts'],
  ]);
});

test('the chained form is read, one call or several', () => {
  const text = `module.exports = {
    chainWebpack: (config) => {
      config.resolve.alias.set('@', resolve('src'));
      config.resolve.alias
        .set('parts', path.join(__dirname, 'src/parts'))
        .set('icons', 'src/icons')
        .end();
      config.plugin('x').set('not', 'src');
    },
  };`;
  assert.deepEqual(aliasIn(text), [
    ['@', 'src'],
    ['parts', 'src/parts'],
    ['icons', 'src/icons'],
  ]);
});

test('a comment and a string are no entries, and a string that looks like a comment stays', () => {
  const text = `export default {
    // alias: { '@': 'old' },
    /* alias: { '@': 'older' }, */
    note: "alias: { '@': 'text' }",
    server: { proxy: 'https://example.com/x' }, files: ['src/**/*'],
    resolve: {
      alias: {
        // '~': 'old',
        '@': 'src', // the sources
      },
    },
  };`;
  assert.deepEqual(aliasIn(text), [['@', 'src']]);
});

test('the text before each sheet is a plain string or a template with nothing put in', () => {
  const before = (value: string): string =>
    buildConfigIn(`css: { preprocessorOptions: { scss: { api: 'x', ${value} } } }`).sassBefore;
  assert.equal(before(`additionalData: '@use "@/vars" as *;'`), '@use "@/vars" as *;');
  assert.equal(before(`prependData: "@import '@/vars';"`), "@import '@/vars';");
  assert.equal(before('additionalData: `$a: 1px;\n$b: 2px;`'), '$a: 1px;\n$b: 2px;');
  assert.equal(before(`additionalData: '$a: 1px;\\n$b: 2px;'`), '$a: 1px;\n$b: 2px;');
  assert.equal(before(`additionalData: \`@use "\${vars}" as *;\``), '');
  assert.equal(before('additionalData: (text) => `$a: 1px;` + text'), '');
  assert.equal(before("additionalData: '$a: 1px;' + rest"), '');
});

test('the text of the first Sass block that has one is taken, never that of another language', () => {
  const text = `preprocessorOptions: {
    less: { additionalData: '@a: 1px;' },
    scss: { api: 'x' },
    sass: { additionalData: '$a: 1px' },
  }`;
  assert.equal(buildConfigIn(text).sassBefore, '$a: 1px');
});

test('a configuration with neither says nothing', () => {
  assert.deepEqual(buildConfigIn('export default { plugins: [] };'), { alias: [], sassBefore: '' });
  assert.deepEqual(buildConfigIn(''), { alias: [], sassBefore: '' });
});

/** What the configuration of Nuxt says in a project whose one file is `file`. */
const nuxtIn = (text: string, file = 'nuxt.config.ts') =>
  readNuxtConfig((path) => (path === file ? text : undefined));

test("the sheets and the public settings of Nuxt's configuration are read, without what is not written out", () => {
  const text = `import { shared } from './shared';
  // defineNuxtConfig({ css: ['old.css'] })
  export default defineNuxtConfig({
    vite: { css: { devSourcemap: true } },
    css: ['~/look/main.css', /* 'old.css', */ "acme-ui/dark.css", shared.sheet],
    runtimeConfig: {
      secret: 'never',
      public: {
        club: 'Fern [north] {1}', // the name
        "since": 1987,
        rate: -0.5,
        open: true,
        closes: null,
        key: process.env.CLUB_KEY,
        tone: pick('calm'),
        ...shared.settings,
        plots: { rows: [1, [2, 'x'], shared.row], picked: [1, 2][0] },
      },
    },
  });`;
  assert.deepEqual(nuxtIn(text), {
    file: 'nuxt.config.ts',
    css: ['~/look/main.css', 'acme-ui/dark.css'],
    publicConfig: {
      club: 'Fern [north] {1}',
      since: 1987,
      rate: -0.5,
      open: true,
      closes: null,
      plots: { rows: [1, [2, 'x']] },
    },
  });
  assert.deepEqual(nuxtIn("export default { css: ['a.css'] };", 'nuxt.config.js')?.css, ['a.css']);
  assert.deepEqual(nuxtIn(''), { file: 'nuxt.config.ts', css: [], publicConfig: {} });
});

test("another tool's configuration says nothing of Nuxt's", () => {
  const text = "export default { css: ['a.css'], runtimeConfig: { public: { club: 'Fern' } } };";
  assert.equal(nuxtIn(text, 'vite.config.ts'), undefined);
});

test('of the file on disk only a target that is there, and is no package, counts', () => {
  const project = tempDir('kitvas-build-config-');
  mkdirSync(join(project, 'src'));
  mkdirSync(join(project, 'node_modules', 'some-lib'), { recursive: true });
  writeFileSync(
    join(project, 'vite.config.js'),
    `export default { resolve: { alias: {
      '@': '/src',
      gone: './gone',
      'some-lib': 'some-lib/dist/full.js',
      one: './node_modules/some-lib',
    } } };\n`,
  );
  // A test runner's names stand for doubles, not for what the project runs.
  writeFileSync(join(project, 'vitest.config.js'), "export default { alias: { fake: 'src' } };\n");
  const home = project.split('\\').join('/');
  assert.deepEqual(readProjectResolve(project, undefined).paths, {
    '@': [`${home}/src`],
    '@/*': [`${home}/src/*`],
  });
});
