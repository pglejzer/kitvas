import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ComponentType } from 'react';
import { loadDep, PLUGIN_ROOT } from '../../../../src/shared/index.ts';

// The consent window, bundled from its source and drawn by React's server renderer.
const ROOTS = [PLUGIN_ROOT];
const esbuild = await loadDep<typeof import('esbuild')>('esbuild', ROOTS);
const React = await loadDep<typeof import('react')>('react', ROOTS);
const jsxRuntime = await loadDep<typeof import('react/jsx-runtime')>('react/jsx-runtime', ROOTS);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  ROOTS,
);

type Props = Record<string, unknown>;

const kitDir = join(PLUGIN_ROOT, 'kits', 'kitvas-ui');
const built = await esbuild.build({
  stdin: {
    contents: "export { Consent } from './tsx/overlay/Consent/Consent.tsx';",
    resolveDir: kitDir,
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'cjs',
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime'],
  logLevel: 'silent',
});
const box = { exports: {} as Record<'Consent', ComponentType<Props>> };
new Function('module', 'exports', 'require', built.outputFiles[0]?.text ?? '')(
  box,
  box.exports,
  (id: string) => (id === 'react' ? React : jsxRuntime),
);
const { Consent } = box.exports;

const html = (props: Props): string => renderToStaticMarkup(React.createElement(Consent, props));

const consent = {
  open: true,
  title: 'Your cookies',
  children: 'We keep a few.',
  allowed: [],
  onAnswer: () => {},
  groups: [
    { id: 'basket', name: 'Basket', text: 'Keeps the basket.', use: 'always' },
    {
      id: 'counts',
      name: 'Counts',
      text: 'Counts visits.',
      use: 'choice',
      cookies: [{ name: 'visit', time: 'Kept a year', about: 'Knows a visitor again.' }],
    },
    { id: 'ads', name: 'Adverts', text: 'There are none.', use: 'none' },
  ],
};

test('the window of Consent is a dialog named by its title, with its three answers and the X', () => {
  const markup = html(consent);
  const id = /role="dialog" aria-labelledby="([^"]+)"/.exec(markup)?.[1];
  assert.ok(id);
  assert.ok(markup.includes(`<p id="${id}" class="kit-consent__title">Your cookies</p>`));
  assert.ok(markup.includes('aria-label="Close"'));
  for (const label of ['Customize', 'Reject all', 'Accept all']) {
    assert.ok(markup.includes(`>${label}</button>`), label);
  }
});

test('the window of Consent is hidden when it is not open', () => {
  const window = (open: boolean) =>
    /<div role="dialog"[^>]*>/.exec(html({ ...consent, open }))?.[0];
  assert.ok(window(false)?.includes('hidden=""'));
  assert.ok(!window(true)?.includes('hidden=""'));
});

test('the row of a group of Consent has a switch, the always-on words, or says that it has no cookies', () => {
  const rows = html(consent).split('class="kit-consent__group"').slice(1);
  assert.equal(rows.length, 3);
  const [always = '', choice = '', none = ''] = rows;
  assert.ok(always.includes('Always on') && !always.includes('role="switch"'));
  assert.ok(choice.includes('role="switch"') && !choice.includes('Always on'));
  assert.ok(!none.split('kit-consent__actions')[0]?.includes('role="switch"'));
  assert.ok(!none.includes('Always on'));
  assert.ok(none.includes('<span class="kit-consent__use">No cookies</span>'));
  assert.ok(!`${always}${choice}`.includes('No cookies'));
});

test('a group of Consent lists its cookies by name, time and use', () => {
  const [, choice = '', none = ''] = html(consent).split('class="kit-consent__group"').slice(1);
  assert.match(
    choice,
    /<dt[^>]*>visit<\/dt><dd[^>]*>Kept a year<\/dd><dd[^>]*>Knows a visitor again\.<\/dd>/,
  );
  assert.ok(!none.includes('<dl'));
});

test('the catalog lists the props of Consent', () => {
  const { components } = JSON.parse(readFileSync(join(kitDir, 'kit.json'), 'utf8')) as {
    components: { name: string; props: { name: string }[] }[];
  };
  const entry = components.find((found) => found.name === 'Consent');
  assert.deepEqual(
    entry?.props.map((prop) => prop.name),
    [
      'open',
      'title',
      'children',
      'groups',
      'allowed',
      'onAnswer',
      'settingsTitle',
      'settingsText',
      'acceptLabel',
      'rejectLabel',
      'customizeLabel',
      'saveLabel',
      'alwaysLabel',
      'noneLabel',
      'closeLabel',
    ],
  );
});
