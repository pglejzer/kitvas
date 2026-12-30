import assert from 'node:assert/strict';
import { test } from 'node:test';
import type {
  InventoryItem,
  Problems,
  ProtectedItem,
  RawFinding,
  Surveyed,
  VisitInput,
} from '../../../src/checks/index.ts';
import {
  actionNowLinkFindings,
  beforeProblemFindings,
  countedProblems,
  heldItems,
  protectedFindings,
  reworkKept,
  reworkScore,
} from '../../../src/checks/index.ts';
import { node, page, text, visit } from '../rules/facts.ts';

const item = (id: string, kind: ProtectedItem['kind'], find: string): ProtectedItem => ({
  id,
  kind,
  find,
});

const textNode = (sample: string) => node({ tag: 'p', text: text(sample) });

const at = (
  width: number,
  nodes: ReturnType<typeof node>[],
  stateKind: VisitInput['stateKind'] = 'baseline',
) => visit(page(nodes, { viewport: [width, 800] }), { stateKind });

const finding = (rule: string): RawFinding => ({
  check: 'ui',
  rule,
  severity: 'review',
  file: null,
  line: 0,
  column: 0,
  element: null,
  message: { key: 'x', params: {} },
  hint: { key: 'y', params: {} },
  states: [],
  widths: [],
});

test('a price written another way still matches', () => {
  const v = at(390, [textNode('Pro plan: $1299 a year')]);
  assert.deepEqual(protectedFindings([item('price', 'price', '$1,299.00')], [v]), []);
});

test('a removed price is a finding with the item id and text', () => {
  const v = at(390, [textNode('Pro plan: $999 a year')]);
  const found = protectedFindings([item('price', 'price', '$1,299.00')], [v]);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.rule, 'ux/protected');
  assert.equal(found[0]?.severity, 'fix');
  assert.equal(found[0]?.element, null);
  assert.deepEqual(found[0]?.message.params, { id: 'price', find: '$1,299.00' });
});

test('a relabelled button matches by containment either way', () => {
  const action = (name: string) =>
    node({
      tag: 'button',
      action: {
        kind: 'button',
        name,
        text: name,
        href: null,
        submit: false,
        disabled: false,
        menu: false,
        lines: 1,
      },
    });
  const longer = at(390, [action('Start your free trial')]);
  const shorter = at(390, [action('Start free')]);
  assert.deepEqual(protectedFindings([item('cta', 'action', 'Start free trial')], [longer]), []);
  assert.deepEqual(protectedFindings([item('cta', 'action', 'Start free trial')], [shorter]), []);
  assert.equal(protectedFindings([item('cta', 'action', 'Sign in')], [longer]).length, 1);
});

test('a field is found by its label, and a brand by its alt', () => {
  const field = node({
    tag: 'input',
    field: {
      control: 'input',
      type: 'email',
      name: 'email',
      value: '',
      placeholder: '',
      required: true,
      invalid: false,
      autocomplete: '',
      label: 'visible',
      labelText: 'Email address',
      labelBox: null,
      described: [],
      group: -1,
      groupName: '',
      form: -1,
      mark: null,
      unreachable: false,
      inRow: false,
      groupLabelBox: null,
    },
  });
  const logo = node({
    tag: 'img',
    image: { natural: [40, 40], sized: true, alt: 'Acme logo', vector: false },
  });
  const v = at(390, [field, logo]);
  assert.deepEqual(
    protectedFindings(
      [item('mail', 'field', 'email address'), item('brand', 'brand', 'Acme')],
      [v],
    ),
    [],
  );
  assert.equal(protectedFindings([item('phone', 'field', 'Phone')], [v]).length, 1);
  assert.equal(protectedFindings([item('brand', 'brand', 'Globex')], [v]).length, 1);
});

const link = (name: string, part: Partial<ReturnType<typeof node>> = {}) =>
  node({
    tag: 'a',
    action: {
      kind: 'link',
      name,
      text: '',
      href: '/',
      submit: false,
      disabled: false,
      menu: false,
      lines: 1,
    },
    ...part,
  });

const listed = (
  kind: 'heading' | 'link' | 'price',
  value: string,
  part: Partial<InventoryItem> = {},
): InventoryItem => ({ kind, text: value, width: 390, read: 'measured', ...part });

const headingNode = (sample: string) => node({ tag: 'h1', heading: 1, text: text(sample) });

