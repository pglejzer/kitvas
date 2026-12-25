// A check's pages stand at a made-up address the browser answers from the disk: they read the rules
// of the sheets they link, as the studio's pages do over http, load what those sheets name and get
// their address's query. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { PLUGIN_ROOT, pageAddress } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;

let session: BrowserSession | undefined;
// A space and a letter outside ASCII, so the address carries encoded characters.
const dir = join(tempDir('kitvas-disk-'), 'a b ł');

before(async () => {
  session = await openSession();
});

after(async () => {
  await session?.close();
});

/** Writes `text` at `rel` under the fixture folder. */
function put(rel: string, text: string): string {
  const file = join(dir, ...rel.split('/'));
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
  return file;
}

/** A font file of the built-in kit, under a name of the fixture: only its bytes matter. */
function putFont(rel: string): void {
  const fonts = join(PLUGIN_ROOT, 'kits', 'kitvas-ui', 'fonts');
  const font = readdirSync(fonts).find((name) => name.endsWith('.woff2'));
  assert.ok(font);
  const file = join(dir, ...rel.split('/'));
  mkdirSync(join(file, '..'), { recursive: true });
  copyFileSync(join(fonts, font), file);
}

/**
 * In the page's script: `mark` leaves an element id the inspect reads back, `ask` gets a file at
 * once and `status` gives its status.
 */
const HELPERS = [
  'const mark = (text) => {',
  "  const element = document.createElement('i');",
  '  element.dataset.ks = text;',
  '  document.body.append(element);',
  '};',
  'const ask = (url) => {',
  '  const request = new XMLHttpRequest();',
  "  request.open('GET', url, false);",
  '  request.send();',
  '  return request;',
  '};',
  'const status = (url) => ask(url).status;',
];

/** Each thing the page's script read, as an element id the inspect reads back. */
const READ = [
  ...HELPERS,
  'try {',
  "  mark('rules-' + document.styleSheets[0].cssRules.length);",
  '} catch {',
  "  mark('rules-refused');",
  '}',
  "mark('query-' + new URLSearchParams(location.search).get('state'));",
  "mark('inside-' + status('../js/read.js'));",
  "mark('outside-' + status('../../outside.txt'));",
];

/**
 * A built page of the build folder `build` (`''` or `<folder>/`): its `html/index.html` links
 * `../css/index.css`, shows an image it does not have and runs `script` as `../js/read.js`.
 */
function putPage(build: string, script: string[]): string {
  put(`${build}js/read.js`, [...script, ''].join('\n'));
  return put(
    `${build}html/index.html`,
    [
      '<!doctype html><html><head><meta charset="utf-8">',
      '<link rel="stylesheet" href="../css/index.css"></head>',
      '<body><div id="root"><img src="../img/gone.png" alt=""></div>',
      '<script src="../js/read.js"></script></body></html>',
    ].join(''),
  );
}

