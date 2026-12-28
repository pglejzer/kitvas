// `InspectReport.unresolved`: how many distinct custom properties the style rules that match the
// example's first marked element read with `var(--x)` and no fallback, that compute to nothing on
// it; with the page's lightness, whether it shows anything and its visible text. The pages are
// written here. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { BrowserSession, InspectReport } from '../../../../src/checks/ports/browser.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;

let session: BrowserSession | undefined;

before(async () => {
  session = await openSession();
});

after(async () => {
  await session?.close();
});

/** The report of a page with this style text and this body in its root; undefined with no browser. */
async function reportOf(css: string, body: string): Promise<InspectReport | undefined> {
  const look = session?.inspect?.bind(session);
  if (look === undefined) return undefined;
  const page = join(tempDir('kitvas-inspect-'), 'page.html');
  writeFileSync(
    page,
    `<!doctype html><html><head><style>${css}</style></head><body><div id="root">${body}</div></body></html>`,
  );
  return look({
    page,
    search: '?example=Fold.1',
    width: 1280,
    height: 800,
    vars: [],
    fonts: [],
  });
}

/** The unresolved count of a page with this style text and this body, read at the example's marks. */
async function unresolvedOf(css: string, body: string): Promise<number | undefined> {
  const report = await reportOf(css, body);
  if (report === undefined) return undefined;
  // Undefined is kept for "no browser" alone: a report without the count fails here.
  assert.equal(typeof report.unresolved, 'number');
  return report.unresolved;
}

test('a name read with no fallback that nothing sets counts once, however often it is read', {
  timeout: TEST_MS,
}, async (t) => {
  const css = [
    ':root { --k-set: red; }',
    '.a { color: var(--k-set); border-color: var(--k-gone); margin: var(--k-gone); }',
    '.b { padding: var(--k-also-gone); }',
  ].join('\n');
  // The element has both classes, so each rule reads on it.
  const body = '<div class="a b" data-ks="Fold.1:Fold">x</div>';
  const count = await unresolvedOf(css, body);
  if (count === undefined) return t.skip(NO_BROWSER);
  assert.equal(count, 2);
  // Twin: every name set, nothing unresolved.
  assert.equal(
    await unresolvedOf(`:root { --k-set: red; --k-gone: 1px; --k-also-gone: 2px; }\n${css}`, body),
    0,
  );
});

test('a read with a fallback is no unresolved name', { timeout: TEST_MS }, async (t) => {
  const css = '.a { color: var(--k-gone, blue); margin: var(--k-other, var(--k-third, 1px)); }';
  const count = await unresolvedOf(css, '<div class="a" data-ks="Fold.1:Fold">x</div>');
  if (count === undefined) return t.skip(NO_BROWSER);
  assert.equal(count, 0);
});

test('a name set only under a scope counts on an element outside it and not inside it', {
  timeout: TEST_MS,
}, async (t) => {
  const css = '.themed { --k-fg: red; }\n.a { color: var(--k-fg); }';
  const inside = await unresolvedOf(
    css,
    '<div class="themed"><div class="a" data-ks="Fold.1:Fold">x</div></div>',
  );
  if (inside === undefined) return t.skip(NO_BROWSER);
  assert.equal(inside, 0);
  assert.equal(await unresolvedOf(css, '<div class="a" data-ks="Fold.1:Fold">x</div>'), 1);
});

test('the first marked element is the one read, not the page', { timeout: TEST_MS }, async (t) => {
  const css = '.themed { --k-fg: red; }\n.a { color: var(--k-fg); }';
  const count = await unresolvedOf(
    css,
    [
      '<div class="a">before any mark</div>',
      '<div class="themed"><div class="a" data-ks="Fold.1:Fold">x</div></div>',
    ].join(''),
  );
  if (count === undefined) return t.skip(NO_BROWSER);
  assert.equal(count, 0);
});

test('a name read by a rule that does not match the marked element is not counted', {
  timeout: TEST_MS,
}, async (t) => {
  const css = '.a { color: var(--k-mine); }\n.other { color: var(--k-theirs); }';
  const count = await unresolvedOf(css, '<div class="a" data-ks="Fold.1:Fold">x</div>');
  if (count === undefined) return t.skip(NO_BROWSER);
  assert.equal(count, 1);
});

test('a matching rule inside a grouping rule counts', { timeout: TEST_MS }, async (t) => {
  const css =
    '@media all { .a { color: var(--k-gone); } }\n@media all { .other { margin: var(--k-x); } }';
  const count = await unresolvedOf(css, '<div class="a" data-ks="Fold.1:Fold">x</div>');
  if (count === undefined) return t.skip(NO_BROWSER);
  assert.equal(count, 1);
});

test("a rule for the element's pseudo-element counts", { timeout: TEST_MS }, async (t) => {
  const css = '.a::before { content: "x"; color: var(--k-gone); }';
  const count = await unresolvedOf(css, '<div class="a" data-ks="Fold.1:Fold">x</div>');
  if (count === undefined) return t.skip(NO_BROWSER);
  assert.equal(count, 1);
});

