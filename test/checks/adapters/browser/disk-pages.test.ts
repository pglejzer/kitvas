// A check's pages stand at a made-up address the browser answers from the disk: they read the rules
// of the sheets they link, as the studio's pages do over http, load what those sheets name and get
// their address's query. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/index.ts';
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

/** Each thing the page's script read, as an element id the inspect reads back. */
const READ = [
  'const mark = (text) => {',
  "  const element = document.createElement('i');",
  '  element.dataset.ks = text;',
  '  document.body.append(element);',
  '};',
  'try {',
  "  mark('rules-' + document.styleSheets[0].cssRules.length);",
  '} catch {',
  "  mark('rules-refused');",
  '}',
  "mark('query-' + new URLSearchParams(location.search).get('state'));",
  'const status = (url) => {',
  '  const request = new XMLHttpRequest();',
  "  request.open('GET', url, false);",
  '  request.send();',
  '  return request.status;',
  '};',
  "mark('inside-' + status('../js/read.js'));",
  "mark('outside-' + status('../../outside.txt'));",
  '',
].join('\n');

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
  put('js/read.js', READ);
  // Beside the build folder the page stands in: a page that can reach the network never reads it.
  writeFileSync(join(dir, '..', 'outside.txt'), 'private');
  const page = put(
    'page/index.html',
    [
      '<!doctype html><html><head><meta charset="utf-8">',
      '<link rel="stylesheet" href="../css/index.css"></head>',
      '<body><div id="root"><img src="../img/gone.png" alt=""></div>',
      '<script src="../js/read.js"></script></body></html>',
    ].join(''),
  );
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
  assert.deepEqual(report, { state: 'returned', value: 'rules-1' });
});