test('the headings and links of the original still on the page are counted, the rest named', () => {
  const v = at(390, [headingNode('Pricing'), link('Docs'), link('About')]);
  assert.deepEqual(
    reworkKept(
      [
        listed('heading', 'Pricing'),
        listed('link', 'Docs'),
        listed('link', ' Careers '),
        listed('link', 'About'),
      ],
      [v],
    ),
    {
      headings: { kept: 1, of: 1 },
      links: { kept: 2, of: 3 },
      missing: [{ kind: 'link', text: 'Careers' }],
    },
  );
});

test('a word in a sentence does not stand for a link that is gone', () => {
  const v = at(390, [textNode('Read the docs first')]);
  assert.deepEqual(reworkKept([listed('link', 'Docs')], [v]), {
    headings: { kept: 0, of: 0 },
    links: { kept: 0, of: 1 },
    missing: [{ kind: 'link', text: 'Docs' }],
  });
});

// KB-391: a button opened text beside a sentence, and the whole block read as one new line.
test('a revealed line that names no control does not stand for a link that is gone', () => {
  const revealed = { lines: ['Books about the world Buy in the app Use the code'], actions: [] };
  const v = visit(page([], { viewport: [390, 800], revealed }));
  assert.deepEqual(reworkKept([listed('link', 'Books about the world')], [v])?.links, {
    kept: 0,
    of: 1,
  });
});

test('a link listed at two widths and written twice is counted once', () => {
  const items = [
    listed('link', 'Docs'),
    listed('link', 'Docs', { width: 1280 }),
    listed('link', 'DOCS'),
  ];
  assert.deepEqual(reworkKept(items, [at(390, [link('Docs')])]), {
    headings: { kept: 0, of: 0 },
    links: { kept: 1, of: 1 },
    missing: [],
  });
});

test('a link any one visit shows is kept', () => {
  const visits = [at(390, [link('Docs')]), at(1280, [])];
  assert.deepEqual(reworkKept([listed('link', 'Docs', { width: 1280 })], visits)?.links, {
    kept: 1,
    of: 1,
  });
});

test('a walk that was cut short counts nothing', () => {
  const whole = at(390, [link('Docs')]);
  const cut = at(1280, []);
  const visits = [whole, { ...cut, facts: { ...cut.facts, truncated: true } }];
  assert.equal(reworkKept([listed('link', 'Docs')], visits), null);
});

test('an item the original itself does not show is not counted; nothing to count is null', () => {
  const v = at(390, []);
  assert.deepEqual(
    reworkKept([listed('link', 'Hidden', { held: [] }), listed('link', 'Docs')], [v])?.links,
    { kept: 0, of: 1 },
  );
  assert.equal(reworkKept([listed('price', '$49'), listed('heading', '')], [v]), null);
});

/** A survey of these nodes and inventory at 390, as the capture reads it. */
const surveyed = (nodes: ReturnType<typeof node>[], inventory: InventoryItem[]): Surveyed => ({
  width: 390,
  report: {
    state: 'surveyed',
    facts: page(nodes),
    inventory,
    pictures: [],
    counts: { spacing: [], radii: [], shadows: [], sizes: [] },
    modules: [],
    look: { colours: [], families: [], roles: [], motion: [] },
    viewportMeta: true,
  },
});

// KB-392: the link was out of sight and its word stood in a sentence.
test('a word in a sentence does not make the original hold a link out of sight', () => {
  const nodes = [
    link('Animalium', { hidden: true }),
    textNode('After Animalium and Botanicum comes a third book'),
    link('Botanicum'),
  ];
  const items = [listed('link', 'Animalium'), listed('link', 'Botanicum')];
  assert.deepEqual(
    heldItems([surveyed(nodes, items)]).map((one) => one.held),
    [[], [390]],
  );
});

test('a brand drawn as an svg is found by the name of the link around it', () => {
  // The first node is hidden, so the link is not at the index its place in the visible list gives.
  const v = at(390, [
    node({ hidden: true }),
    link('Go to the home page'),
    node({ tag: 'svg', parent: 1 }),
  ]);
  assert.deepEqual(protectedFindings([item('brand', 'brand', 'Go to the home page')], [v]), []);
  assert.equal(protectedFindings([item('brand', 'brand', 'Globex')], [v]).length, 1);
});

test('a brand drawn as an svg is found by its own name outside any link', () => {
  const v = at(390, [node({ tag: 'svg', svgName: 'Acme logo' })]);
  assert.deepEqual(protectedFindings([item('brand', 'brand', 'Acme')], [v]), []);
});

test('twin: a link with the brand name and no picture in it is no brand', () => {
  const v = at(390, [link('Go to the home page')]);
  assert.equal(protectedFindings([item('brand', 'brand', 'Go to the home page')], [v]).length, 1);
});

