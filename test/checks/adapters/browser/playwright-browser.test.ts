// A visit in a real browser, as `playwright-browser.ts` reads it: axe's own reason for a contrast
// it could not decide, focus guards among axe's nodes, the usage read after the page's controls
// were used, and the uses that run only when the visit asks for them. The pages are in
// test/fixtures/checks/ (read its README). Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { PageFacts } from '../../../../src/checks/domain/page/facts.ts';
import type { PageReport } from '../../../../src/checks/domain/page/page.ts';
import type { BrowserSession, Pass } from '../../../../src/checks/ports/browser.ts';
import { CLASS_PROBE, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { decodePng, encodePng } from '../png.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;
const PAGES = join(PLUGIN_ROOT, 'test', 'fixtures', 'checks');

let session: BrowserSession | undefined;

before(async () => {
  session = await openSession();
});

after(async () => {
  await session?.close();
});

/** One visit of a fixture page at 1280 × 900, where the uses run; undefined without a browser. */
async function visit(file: string, passes: Pass[] = []): Promise<PageReport | undefined> {
  if (session === undefined) return undefined;
  return session.visit({
    page: join(PAGES, file),
    state: 'filled',
    width: 1280,
    height: 900,
    screenshot: null,
    card: null,
    passes,
    options: {},
  });
}

function factsOf(report: PageReport): PageFacts {
  assert.ok(report.facts, `no facts: ${JSON.stringify(report.pageErrors)}`);
  return report.facts;
}

/** The walk's index of the node with this id attribute. */
function indexOf(facts: PageFacts, id: string): number {
  const index = facts.nodes.findIndex((node) => node.domId === id);
  assert.notEqual(index, -1, `no node #${id}`);
  return index;
}

test('the unsure read keeps axe reason: a symbol on a flat ground, text over a gradient', {
  timeout: TEST_MS,
}, async (t) => {
  const symbols = await visit('axe-read.html');
  if (symbols === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(symbols);
  const reasons = new Map(symbols.contrastUnsure.map((entry) => [entry.node, entry.reason]));
  // axe does not measure "←" and "→": its reason is the symbol, not the ground.
  assert.equal(reasons.get(indexOf(facts, 'back')), 'nonBmp');
  assert.equal(reasons.get(indexOf(facts, 'next')), 'nonBmp');
  const gradient = await visit('unsure.html');
  assert.deepEqual(
    gradient?.contrastUnsure.map((entry) => entry.reason),
    ['bgGradient'],
  );
});

test('a focus guard among axe nodes is marked; a real control in a hidden region is not', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('axe-read.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const hidden = report.violations.find((violation) => violation.id === 'aria-hidden-focus');
  assert.ok(hidden, 'axe reports aria-hidden-focus');
  const guards = Object.fromEntries(hidden.nodes.map((node) => [node.element ?? '', node.guard]));
  assert.deepEqual(guards, {
    // Empty, aria-hidden, a tabindex and no box: one inline with no width, one fixed at 1 × 1.
    'sections/Toolbar:i': true,
    'sections/Tabs:i': true,
    // aria-hidden over a button with a label and a box.
    'sections/Panel:div': false,
  });
});

test('the usage is read after the uses: a component only a control shows is in it', {
  timeout: TEST_MS,
}, async (t) => {
  const used = await visit('usage.html', ['press']);
  if (used === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(used.usage.map((record) => record.id).sort(), [
    'sections/Hero:Card',
    'sections/Hero:Drawer',
  ]);
  // With nothing used the drawer is never drawn.
  const still = await visit('usage.html');
  assert.deepEqual(
    still?.usage.map((record) => record.id),
    ['sections/Hero:Card'],
  );
});

test('a usage record names the props its marked element takes as rest', {
  timeout: TEST_MS,
}, async (t) => {
  const used = await visit('usage.html', ['press']);
  if (used === undefined) return t.skip(NO_BROWSER);
  const restOf = (id: string) => used.usage.find((record) => record.id === id)?.rest ?? [];
  // The element takes the handler, the tab index and the drag flag; it has no `bogus`.
  assert.deepEqual(restOf('sections/Hero:Card'), ['onClick', 'tabIndex', 'draggable']);
  // The drawer's element takes none of its props; it was read after a press, the second read.
  assert.deepEqual(restOf('sections/Hero:Drawer'), []);
});

test('a use that leaves the page keeps the usage read before it', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('press-leave.html', ['press', 'forms', 'views']);
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(factsOf(report).pressLeft?.name, 'Install');
  // The page it went to has no usage at all: it must not stand for the draft's.
  assert.deepEqual(
    report.usage.map((record) => record.id),
    ['sections/Top:Button'],
  );
});

const VARS = [
  '--c-hex',
  '--c-rgb',
  '--c-short',
  '--c-lch',
  '--c-lch-a',
  '--c-lab-a',
  '--c-lch-b',
  '--shadow-two',
  '--shadow-mix',
  '--ease-out',
];

/** One look at a fixture page as a kit's catalog page; undefined without a browser. */
async function inspect(file: string, vars: string[] = []) {
  if (session?.inspect === undefined) return undefined;
  return session.inspect({
    page: join(PAGES, file),
    search: '',
    width: 1280,
    height: 800,
    vars,
    fonts: [],
  });
}

test('a translucent colour is read back exactly, in hex and in rgb(); oklch still reads', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await inspect('page-base.html', VARS);
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(report.colors['--c-hex'], '#818b981f');
  assert.equal(report.colors['--c-rgb'], '#16211e1f');
  assert.equal(report.colors['--c-short'], '#1f232826');
  assert.match(report.colors['--c-lch'] ?? '', /^#[0-9a-f]{6}$/);
  assert.equal(report.colors['--shadow-two'], null);
});

test('a translucent colour the browser keeps in oklch or lab is read with its alpha, unpremultiplied', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await inspect('page-base.html', VARS);
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(report.colors['--c-lch-a'], '#ffffff1a');
  assert.equal(report.colors['--c-lab-a'], '#a1694540');
  assert.equal(report.colors['--c-lch-b'], '#00747a80');
});

test('a shadow and an easing curve are read as the browser normalises them', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await inspect('page-base.html', VARS);
  if (report === undefined) return t.skip(NO_BROWSER);
  const shadow = report.shadows['--shadow-two'] ?? '';
  assert.match(shadow, /rgba\(0, 0, 0, 0\.2\) 0px 1px 2px 0px/);
  assert.match(shadow, /inset/);
  assert.equal(report.easings['--ease-out'], 'cubic-bezier(0.4, 0, 0.2, 1)');
  // A colour is neither.
  assert.equal(report.shadows['--c-hex'], null);
  assert.equal(report.easings['--c-hex'], null);
  assert.equal(report.shadows['--ease-out'], null);
});