/** The lightness of a page with this style text and this body, read at the example's marks. */
async function lightnessOf(css: string, body: string): Promise<number | undefined> {
  const report = await reportOf(css, body);
  if (report === undefined) return undefined;
  assert.equal(typeof report.lightness, 'number');
  return report.lightness;
}

test('a dark opaque background on an ancestor of the first marked element gives a low lightness', {
  timeout: TEST_MS,
}, async (t) => {
  const value = await lightnessOf(
    '.dark { background-color: rgb(10, 10, 20); }',
    '<div class="dark"><div data-ks="Fold.1:Fold">x</div></div>',
  );
  if (value === undefined) return t.skip(NO_BROWSER);
  assert.ok(value < 0.1, `lightness ${value}`);
});

test('a background written in oklch is read as the colour it is, dark or light', {
  timeout: TEST_MS,
}, async (t) => {
  const body = '<div class="bg"><div data-ks="Fold.1:Fold">x</div></div>';
  const dark = await lightnessOf('.bg { background-color: oklch(0.2 0.02 260); }', body);
  if (dark === undefined) return t.skip(NO_BROWSER);
  assert.ok(dark < 0.1, `dark ${dark}`);
  const light = await lightnessOf('.bg { background-color: oklch(0.95 0.01 90); }', body);
  assert.ok(light !== undefined && light > 0.8, `light ${light}`);
});

test('a page with no opaque background anywhere gives a lightness of 1', {
  timeout: TEST_MS,
}, async (t) => {
  const value = await lightnessOf(
    '.a { background-color: rgba(0, 0, 0, 0.5); }',
    '<div class="a" data-ks="Fold.1:Fold">x</div>',
  );
  if (value === undefined) return t.skip(NO_BROWSER);
  assert.equal(value, 1);
});

// `InspectReport.content`: the page shows text, or an element under the body with a box.

test('a page that draws nothing has no content; one that shows only text, or only a box, has', {
  timeout: TEST_MS,
}, async (t) => {
  // A closed overlay: its element is hidden, the root holds nothing with a box.
  const closed = await reportOf('', '<div data-ks="Fold.1:Fold" hidden><p>Fold words</p></div>');
  if (closed === undefined) return t.skip(NO_BROWSER);
  assert.equal(closed.content, false);
  // A component with no element of its own, showing its children's words.
  assert.equal((await reportOf('', 'Fold words'))?.content, true);
  // A portal's words, put straight into the body with no element of their own.
  assert.equal((await reportOf('', '</div>Fold words<div>'))?.content, true);
  // Style text draws nothing.
  assert.equal((await reportOf('', '<style>.fold { color: red; }</style>'))?.content, false);
  // An empty element in a line: the line gives the root a height, the element has no width.
  const line = '.line { display: inline-flex; }';
  assert.equal(
    (await reportOf(line, '<div class="line" data-ks="Fold.1:Fold"></div>'))?.content,
    false,
  );
  // An empty box with a size.
  const box = '.box { width: 10px; height: 10px; }';
  assert.equal(
    (await reportOf(box, '<div class="box" data-ks="Fold.1:Fold"></div>'))?.content,
    true,
  );
});

// `InspectReport.text`: the page's visible text, each shown text node's own data in document order,
// joined by a space, whitespace collapsed, at most 2000 characters.

test('the text holds the shown text nodes in document order, joined and with whitespace collapsed', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await reportOf(
    '',
    '<p>First   fold</p>\n  <div><span>Second</span><b>\n fold </b></div><p>Third fold</p>',
  );
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(report.text, 'First fold Second fold Third fold');
  // A portal's words, straight in the body, count as any shown text.
  assert.equal(
    (await reportOf('', '<p>Inner fold</p></div>Portal fold<div>'))?.text,
    'Inner fold Portal fold',
  );
});

test("a hidden node's text is left out, and a closed overlay shows no text", {
  timeout: TEST_MS,
}, async (t) => {
  const report = await reportOf(
    '.gone { display: none; }',
    '<p>Shown fold</p><p hidden>Hidden fold</p><span class="gone">Gone fold</span>',
  );
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(report.text, 'Shown fold');
  const closed = await reportOf('', '<div data-ks="Fold.1:Fold" hidden><p>Fold words</p></div>');
  assert.equal(closed?.text, '');
  // Style text is no shown text.
  assert.equal((await reportOf('', '<style>.fold { color: red; }</style>'))?.text, '');
});

test('the text is each node as written, not as styled: no text-transform', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await reportOf(
    '.loud { text-transform: uppercase; } .small { text-transform: lowercase; }',
    '<p class="loud">Quiet fold</p><p class="small">Mixed Fold</p>',
  );
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(report.text, 'Quiet fold Mixed Fold');
});

test('the text stops at 2000 characters', { timeout: TEST_MS }, async (t) => {
  const report = await reportOf(
    '.long { overflow-wrap: anywhere; }',
    `<p class="long">${'x'.repeat(2500)}</p>`,
  );
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(report.text, 'x'.repeat(2000));
});
