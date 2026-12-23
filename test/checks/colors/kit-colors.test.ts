// `kitColors`: the colours a kit's own styles write, by colour and role, with the components whose
// examples each one reaches, and how a theme of the kit stands on every example. The disk is real;
// the styles, the bundler and the browser are fakes.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { type InspectReport, kitColors } from '../../../src/checks/index.ts';
import type { ColorSwap } from '../../../src/kit/index.ts';
import { createNodeBuildFs } from '../../../src/render/adapters/node-build-fs.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { copyKit, tinyKitJson } from '../../helpers/kit/kits.ts';
import { layeredStore, tempProject, writeText } from '../../kit/helpers/project-kit.ts';
import { fakeBrowser, fakeBundler } from '../verify/support.ts';

const CSS = `
.btn { color: #111; background: #fff; }
.btn:hover { background: white; }
.btn::before { background: #EEE; }
.card { background: #ffffff; }
.one { background: #fff; }
.two { background: #fff; }
.knob { background: #fff; }
.odd { background: rgb(1 2 3 / var(--o)); }
.even { background: rgb(1 2 3 / var(--o)); }
`;

/** The tiny kit with an example of Button and one of Icon, its styles `css`, in a new project. */
function setup(css: string, answers: Record<string, Partial<InspectReport>> = {}) {
  const root = copyKit('tiny');
  const json = tinyKitJson();
  const [, icon] = json.components as { examples?: unknown }[];
  if (icon) icon.examples = [{ title: 'Check', code: '<Icon name="check" />', imports: ['Icon'] }];
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json));
  const project = tempProject();
  const browser = fakeBrowser(answers);
  const deps = {
    kits: layeredStore(project, root),
    kitWriter: {
      readText: () => undefined,
      writeText: () => {},
      writeBytes: () => {},
      remove: () => {},
      writeAddition: () => {},
      exportFiles: () => {},
    },
    render: {
      bundler: fakeBundler(),
      styles: { compile: async () => ({ css, errors: [] }), dispose: async () => {} },
      fs: createNodeBuildFs(),
      runtimeFiles: [],
      utility: {
        build: async () => ({ css: '', unknown: [], errors: [], files: [] }),
        dispose: async () => {},
      },
    },
    browser,
    pages: 1,
    t: (key: string, params: Record<string, string | number> = {}) =>
      `${key} ${Object.values(params).join(' ')}`,
  };
  const add = (name: string, value: unknown): void =>
    writeText(join(project, '.kitvas', 'additions', 'tiny', name), JSON.stringify(value));
  const theme = (id: string, swaps?: ColorSwap[]): void => {
    add(`tokens.${id}.json`, {});
    if (swaps !== undefined) add(`colors.${id}.json`, { schemaVersion: 1, swaps });
  };
  return { browser, theme, run: (id?: string) => kitColors(deps, 'tiny', project, id) };
}

test('colours are grouped by colour and role, the most used first, with the components they reach', async () => {
  const { browser, run } = setup(CSS, {
    '?example=Button.1': { matched: ['.btn'] },
    '?example=Icon.1': { matched: ['.card'] },
  });
  assert.deepEqual(await run(), {
    id: 'tiny',
    colors: [
      {
        color: '#ffffff',
        role: 'ground',
        count: 6,
        selectors: ['.btn', '.btn:hover', '.card', '.one', '.two'],
        components: ['Button', 'Icon'],
      },
      { color: '#111111', role: 'text', count: 1, selectors: ['.btn'], components: ['Button'] },
      {
        color: '#eeeeee',
        role: 'ground',
        count: 1,
        selectors: ['.btn::before'],
        components: ['Button'],
      },
    ],
    unread: ['rgb(1 2 3 / var(--o))'],
  });
  assert.equal(browser.asked.length, 2);
  assert.deepEqual(browser.asked[0]?.matches, ['.btn', '.card', '.one', '.two', '.knob']);
  assert.equal(browser.asked[0]?.painted, undefined);
});

test('a selector is asked for without its states and pseudo-elements, its structure kept', async () => {
  const selectors = [
    '.a:not(:disabled):hover > .b::after',
    '.c :focus-visible',
    '.d:is(:hover, .on)',
    '.e:first-child:nth-child(2n)',
    '.hover\\:f:hover',
  ];
  const { browser, run } = setup(selectors.map((one) => `${one} { color: #111; }`).join('\n'));
  await run();
  assert.deepEqual(browser.asked[0]?.matches, [
    '.a > .b',
    '.c *',
    '.d:is(*, .on)',
    '.e:first-child:nth-child(2n)',
    '.hover\\:f',
  ]);
});

test('a theme gives each colour its new value and says what every example shows in it', async () => {
  const stay = { color: '#ffffff', role: 'ground' as const, element: 'div.card' };
  const faint = { element: 'p.faint', ratio: 1.4, text: 'Faint' };
  const { browser, theme, run } = setup(CSS, {
    '?example=Button.1': { matched: ['.btn'], stays: [stay, stay], images: 2 },
    '?example=Icon.1': { lowContrast: [faint] },
  });
  const unused: ColorSwap = { color: '#abcdef', role: 'text', value: '#fedcba' };
  theme('dark', [
    { color: '#ffffff', role: 'ground', value: '#161616' },
    { color: '#ffffff', role: 'ground', at: '.knob', value: '#ffffff' },
    unused,
  ]);
  const { colors, theme: judged } = await run('dark');
  assert.deepEqual(
    colors.map((one) => one.value),
    ['#161616', undefined, undefined],
  );
  assert.deepEqual(judged, {
    id: 'dark',
    unswapped: 2,
    unused: [unused],
    stays: [{ component: 'Button', ...stay }],
    images: ['Button'],
    lowContrast: [{ component: 'Icon', ...faint }],
  });
  assert.ok(browser.asked.every((one) => one.theme === 'dark'));
  // The knob keeps the old colour by its own swap, so it is never said to have stayed.
  assert.deepEqual(browser.asked[0]?.painted, [
    { color: '#ffffff', role: 'ground', except: '.knob' },
    { color: '#abcdef', role: 'text' },
  ]);
});

test('a colour the theme also gives in the same role is not asked for', async () => {
  const { browser, theme, run } = setup('.a { color: #111; background: #fff; }');
  theme('dark', [
    { color: '#ffffff', role: 'ground', value: '#111111' },
    { color: '#111111', role: 'ground', value: '#ffffff' },
    { color: '#111111', role: 'text', value: '#ffffff' },
  ]);
  await run('dark');
  assert.deepEqual(browser.asked[0]?.painted, [{ color: '#111111', role: 'text' }]);
});

test('a theme with no colours file is judged all the same', async () => {
  const { browser, theme, run } = setup(CSS, { '?example=Icon.1': { images: 1 } });
  theme('dusk');
  const { theme: judged } = await run('dusk');
  assert.equal(judged?.unswapped, 3);
  assert.deepEqual(judged?.images, ['Icon']);
  assert.deepEqual(browser.asked[0]?.painted, []);
});

test('a kit whose styles write no colour answers none, and no browser opens', async () => {
  const { browser, run } = setup('.a { margin: 0; }');
  assert.deepEqual(await run(), { id: 'tiny', colors: [], unread: [] });
  assert.equal(browser.opened, 0);
});

test('a theme the kit lacks is a usage error that names the themes', async () => {
  const { browser, theme, run } = setup(CSS);
  theme('dark');
  await assert.rejects(
    run('night'),
    (error) =>
      error instanceof KitvasError &&
      error.code === 'USAGE' &&
      String(error.params.detail).includes('default, dark'),
  );
  assert.equal(browser.opened, 0);
});