// Failed while pages opened from file addresses: reading the linked sheet's rules threw.
test('a page reads its linked sheet, loads the font it names and gets its query', {
  timeout: TEST_MS,
}, async (t) => {
  if (session?.inspect === undefined) return t.skip(NO_BROWSER);
  put(
    'css/index.css',
    '@font-face { font-family: "Probe Face"; src: url("../fonts/probe.woff2") format("woff2"); }\n',
  );
  putFont('fonts/probe.woff2');
  // Beside the build folder the page stands in: a page that can reach the network never reads it.
  writeFileSync(join(dir, '..', 'outside.txt'), 'private');
  const page = putPage('', READ);
  const report = await session.inspect({
    page,
    search: '?state=open',
    width: 800,
    height: 600,
    vars: [],
    fonts: ['Probe Face'],
  });
  // The browser's own lines for the files it did not get are the only errors.
  assert.deepEqual(
    report.errors.filter((error) => !error.startsWith('Failed to load resource')),
    [],
  );
  assert.deepEqual([...report.marks].sort(), [
    'inside-200',
    'outside-404',
    'query-open',
    'rules-1',
  ]);
  assert.deepEqual(report.fonts, { 'Probe Face': true });
  // A file it did not get is a failed request, as it was from a file address.
  assert.deepEqual(
    report.failed.map((line) => /\/(img\/gone\.png|outside\.txt) \(/.exec(line)?.[1]).sort(),
    ['img/gone.png', 'outside.txt'],
  );
});

test('a request the page itself gave up is no failed request', { timeout: TEST_MS }, async (t) => {
  if (session?.inspect === undefined) return t.skip(NO_BROWSER);
  // Too large to come in whole while nobody reads it, so it is still coming when the page stops it.
  put('left/img/large.bin', 'x'.repeat(8_000_000));
  put('left/css/index.css', '');
  const page = putPage('left/', [
    ...HELPERS,
    'const stop = new AbortController();',
    "fetch('../img/large.bin', { signal: stop.signal }).then(() => {",
    '  stop.abort();',
    "  mark('stopped');",
    '});',
  ]);
  const size = { width: 800, height: 600 };
  const report = await session.inspect({ page, search: '', ...size, vars: [], fonts: [] });
  assert.deepEqual([...report.marks], ['stopped']);
  assert.deepEqual(
    report.failed.map((line) => /\/img\/(\S+) \(/.exec(line)?.[1]),
    ['gone.png'],
  );
});

// Failed while the package's run stood at a file address: its linked sheet's rules threw.
test("the package's run, offline, reads a sheet it links from its folder", {
  timeout: TEST_MS,
}, async (t) => {
  if (session?.run === undefined) return t.skip(NO_BROWSER);
  put('run/sheet.css', '.probe { color: red; }\n');
  const script = [
    'globalThis.probe = () => new Promise((resolve) => {',
    "  const link = document.createElement('link');",
    "  link.rel = 'stylesheet';",
    "  link.href = 'sheet.css';",
    '  link.onload = () => {',
    '    try {',
    "      resolve('rules-' + link.sheet.cssRules.length);",
    '    } catch {',
    "      resolve('rules-refused');",
    '    }',
    '  };',
    "  link.onerror = () => resolve('missing');",
    '  document.head.append(link);',
    '});',
  ].join('\n');
  const report = await session.run({
    dir: join(dir, 'run'),
    css: [],
    script,
    call: 'probe',
    input: null,
    timeoutMs: 30_000,
  });
  assert.deepEqual(report, { state: 'returned', errors: [], value: 'rules-1' });
});

/** What the page's script read of its sheet: answered by the page server, which a route is not. */
const READ_SHEET = [
  "const sheet = ask('../css/index.css');",
  "mark('sheet-' + sheet.status);",
  "mark('cache-' + sheet.getResponseHeader('cache-control'));",
  "mark('etag-' + (sheet.getResponseHeader('etag') !== null));",
];

// Slow while the browser's routing answered every page: each file came as a body over the
// browser's protocol, and a context with a route keeps no cache.
test('a session kitvas launches answers a page from its page server', {
  timeout: TEST_MS,
}, async (t) => {
  if (session?.inspect === undefined) return t.skip(NO_BROWSER);
  put('served/css/index.css', '.served { color: red; }\n');
  // In the folder around the build folder: the page never reads it.
  put('outside.txt', 'private');
  const page = putPage('served/', [
    ...HELPERS,
    ...READ_SHEET,
    "mark('outside-' + status('../../outside.txt'));",
  ]);
  const report = await session.inspect({
    page,
    search: '?example=A.1',
    width: 800,
    height: 600,
    vars: [],
    fonts: [],
  });
  assert.deepEqual([...report.marks].sort(), [
    'cache-no-cache',
    'etag-true',
    'outside-404',
    'sheet-200',
  ]);
  // A file it did not get is still a failed request.
  assert.deepEqual(
    report.failed.map((line) => /\/(img\/gone\.png|outside\.txt) \(/.exec(line)?.[1]).sort(),
    ['img/gone.png', 'outside.txt'],
  );
});

// Failed under the page server: the browser asked for `/favicon.ico` by itself after the first
// use's reads, and its 404, a console error, landed in the next use of the kept page.
test('a kept page reports no error for the icon a page does not name', {
  timeout: TEST_MS,
}, async (t) => {
  if (session?.inspect === undefined) return t.skip(NO_BROWSER);
  // A build folder of its own, so the first use opens a new context. The example is marked shown
  // at once, so the first use ends right after load and its page is kept for the second.
  const page = put(
    'iconless/html/index.html',
    [
      '<!doctype html><html><head><meta charset="utf-8"></head><body><p>No icon</p>',
      '<script>document.documentElement.dataset.example = "shown";</script></body></html>',
    ].join(''),
  );
  const asked = { page, search: '?example=A.1', width: 800, height: 600, vars: [], fonts: [] };
  const first = await session.inspect(asked);
  const second = await session.inspect({ ...asked, search: '?example=A.2' });
  for (const [use, report] of [
    ['first', first],
    ['second', second],
  ] as const) {
    assert.deepEqual(
      { use, example: report.example, errors: report.errors, failed: report.failed },
      { use, example: 'shown', errors: [], failed: [] },
    );
  }
});

test('pages of two build folders, open at once, each get only their own files', {
  timeout: TEST_MS,
}, async (t) => {
  const inspect = session?.inspect;
  if (inspect === undefined) return t.skip(NO_BROWSER);
  /** The page of `build`, which asks for the sheet of `other` by its page address too. */
  const pageOf = (build: string, other: string): string => {
    put(`${build}/css/index.css`, `.${build} {}\n`);
    const theirs = pageAddress(join(dir, other, 'css', 'index.css'));
    return putPage(`${build}/`, [
      ...HELPERS,
      ...READ_SHEET,
      `mark('other-' + status(${JSON.stringify(theirs)}));`,
    ]);
  };
  const pages = [pageOf('one', 'two'), pageOf('two', 'one')];
  const reports = await Promise.all(
    pages.map((page) =>
      inspect({ page, search: '?example=A.1', width: 800, height: 600, vars: [], fonts: [] }),
    ),
  );
  for (const report of reports) {
    assert.deepEqual([...report.marks].sort(), [
      'cache-no-cache',
      'etag-true',
      'other-404',
      'sheet-200',
    ]);
  }
});