test('a shadow colour the browser keeps in another space is read in hex', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await inspect('page-base.html', VARS);
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.match(
    report.shadows['--shadow-mix'] ?? '',
    /^#[0-9a-f]{8} 0px 0px 0px 1px, rgba\(0, 0, 0, 0\.05\) 0px 1px 3px 0px$/,
  );
});

test('a console error written as a format string is reported with its arguments filled in', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await inspect('page-no-base.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(report.errors, ['Invalid prop `size` supplied to `Select`.']);
});

test('the classes asked about are read on a page opened with the class probe', {
  timeout: TEST_MS,
}, async (t) => {
  const look = session?.inspect?.bind(session);
  if (look === undefined) return t.skip(NO_BROWSER);
  const page = join(tempDir('kitvas-inspect-'), 'probe.html');
  // One class is the page's own; the other is drawn only when the address asks for the probe.
  const probe = JSON.stringify(CLASS_PROBE);
  writeFileSync(
    page,
    [
      '<!doctype html><html><body><div id="root">',
      '<span class="Card.1:Card">Card</span><b id="probed">Tag</b>',
      '</div><script>',
      `if (new URLSearchParams(location.search).has(${probe})) {`,
      "  document.getElementById('probed').className = 'Tag.1:Tag';",
      '}',
      '</script></body></html>',
    ].join('\n'),
  );
  const asked = { page, search: '?example=Card.1', width: 1280, height: 800, vars: [], fonts: [] };
  const probed = await look({ ...asked, classes: ['Card.1:Card', 'Tag.1:Tag', 'Gone.1:Gone'] });
  assert.deepEqual(probed.classes, ['Card.1:Card', 'Tag.1:Tag']);
  // Twin: nothing asked about, nothing read.
  assert.deepEqual((await look(asked)).classes, []);
});

test('each element id on the page gives the lower-case tag of its first element', {
  timeout: TEST_MS,
}, async (t) => {
  const look = session?.inspect?.bind(session);
  if (look === undefined) return t.skip(NO_BROWSER);
  const page = join(tempDir('kitvas-inspect-'), 'tags.html');
  writeFileSync(
    page,
    [
      '<!doctype html><html><body><div id="root"><table data-ks="Grid.1:GridTable"><tbody>',
      '<tr data-ks="Grid.1:GridRow"><td>One</td></tr><tr data-ks="Grid.1:GridRow"><td>Two</td></tr>',
      '</tbody></table><SECTION data-ks="Grid.1:GridFoot">Foot</SECTION></div></body></html>',
    ].join('\n'),
  );
  const report = await look({
    page,
    search: '?example=Grid.1',
    width: 1280,
    height: 800,
    vars: [],
    fonts: [],
  });
  assert.deepEqual(report.tags, {
    'Grid.1:GridTable': 'table',
    'Grid.1:GridRow': 'tr',
    'Grid.1:GridFoot': 'section',
  });
});

