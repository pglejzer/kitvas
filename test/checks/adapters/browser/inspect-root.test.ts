// `inspectPage` asked for the custom properties the page's root holds (`Inspect.root`), on one page
// for each way a package puts them there: a static sheet, layers with bare colour channels, a sheet
// its code writes, a class its components carry; and for the colours it paints. The packages are invented. Skips without a browser.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { keepPages } from '../../../../src/checks/adapters/browser/kept-pages.ts';
import { CANDIDATES } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import { inspectPage } from '../../../../src/checks/adapters/browser/playwright-inspect.ts';
import type { Inspect, InspectReport } from '../../../../src/checks/ports/browser.ts';
import { loadDep, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { NO_BROWSER } from '../site.ts';

const TEST_MS = 120_000;

type Playwright = typeof import('playwright-core');
type PlaywrightBrowser = import('playwright-core').Browser;

let browser: PlaywrightBrowser | undefined;

before(async () => {
  const { chromium } = await loadDep<Playwright>('playwright-core', [PLUGIN_ROOT]);
  for (const { channel } of CANDIDATES) {
    try {
      browser = await chromium.launch(channel ? { channel, headless: true } : { headless: true });
      return;
    } catch {
      // Not on this machine: try the next one.
    }
  }
});

after(async () => {
  await browser?.close();
});

/** What the root of a page with `head` holds and the page paints, asked for unless `asked` says otherwise. */
async function lookAt(head: string, asked = true, using = browser): Promise<InspectReport> {
  const page = join(tempDir('kitvas-inspect-root-'), 'example.html');
  writeFileSync(
    page,
    `<!doctype html><html data-example="shown"><head>${head}</head><body><div id="root"><p class="card">Card words</p></div></body></html>`,
  );
  const look: Inspect = {
    page,
    search: '?example=Card.1',
    width: 1280,
    height: 800,
    vars: ['--row-gutter'],
    fonts: [],
    ...(asked ? { root: true } : {}),
  };
  return inspectPage(using as PlaywrightBrowser, keepPages(), look, '');
}

const rootOf = async (head: string, asked = true): Promise<InspectReport['root']> =>
  (await lookAt(head, asked)).root;

test('a length below zero is read as it is', { timeout: TEST_MS }, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const { lengths } = await lookAt('<style>:root { --row-gutter: calc(12px / -2); }</style>');
  assert.equal(lengths['--row-gutter'], -6);
});

test('what the page paints: text, ground and border colours of what has a box, each once', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const head = `<style>
html { color: #010203; }
.card { color: #18a058; background: #efeff5; border: 1px solid #333639; }
.card::before { content: ''; color: #abcdef; }
</style>`;
  const { paints } = await lookAt(head);
  assert.deepEqual([...paints].sort(), [
    'rgb(1, 2, 3)',
    'rgb(239, 239, 245)',
    'rgb(24, 160, 88)',
    'rgb(51, 54, 57)',
    'rgba(0, 0, 0, 0)',
  ]);
  const hidden = await lookAt(`${head}<style>.card { display: none; }</style>`);
  assert.equal(hidden.paints.includes('rgb(24, 160, 88)'), false);
  assert.deepEqual((await lookAt(head, false)).paints, []);
});

const STATIC = `<style>
:root { --acme-blue: #0b57d0; --acme-primary: var(--acme-blue); --acme-lost: var(--acme-none); --kit-ink: #111111; }
html, .panel { --acme-gap: 8px; }
*, ::before { --acme-reset: 0px; }
.card { --acme-card-pad: 4px; color: var(--acme-primary); }
.card { & { --acme-nested: 1px; } }
.absent { --acme-night: #000000; }
</style>`;

test('a static sheet: what a rule for the root alone declares, each var() resolved', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  // Left out: a property that computes to nothing, the kit's own names, a reset for every element,
  // a component's rule, one nested in it and a class nothing carries.
  assert.deepEqual(await rootOf(STATIC), [
    { name: '--acme-blue', value: '#0b57d0' },
    { name: '--acme-primary', value: '#0b57d0' },
    { name: '--acme-gap', value: '8px' },
  ]);
  assert.deepEqual(await rootOf(STATIC, false), []);
});