test('an item with widths is asked for there only', () => {
  const search: ProtectedItem = { ...item('field-1', 'text', 'Search products'), widths: [390] };
  const phone = at(390, [textNode('Search products')]);
  const laptop = at(1280, [textNode('Something else')]);
  assert.deepEqual(protectedFindings([search], [phone, laptop]), []);
  const missing = protectedFindings([search], [at(390, [textNode('Bye')]), laptop]);
  assert.equal(missing.length, 1);
  assert.deepEqual(missing[0]?.widths, [390]);
});

const actionNode = (name: string) =>
  node({
    tag: 'button',
    action: {
      kind: 'button',
      name,
      text: name,
      href: null,
      submit: false,
      disabled: false,
      menu: false,
      lines: 1,
    },
  });

// The whole text of an element is searched, not its first 80 characters.
test('an item past the 80th character of an element is found', () => {
  const long = `${'Run this in a terminal first. '.repeat(3)}claude plugin install kitvas@kitvas`;
  assert.ok(long.indexOf('claude plugin') > 80);
  const v = at(390, [textNode(long)]);
  assert.deepEqual(
    protectedFindings([item('cmd', 'text', 'claude plugin install kitvas@kitvas')], [v]),
    [],
  );
});

test('twin: an item that is not on the page is missing, however long the text', () => {
  const long = `${'Run this in a terminal first. '.repeat(3)}claude plugin install kitvas@kitvas`;
  const v = at(390, [textNode(long)]);
  assert.equal(
    protectedFindings([item('cmd', 'text', 'claude plugin remove kitvas')], [v]).length,
    1,
  );
});

// A one-word action name stands for itself, never for a sentence that holds the word.
test('a one-word action name does not satisfy a protected sentence that holds it', () => {
  const v = at(390, [actionNode('kitvas')]);
  assert.equal(
    protectedFindings([item('q', 'action', 'Does kitvas cost anything?')], [v]).length,
    1,
  );
});

test('twin: a button named with the one word satisfies the protected action', () => {
  const v = at(390, [actionNode('Install')]);
  assert.deepEqual(protectedFindings([item('cta', 'action', 'Install')], [v]), []);
});

test('text matches by containment and ignores case and line breaks', () => {
  const v = at(390, [textNode('Ship  faster\nwith Kitvas')]);
  assert.deepEqual(protectedFindings([item('t', 'text', 'SHIP FASTER')], [v]), []);
});

test('non-baseline states are ignored, and a miss at both widths is one merged finding', () => {
  const empty = at(390, [], 'empty');
  assert.deepEqual(protectedFindings([item('t', 'text', 'Hello')], [empty]), []);
  const found = protectedFindings(
    [item('t', 'text', 'Hello')],
    [at(390, [textNode('Bye')]), at(1280, [textNode('Bye')])],
  );
  assert.equal(found.length, 1);
  assert.deepEqual(found[0]?.widths, [390, 1280]);
});

test('empty inputs give no findings', () => {
  assert.deepEqual(protectedFindings([], [at(390, [textNode('x')])]), []);
  assert.deepEqual(protectedFindings([item('t', 'text', 'x')], []), []);
  assert.deepEqual(beforeProblemFindings({ counts: {}, findings: [] }, []), []);
  assert.deepEqual(reworkScore({ counts: {}, findings: [] }, []), { fixed: 0, left: 0 });
});

const before: Problems = { counts: { 'ui/a': 3, 'ui/b': 2, 'ui/c': 1 }, findings: [] };

test('before-problems fires only for rules that did not go down', () => {
  const after = [
    ...[1, 2, 3].map(() => finding('ui/a')),
    finding('ui/b'),
    ...[1, 2, 3].map(() => finding('ui/new')),
  ];
  const found = beforeProblemFindings(before, after);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.rule, 'ux/before-problems');
  assert.equal(found[0]?.severity, 'review');
  assert.deepEqual(found[0]?.message.params, { rule: 'ui/a' });
  assert.deepEqual(found[0]?.hint.params, { before: 3, after: 3 });
});

test('a rule that got worse fires with both counts', () => {
  const found = beforeProblemFindings(before, [finding('ui/c'), finding('ui/c')]);
  assert.deepEqual(found[0]?.hint.params, { before: 1, after: 2 });
});

test('reworkScore gives exact numbers', () => {
  const after = [finding('ui/a'), finding('ui/b'), finding('ui/b'), finding('ui/b')];
  // a: 3 -> 1 (fixed 2, left 1); b: 2 -> 3 (fixed 0, left 2); c: 1 -> 0 (fixed 1, left 0)
  assert.deepEqual(reworkScore(before, after), { fixed: 3, left: 3 });
});