test('each element id on the page gives the distinct tags inside its elements, sorted; a page with no React reads no contexts', {
  timeout: TEST_MS,
}, async (t) => {
  const look = session?.inspect?.bind(session);
  if (look === undefined) return t.skip(NO_BROWSER);
  const page = join(tempDir('kitvas-inspect-'), 'inner.html');
  writeFileSync(
    page,
    [
      '<!doctype html><html><body><div id="root">',
      '<div data-ks="Sheet.1:Sheet"><table><tbody><tr><td>One</td></tr></tbody></table></div>',
      '<p data-ks="Sheet.1:SheetNote">Note</p>',
      '<ul data-ks="Sheet.1:SheetList"><li><b>One</b></li></ul>',
      '<ul data-ks="Sheet.1:SheetList"><li><i>Two</i></li></ul>',
      '</div></body></html>',
    ].join('\n'),
  );
  const report = await look({
    page,
    search: '?example=Sheet.1',
    width: 1280,
    height: 800,
    vars: [],
    fonts: [],
  });
  assert.deepEqual(report.inner, {
    'Sheet.1:Sheet': ['table', 'tbody', 'td', 'tr'],
    // Text alone holds no tag.
    'Sheet.1:SheetNote': [],
    // Two elements of one id: what is inside either.
    'Sheet.1:SheetList': ['b', 'i', 'li'],
  });
  assert.deepEqual(report.contexts, {
    missing: [],
    misses: {},
    provides: {},
    through: {},
    rendered: {},
  });
});

test('an element id on the page is drawn only on an element with a box: a hidden one is a mark and not drawn', {
  timeout: TEST_MS,
}, async (t) => {
  const look = session?.inspect?.bind(session);
  if (look === undefined) return t.skip(NO_BROWSER);
  const page = join(tempDir('kitvas-inspect-'), 'drawn.html');
  writeFileSync(
    page,
    [
      '<!doctype html><html><body><div id="root">',
      '<div data-ks="Fold.1:FoldGone" hidden></div><span data-ks="Fold.1:FoldShown">x</span>',
      '<div data-ks="Fold.1:FoldNone" style="display: none"></div>',
      '</div></body></html>',
    ].join('\n'),
  );
  const report = await look({
    page,
    search: '?example=Fold.1',
    width: 1280,
    height: 800,
    vars: [],
    fonts: [],
  });
  assert.deepEqual([...report.marks].sort(), [
    'Fold.1:FoldGone',
    'Fold.1:FoldNone',
    'Fold.1:FoldShown',
  ]);
  assert.deepEqual(report.drawn, ['Fold.1:FoldShown']);
});

test("the catalog's own body rule is not the kit's margin; a page sheet that sets it is", {
  timeout: TEST_MS,
}, async (t) => {
  const without = await inspect('page-no-base.html');
  if (without === undefined) return t.skip(NO_BROWSER);
  assert.equal(without.base.margin, false);
  const sheet = await inspect('page-base.html');
  assert.equal(sheet?.base.margin, true);
});

test("text with the font a blank iframe's body has is no base; a sheet that sets a font is", {
  timeout: TEST_MS,
}, async (t) => {
  const without = await inspect('page-no-base.html');
  if (without === undefined) return t.skip(NO_BROWSER);
  assert.equal(without.base.font, false);
  const sheet = await inspect('page-base.html');
  assert.equal(sheet?.base.font, true);
});

test('the forms and views passes run only when the visit asks, and say what their caps left out', {
  timeout: TEST_MS,
}, async (t) => {
  const forms = await visit('forms-cap.html', ['forms']);
  if (forms === undefined) return t.skip(NO_BROWSER);
  assert.equal(factsOf(forms).refused.length, 5);
  assert.deepEqual(forms.leftOut, { forms: 1, views: 0 });
  const unasked = await visit('forms-cap.html');
  assert.ok(unasked);
  assert.deepEqual(factsOf(unasked).refused, []);
  assert.deepEqual(unasked.leftOut, { forms: 0, views: 0 });
  const views = await visit('views.html', ['views']);
  assert.deepEqual(
    views?.views.map((view) => view.name),
    ['Security', 'Billing'],
  );
  assert.deepEqual(views?.leftOut, { forms: 0, views: 0 });
  const plain = await visit('views.html');
  assert.deepEqual(plain?.views, []);
});

test('a lazy image below the first screen is loaded before the facts and the shot', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const root = join(tempDir('kitvas-lazy-'), 'build');
  mkdirSync(join(root, 'html'), { recursive: true });
  mkdirSync(join(root, 'img'), { recursive: true });
  writeFileSync(
    join(root, 'img', 'red.png'),
    encodePng(200, 100, () => [255, 0, 0, 255]),
  );
  const page = join(root, 'html', 'index.html');
  writeFileSync(
    page,
    `<!doctype html><html><body style="margin:0"><div id="root"><div style="height:3000px;background:#fff"></div><img src="../img/red.png" loading="lazy" decoding="async" width="200" height="100"></div></body></html>`,
  );
  const shot = join(root, 'shots', 'filled-1280.png');
  const report = await session.visit({
    page,
    state: 'filled',
    width: 1280,
    height: 900,
    screenshot: shot,
    card: null,
    passes: [],
    options: {},
  });
  const image = factsOf(report).nodes.find((node) => node.image !== null)?.image;
  assert.deepEqual(image?.natural, [200, 100]);
  assert.deepEqual(decodePng(readFileSync(shot)).pixel(100, 3050), [255, 0, 0, 255]);
});