test('layers: a property some rule reads as channels comes back as the colour it makes', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const root = await rootOf(`<style>
@layer theme, parts;
@layer theme { @media all { :root { --acme-tone: 24, 103, 192; --acme-surface: 0 0% 100%; --acme-count: 3; } } }
@layer parts { .card { color: rgba(var(--acme-tone), 0.8); background: hsl(var(--acme-surface)); border-color: rgb(var(--acme-count)); } }
</style>`);
  assert.deepEqual(root, [
    { name: '--acme-tone', value: 'rgb(24, 103, 192)', valueOnly: true },
    { name: '--acme-surface', value: 'hsl(0 0% 100%)', valueOnly: true },
    // Read as channels and no colour: its own value.
    { name: '--acme-count', value: '3' },
  ]);
});

test('a sheet written at run time, by its text or rule by rule', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const root = await rootOf(`<script>
const sheet = document.createElement('style');
sheet.textContent = 'body { --acme-ink: #111111; }';
document.head.append(sheet);
sheet.sheet.insertRule(':root { --acme-round: 6px; }', 1);
</script>`);
  assert.deepEqual(root, [
    { name: '--acme-ink', value: '#111111' },
    { name: '--acme-round', value: '6px' },
  ]);
});

test('a theme on a class the components carry: its values, after what the root holds', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const root = await rootOf(`<style>
:where(.card) { --acme-ink: #111111; --acme-link: var(--acme-ink); --acme-gap: 9px; }
:root { --acme-gap: 8px; }
</style>`);
  assert.deepEqual(root, [
    { name: '--acme-gap', value: '8px' },
    { name: '--acme-ink', value: '#111111', valueOnly: true },
    { name: '--acme-link', value: '#111111', valueOnly: true },
  ]);
});

test('a value the browser calculates: a length in px, a shadow, a mixed colour, not one that depends on its place', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const root = await rootOf(`<style>
:root {
  --acme-scale: 1;
  --acme-gap: calc(0.625rem * var(--acme-scale));
  --acme-pull: calc(4px * -1);
  --acme-shadow: 0 calc(0.0625rem * 1) 3px rgba(0, 0, 0, 0.05);
  --acme-tint: color-mix(in srgb, #000000 50%, #ffffff);
  --acme-width: calc(100% - 8px);
  --acme-tracking: calc(0.02em * 1);
  --acme-count: calc(2 * 3);
}
</style>`);
  assert.deepEqual(root, [
    { name: '--acme-scale', value: '1' },
    { name: '--acme-gap', value: '10px' },
    { name: '--acme-pull', value: '-4px' },
    { name: '--acme-shadow', value: 'rgba(0, 0, 0, 0.05) 0px 1px 3px 0px' },
    { name: '--acme-tint', value: 'color(srgb 0.5 0.5 0.5)' },
    { name: '--acme-width', value: 'calc(100% - 8px)' },
    { name: '--acme-tracking', value: 'calc(0.02em * 1)' },
    { name: '--acme-count', value: 'calc(2 * 3)' },
  ]);
});

const schemesOf = async (css: string, script = ''): Promise<string[]> =>
  (await lookAt(`<style>${css}</style>${script}`)).schemes;

test('another colour scheme by an attribute or a class: what switches it, each once, in the order met', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const css = `
:root { --acme-ink: #111111; }
[data-acme-color-scheme="dark"] { --acme-ink: #eeeeee; }
.dark { --acme-ink: #eeeeee; }
html.dark, :root[data-theme='dark'] { --acme-ink: #eeeeee; }
.theme-dark { --acme-ink: #eeeeee; }
.acme-dark-mode body { --acme-ink: #eeeeee; }
.light, .card { --acme-ink: #222222; }`;
  assert.deepEqual(await schemesOf(css), [
    '[data-acme-color-scheme="dark"]',
    '.dark',
    '[data-theme="dark"]',
    '.theme-dark',
    '.acme-dark-mode',
    '.light',
  ]);
  assert.deepEqual((await lookAt(`<style>${css}</style>`, false)).schemes, []);
});

