// The facts walk in a real browser, on the pages in test/fixtures/checks/ (read its README), opened
// from disk as a draft's page is. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { FactNode, FieldFacts, PageFacts } from '../../../../src/checks/domain/page/facts.ts';
import type { PageReport } from '../../../../src/checks/domain/page/page.ts';
import type { BrowserSession, Pass } from '../../../../src/checks/ports/browser.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;
const PAGES = join(PLUGIN_ROOT, 'test', 'fixtures', 'checks');
/** The paragraph of text.html, as written there. */
const PARAGRAPH =
  'Kitvas measures each paragraph by its line boxes, so the widest line of a text block is counted the way a reader sees it on screen.';
/** The terminal of text-blocks.html: its four lines as whitespace collapses them, 200 characters. */
const TERMINAL = [
  '$ npm install --global example-cli',
  'added 1214 packages, and audited 1215 packages in 19s',
  '$ example-cli plugin add storefront@example-tools',
  'Plugin storefront is ready. Run example-cli open to start it.',
].join(' ');

let session: BrowserSession | undefined;

before(async () => {
  session = await openSession();
});

after(async () => {
  await session?.close();
});

/** One visit of a fixture page at 390 × 844 with no screenshot, or undefined without a browser. */
async function visit(file: string, passes: Pass[] = []): Promise<PageReport | undefined> {
  if (session === undefined) return undefined;
  return session.visit({
    page: join(PAGES, file),
    state: 'filled',
    width: 390,
    height: 844,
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

/** The node with this id attribute, and its index. */
function find(facts: PageFacts, id: string): { index: number; node: FactNode } {
  const index = facts.nodes.findIndex((node) => node.domId === id);
  const node = facts.nodes[index];
  assert.ok(node, `no node #${id}`);
  return { index, node };
}

/** The field facts of the node with this id attribute. */
function fieldOf(facts: PageFacts, id: string): FieldFacts {
  const field = find(facts, id).node.field;
  assert.ok(field, `#${id} is a field`);
  return field;
}

test('a paragraph of three lines: its widest line within a character of a per-character count', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('text.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  assert.equal(report.shot, false);
  assert.deepEqual(facts.viewport, [390, 844]);
  assert.equal(facts.bodyFontSize, 16);
  assert.equal(facts.truncated, false);
  // No pass was asked for.
  assert.deepEqual([facts.focus, facts.reflow, facts.spacing], [[], null, null]);

  const para = find(facts, 'para').node;
  const [lines = 0, widest = 0] = (find(facts, 'truth').node.text?.sample ?? '')
    .split(' ')
    .map(Number);
  assert.ok(para.text, 'the paragraph is a text block');
  assert.ok(lines >= 3, `counted lines: ${lines}`);
  assert.equal(para.text.lines, lines);
  assert.ok(
    Math.abs(para.text.longest - widest) <= 1,
    `longest ${para.text.longest}, counted ${widest}`,
  );
  assert.equal(para.text.chars, PARAGRAPH.length);
  assert.equal(para.text.sample, PARAGRAPH.slice(0, 80));

  const article = find(facts, 'para').node.parent;
  assert.equal(facts.nodes[article]?.tag, 'article');
  // A block that holds blocks is no text block.
  assert.equal(facts.nodes[article]?.text, null);
  assert.equal(facts.nodes[article]?.parent, -1);
  assert.equal(para.ks, 'sections/Story:article/p');
  assert.equal(para.ownKs, true);
  assert.equal(para.hidden, false);
  assert.equal(para.heading, 0);
  assert.deepEqual(
    [para.style.fontSize, para.style.lineHeight, para.style.fontWeight, para.style.color],
    [16, 24, 400, '#1a1a1aff'],
  );
  assert.deepEqual([para.style.background, para.style.ground], ['#00000000', '#ffffffff']);
  assert.deepEqual(para.box, [16, 16, 320, para.box[3]]);
  assert.equal(para.box[3], lines * 24);
});

test('fields are named by what shows: a visible label, a hidden one, aria, a placeholder, none', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('labels.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  const field = (id: string): FieldFacts => fieldOf(facts, id);
  const form = find(facts, 'form').index;

  const name = field('name');
  assert.deepEqual(
    [name.control, name.type, name.label, name.labelText, name.mark, name.required],
    ['input', 'text', 'visible', 'Full name *', 'required', true],
  );
  assert.deepEqual(name.labelBox, find(facts, 'name-label').node.box);
  assert.deepEqual(
    [name.autocomplete, name.form, name.group, name.groupName],
    ['name', form, -1, ''],
  );
  assert.equal(find(facts, 'name').node.landmark, 'form');

  const search = field('search');
  assert.deepEqual(
    [search.type, search.label, search.labelText, search.labelBox],
    ['search', 'hidden', 'Search the shop', null],
  );
  assert.deepEqual([field('code').label, field('code').labelText], ['aria', 'Discount code']);
  assert.deepEqual(
    [field('city').label, field('city').labelText, field('city').placeholder],
    ['placeholder', 'City', 'City'],
  );
  assert.deepEqual([field('bare').label, field('bare').labelText], ['none', '']);

  const plan = find(facts, 'plan').index;
  const basic = field('basic');
  const pro = field('pro');
  assert.deepEqual(
    [basic.type, basic.value, basic.label, basic.labelText, basic.group, basic.groupName],
    ['radio', 'basic', 'visible', 'Basic', plan, 'Plan'],
  );
  assert.deepEqual([pro.value, pro.labelText, pro.mark], ['', 'Pro (optional)', 'optional']);

  const email = field('email');
  assert.deepEqual([email.invalid, email.value], [true, 'sam@']);
  assert.deepEqual(email.described, [
    {
      text: 'Enter an email address like name@example.com',
      box: find(facts, 'email-error').node.box,
      errorMessage: false,
    },
  ]);
  assert.deepEqual([field('secret').type, field('secret').value], ['password', '']);
});

test('the visually hidden pattern and clip-path to nothing are hidden; shown text is not', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('labels.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  const hidden = (id: string) => find(facts, id).node.hidden;
  assert.deepEqual(['visually', 'inset', 'search-label', 'shown', 'name'].map(hidden), [
    true,
    true,
    true,
    false,
    false,
  ]);
});

test('actions carry their name, visible text and href; images their natural size', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('labels.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  assert.deepEqual(find(facts, 'more').node.action, {
    kind: 'link',
    name: 'See all plans',
    text: 'See all plans',
    href: '/plans',
    submit: false,
    disabled: false,
    menu: false,
    lines: 1,
  });
  assert.deepEqual(find(facts, 'close').node.action, {
    kind: 'button',
    name: 'Close',
    text: '',
    href: null,
    submit: false,
    disabled: false,
    menu: false,
    lines: 1,
  });
  const save = find(facts, 'save').node.action;
  assert.deepEqual([save?.kind, save?.name, save?.submit], ['button', 'Save', true]);
  // A field is no action, and a link is no field.
  assert.equal(find(facts, 'name').node.action, null);
  assert.equal(find(facts, 'more').node.field, null);

  assert.deepEqual(find(facts, 'photo').node.image, {
    natural: [4, 2],
    sized: true,
    alt: 'A dot',
    // The fixture's photo is an SVG data URL: a drawing, never "upscaled".
    vector: true,
  });
  const path = facts.nodes.find((node) => node.tag === 'path');
  assert.deepEqual([path?.style.stroke, path?.style.fill], ['#1a1a1aff', '#000000ff']);
  // Fill and stroke belong to SVG elements only.
  assert.equal(find(facts, 'close').node.style.fill, '');
});

test('an action counts the lines its visible label takes', { timeout: TEST_MS }, async (t) => {
  const report = await visit('wrapped-action.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  const lines = (id: string) => find(facts, id).node.action?.lines;
  assert.ok((lines('narrow') ?? 0) >= 2, 'a narrow button wraps its label');
  assert.equal(lines('fits'), 1);
  assert.equal(lines('icon'), 1);
  assert.equal(lines('field-button'), 1);
  assert.ok((lines('link') ?? 0) >= 2, 'a block link that wraps counts its lines too');
});

test('a sticky header is a bar at the top one viewport down the page', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('sticky.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  const bar = find(facts, 'bar');
  assert.deepEqual(facts.fixed, [{ node: bar.index, edge: 'top', height: 80, top: 0 }]);
  assert.equal(bar.node.style.position, 'sticky');
  assert.equal(bar.node.landmark, 'banner');
  // The page was scrolled back before the walk's boxes were read by anything else.
  assert.equal(bar.node.box[1], 0);
});

test('a sticky box as tall as the window is no bar', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('sticky-stage.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(factsOf(report).fixed, []);
});

test('text over a gradient is a node axe could not decide; plain text is not', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('unsure.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  const over = find(facts, 'over');
  assert.deepEqual(report.contrastUnsure, [
    { node: over.index, element: 'sections/Hero:section/p', reason: 'bgGradient' },
  ]);
  assert.equal(facts.nodes[over.node.parent]?.style.backgroundImage, true);
  assert.equal(over.node.style.color, '#ffffffff');
});

test('a drawn ::before that paints a gradient is a layer; a plain section has none', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('frame-edge.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  assert.equal(find(facts, 'lit').node.style.layer, true);
  assert.equal(find(facts, 'plain').node.style.layer, false);
});

test('a hidden native input behind a combobox is unreachable; a plain or focusable one is not', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('controls.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  // The system's form value: aria-hidden and out of the tab order, under its visible combobox.
  assert.equal(fieldOf(facts, 'currency-value').unreachable, true);
  assert.equal(find(facts, 'currency').node.field, null);
  assert.equal(fieldOf(facts, 'plain').unreachable, false);
  // Hidden from screen readers yet still a Tab stop: a person lands on it, so it is reachable.
  assert.equal(fieldOf(facts, 'hidden-focusable').unreachable, false);
});

test('a checkbox knows it sits in a table row or a role="row"; one outside a row does not', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('controls.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  assert.deepEqual(
    ['all-rows', 'row-check', 'card-check', 'remember'].map((id) => fieldOf(facts, id).inRow),
    [true, true, true, false],
  );
});

test("a group's visible label has a box; a visually hidden legend and no group give none", {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('controls.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  // Two inputs named by aria-label under the one label of their role="group".
  const range = find(facts, 'range-label').node.box;
  assert.deepEqual(
    ['range-start', 'range-end'].map((id) => fieldOf(facts, id).groupLabelBox),
    [range, range],
  );
  // A legend on screen.
  assert.deepEqual(
    fieldOf(facts, 'delivery-post').groupLabelBox,
    find(facts, 'delivery-legend').node.box,
  );
  // The group is named, but only for screen readers.
  const small = fieldOf(facts, 'size-small');
  assert.deepEqual([small.groupName, small.groupLabelBox], ['Size', null]);
  const plain = fieldOf(facts, 'plain');
  assert.deepEqual([plain.group, plain.groupLabelBox], [-1, null]);
});

test('a summary is a button action named by its text, open or closed', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('controls.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  const read = (id: string) => {
    const action = find(facts, id).node.action;
    return [action?.kind, action?.name, action?.text, action?.href, action?.submit];
  };
  assert.deepEqual(read('question-closed'), [
    'button',
    'Do I need an account?',
    'Do I need an account?',
    null,
    false,
  ]);
  assert.deepEqual(read('question-open'), [
    'button',
    'What leaves my machine?',
    'What leaves my machine?',
    null,
    false,
  ]);
  // The disclosure itself and what it shows are no actions.
  assert.equal(find(facts, 'faq-open').node.action, null);
  assert.equal(find(facts, 'answer').node.action, null);
});

test('the whole text is kept: a terminal of 200 characters, past the 80 of its sample', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('text-blocks.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const text = find(factsOf(report), 'terminal').node.text;
  assert.ok(text, 'the terminal is a text block');
  assert.equal(TERMINAL.length, 200);
  assert.equal(text.chars, 200);
  assert.equal(text.sample, TERMINAL.slice(0, 80));
  // Its third line starts at the 90th character: only the whole text holds it.
  assert.equal(text.whole, TERMINAL);
});

test("the text's range leaves the padding out: the heading's text starts 16 px inside its box", {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('text-blocks.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const day = find(factsOf(report), 'day').node;
  assert.ok(day.text, 'the heading is a text block');
  assert.equal(day.box[0], 8);
  const range = day.text.range;
  assert.ok(Array.isArray(range), `no range: ${JSON.stringify(day.text)}`);
  assert.equal(range[0], 24);
  // The text lies inside the box less its padding, and "Today" is narrower than that.
  assert.ok(range[0] + range[2] <= day.box[0] + day.box[2] - 16, JSON.stringify([range, day.box]));
  assert.ok(range[1] >= day.box[1] && range[1] + range[3] <= day.box[1] + day.box[3]);
});

test('an absolute element that escapes its scroll box is named; one its box holds is not', {
  timeout: TEST_MS,
}, async (t) => {
  const report = await visit('escapes.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  const facts = factsOf(report);
  // The entry's shape: the page scrolls sideways because of a visually hidden label.
  assert.ok(facts.scrollWidth > 390, `the page does not scroll sideways: ${facts.scrollWidth}`);
  // `#kept` reaches as far, but its scroll box holds it: it is not listed.
  assert.deepEqual(facts.escapes, [
    { node: find(facts, 'escaper').index, scroller: find(facts, 'escape-scroll').index },
  ]);
});

test('a page that does not load has no facts', { timeout: TEST_MS }, async (t) => {
  const report = await visit('missing.html');
  if (report === undefined) return t.skip(NO_BROWSER);
  assert.equal(report.facts, null);
  assert.equal(report.rendered, false);
});