test('a rule about composition counts neither as fixed nor as left, nor as a problem to show', () => {
  const original: Problems = {
    counts: { 'ui/nested-frame': 40, 'ui/centered-text': 5, 'a11y/control-contrast': 4 },
    findings: [],
  };
  assert.equal(countedProblems(original), 4);
  // The composition rules are gone from the new page; the contrast rule is down to one.
  assert.deepEqual(reworkScore(original, [finding('a11y/control-contrast')]), {
    fixed: 3,
    left: 1,
  });
  // They fire as often as before, and only the rule about broken output is asked about.
  const worse = [
    ...Array.from({ length: 40 }, () => finding('ui/nested-frame')),
    finding('ui/centered-text'),
    ...Array.from({ length: 4 }, () => finding('a11y/control-contrast')),
  ];
  assert.deepEqual(reworkScore(original, worse), { fixed: 0, left: 4 });
  assert.deepEqual(
    beforeProblemFindings(original, worse).map((one) => one.message.params.rule),
    ['a11y/control-contrast'],
  );
});

// KB-318: the owner's home page rework (2026-12-09) kept its header links in the kit's Menu at 390.
test('an item the page shows once an opener is used, such as a link in a closed menu, is not missing', () => {
  const names = ['Features', 'Runs locally'];
  const revealed = { lines: names, actions: names };
  const closed = visit(page([textNode('kitvas')], { viewport: [390, 800], revealed }));
  assert.deepEqual(
    protectedFindings(
      [item('nav-2', 'link', 'Features'), item('nav-3', 'action', 'Runs locally')],
      [closed],
    ),
    [],
  );
});

// The walk marks what a closed details holds as hidden, and `reveal` opens only so many openers.
const hiddenAnswerIn = (tag: string) =>
  at(390, [
    node({ tag }),
    node({ parent: 0, hidden: true }),
    node({ tag: 'p', parent: 1, hidden: true, text: text('Yes, it is free') }),
  ]);

test('a hidden item inside a details is on the page: the person opens it', () => {
  const found = protectedFindings([item('faq', 'text', 'it is free')], [hiddenAnswerIn('details')]);
  assert.deepEqual(found, []);
});

test('twin: a hidden item outside any details is missing', () => {
  const found = protectedFindings([item('faq', 'text', 'it is free')], [hiddenAnswerIn('div')]);
  assert.equal(found.length, 1);
});

test('twin: an item neither on the page nor behind an opener is missing', () => {
  const revealed = { lines: ['Features'], actions: ['Features'] };
  const closed = visit(page([textNode('kitvas')], { viewport: [390, 800], revealed }));
  assert.equal(protectedFindings([item('nav-5', 'link', 'GitHub')], [closed]).length, 1);
});

const had = (kind: InventoryItem['kind'], name: string): InventoryItem => ({
  kind,
  text: name,
  width: 390,
  read: 'measured',
});
const control = (name: string, part: { button?: boolean; href?: string; menu?: boolean } = {}) =>
  node({
    tag: part.button ? 'button' : 'a',
    action: {
      kind: part.button ? 'button' : 'link',
      name,
      text: name,
      href: part.button ? null : (part.href ?? '/sizes'),
      submit: false,
      disabled: false,
      menu: part.menu ?? false,
      lines: 1,
    },
  });

test('a control that acted on the original and now only leads away is a finding', () => {
  const found = actionNowLinkFindings(
    [had('action', 'Size guide')],
    [at(390, [control('size  GUIDE')])],
  );
  assert.equal(found.length, 1);
  assert.equal(found[0]?.rule, 'ux/action-now-link');
  assert.equal(found[0]?.severity, 'review');
  assert.deepEqual(found[0]?.message.params, { name: 'size  GUIDE' });
  assert.deepEqual(found[0]?.widths, [390]);
});

test('twins: a button too, a menu opener, a link on both, a # link and a hidden link are quiet', () => {
  const acted = [had('action', 'Size guide')];
  const quiet = (items: InventoryItem[], nodes: ReturnType<typeof node>[]) =>
    assert.deepEqual(actionNowLinkFindings(items, [at(390, nodes)]), []);
  quiet(acted, [control('Size guide'), control('Size guide', { button: true })]);
  quiet(acted, [control('Size guide', { menu: true })]);
  quiet([...acted, had('link', 'Size guide')], [control('Size guide')]);
  for (const href of ['', '#', '#sizes', 'javascript:void(0)']) {
    quiet(acted, [control('Size guide', { href })]);
  }
  quiet(acted, [{ ...control('Size guide'), hidden: true }]);
});