test('a colour scheme of the media query the page is not in, next to one of a class', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const css = `
:root { --acme-ink: #111111; }
@media (prefers-color-scheme: light) { :root { --acme-ink: #111111; } }
@media (prefers-color-scheme: dark) { :root { --acme-ink: #eeeeee; } }
.dark { --acme-ink: #eeeeee; }`;
  assert.deepEqual(await schemesOf(css), ['@media (prefers-color-scheme: dark)', '.dark']);
});

test('a light query that does not match, on a page shown dark', { timeout: TEST_MS }, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const real = browser;
  const dark = {
    newContext: (options) => real.newContext({ ...options, colorScheme: 'dark' }),
  } as PlaywrightBrowser;
  const head = `<style>
:root { --acme-ink: #eeeeee; }
@media (prefers-color-scheme: light) { :root { --acme-ink: #111111; } }
</style>`;
  assert.deepEqual((await lookAt(head, true, dark)).schemes, [
    '@media (prefers-color-scheme: light)',
  ]);
});

test('a rule is a scheme only when it gives a property the root holds another value', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const css = `
:root { --acme-gray: #111111; --acme-ink: var(--acme-gray); --acme-line: #111111; }
.btn-light { --acme-btn-ink: #222222; }
.table-dark { --acme-table-bg: #222222; }
.light { --acme-ink: #111111; }
.theme-light { --acme-line: var(--acme-gray); }
.dark { --acme-ink: #eeeeee; }`;
  assert.deepEqual(await schemesOf(css), ['.dark']);
});

test("a variant that changes far fewer properties than the app's scheme is no scheme", {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const six = (value: string): string =>
    ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => `--acme-${name}: ${value};`).join(' ');
  const css = `
:root { ${six('#111111')} }
.focus-ring-dark { --acme-a: #222222; }
.dark { ${six('#eeeeee')} }
.theme-dark { --acme-a: #eeeeee; }
.theme-dark { --acme-b: #eeeeee; }`;
  assert.deepEqual(await schemesOf(css), ['.dark', '.theme-dark']);
});

test('no other colour scheme: a component, no custom property, another word, the state the page is in', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const none = `
:root { --acme-ink: #111111; --kit-ink: #111111; }
.dark .card { --acme-ink: #eeeeee; }
.card.dark { --acme-ink: #eeeeee; }
.dark { color: #eeeeee; }
[data-theme="dark"] { --kit-ink: #eeeeee; }
.darken { --acme-ink: #000000; }
[data-x="darkroom"] { --acme-ink: #000000; }
@media (prefers-color-scheme: dark) { .card { --acme-ink: #eeeeee; } }
@media (min-width: 9999px) { :root { --acme-ink: #eeeeee; } }`;
  assert.deepEqual(await schemesOf(none), []);
  const inDark = `<script>document.documentElement.setAttribute('data-theme', 'dark');</script>`;
  const both = `
:root { --acme-ink: #111111; }
[data-theme="dark"] { --acme-ink: #eeeeee; }
[data-theme="light"] { --acme-ink: #111111; }`;
  assert.deepEqual(await schemesOf(both, inDark), ['[data-theme="light"]']);
});

// Failed while the probe stood under an element that draws only its own tree: nothing is computed
// for what stands there, so no colour and no width was read.
test('a variable is read as a colour and a width inside an element with its own tree', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const page = join(tempDir('kitvas-inspect-root-'), 'tree.html');
  writeFileSync(
    page,
    `<!doctype html><html data-example="shown"><head><style>:root { --acme-ink: #0054e9; --acme-gap: 1rem; }</style></head><body><div id="root"><acme-chip><template shadowrootmode="open"><b>Chip</b></template></acme-chip></div></body></html>`,
  );
  const vars = ['--acme-ink', '--acme-gap'];
  const look: Inspect = { page, search: '', width: 1280, height: 800, vars, fonts: [] };
  const { colors, lengths } = await inspectPage(browser, keepPages(), look, '');
  assert.deepEqual(colors, { '--acme-ink': '#0054e9', '--acme-gap': null });
  assert.equal(lengths['--acme-gap'], 16);
});
