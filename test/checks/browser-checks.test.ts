import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import {
  BROWSER_RULES,
  type Browser,
  type BrowserInput,
  type BrowserRules,
  browserChecks,
  type CatalogComponent,
  type DeepFacts,
  type DeepRule,
  MAX_FINDINGS_PER_RULE,
  type RawFinding,
  ruleFinding,
  runRules,
  type StatesInput,
  type StatesRule,
  type Visit,
  type VisitInput,
  type VisitRule,
  visitPlan,
} from '../../src/checks/index.ts';
import type { DraftOption } from '../../src/shared/index.ts';
import { fakeBrowser, t } from '../helpers/draft/checks.ts';
import { node, page, text, visit } from './rules/facts.ts';

const DIR = join('drafts', 'shop', 'v1');
const BUTTON: CatalogComponent = { name: 'Button', category: 'action', props: [], styling: [] };

const input = (over: Partial<BrowserInput> = {}): BrowserInput => ({
  versionDir: DIR,
  states: ['filled'],
  ids: [],
  sources: [],
  catalog: [BUTTON],
  deep: false,
  screen: null,
  baseline: 'filled',
  defaultState: 'filled',
  pages: 1,
  t,
  ...over,
});

const NO_RULES: BrowserRules = { visit: [], states: [], deep: [], deepWidth: [] };

const DEEP: DeepFacts = {
  longText: { clipped: [], over: [] },
  longNumber: { clipped: [], over: [] },
  motion: null,
  orientation: null,
  contrast: [],
};

/** Facts of an empty page at the visit's size. */
const factsOf = (shown: Visit) =>
  page([], { viewport: [shown.width, shown.height], scrollWidth: shown.width });

const message = { key: 'checkRule.x', params: {} };

/** A visit rule that keeps what it was given and reports one page-level finding. */
function spy(id: string) {
  const inputs: VisitInput[] = [];
  const rule: VisitRule = {
    id,
    run(given) {
      inputs.push(given);
      return [
        ruleFinding(given, { rule: id, severity: 'review', node: null, message, hint: message }),
      ];
    },
  };
  return { rule, inputs };
}

const where = (inputs: VisitInput[]) => inputs.map((one) => [one.seen.state, one.seen.width]);
const placesOf = (findings: RawFinding[], rule: string) =>
  findings
    .filter((finding) => finding.rule === rule)
    .map((finding) => [finding.states[0], finding.widths[0]]);

test('every state is visited at 390 and 1280 with their passes, and at 600, 768, 1024 and 1920 with a screenshot', async () => {
  const fake = fakeBrowser();
  const result = await browserChecks(
    fake.browser,
    input({ states: ['filled', 'empty'] }),
    NO_RULES,
  );
  assert.deepEqual(
    fake.visits.map((one) => [one.state, one.width, one.height, one.passes]),
    [
      ['filled', 390, 844, ['reflow', 'focus', 'states', 'spacing', 'reveal', 'graphics']],
      ['filled', 1280, 900, ['focus', 'states', 'spacing', 'reveal', 'graphics', 'press', 'forms']],
      ['filled', 600, 960, []],
      ['filled', 768, 1024, []],
      ['filled', 1024, 768, []],
      ['filled', 1920, 1080, []],
      ['empty', 390, 844, ['reflow', 'focus', 'states', 'spacing', 'reveal', 'graphics']],
      ['empty', 1280, 900, ['focus', 'states', 'spacing', 'reveal', 'graphics', 'press', 'forms']],
      ['empty', 600, 960, []],
      ['empty', 768, 1024, []],
      ['empty', 1024, 768, []],
      ['empty', 1920, 1080, []],
    ],
  );
  assert.equal(fake.visits[0]?.page, join(DIR, 'build', 'html', 'index.html'));
  assert.equal(fake.visits[1]?.screenshot, join(DIR, 'build', 'shots', 'filled-1280.png'));
  assert.deepEqual(
    result.shots.map((shot) => shot.file),
    [
      'build/shots/filled-390.png',
      'build/shots/filled-1280.png',
      'build/shots/filled-600.png',
      'build/shots/filled-768.png',
      'build/shots/filled-1024.png',
      'build/shots/filled-1920.png',
      'build/shots/empty-390.png',
      'build/shots/empty-1280.png',
      'build/shots/empty-600.png',
      'build/shots/empty-768.png',
      'build/shots/empty-1024.png',
      'build/shots/empty-1920.png',
    ],
  );
  assert.equal(result.browser, 'fake');
  assert.equal(result.truncated, false);
});

test('a craft board and the option values keep to the two main widths', async () => {
  const craft = fakeBrowser();
  await browserChecks(craft.browser, input({ kind: 'craft', deep: true }), NO_RULES);
  assert.ok(craft.visits.every((one) => one.width === 390 || one.width === 1280));
  const options = fakeBrowser();
  await browserChecks(
    options.browser,
    input({
      options: [
        {
          id: 'columns',
          label: 'Columns',
          default: '3',
          values: [
            { id: '2', label: '2' },
            { id: '3', label: '3' },
          ],
        },
      ],
    }),
    NO_RULES,
  );
  const valued = options.visits.filter((one) => Object.keys(one.options).length > 0);
  assert.deepEqual(
    valued.map((one) => one.width),
    [390, 1280],
  );
});

test('the card picture is asked only of the default state at 1280', async () => {
  const fake = fakeBrowser();
  await browserChecks(
    fake.browser,
    input({ states: ['filled', 'empty'], defaultState: 'empty' }),
    NO_RULES,
  );
  const asked = fake.visits.filter((one) => one.card !== null);
  assert.equal(asked.length, 1);
  assert.equal(asked[0]?.state, 'empty');
  assert.equal(asked[0]?.width, 1280);
  assert.equal(asked[0]?.card, join(DIR, 'build', 'shots', 'card.webp'));
});

test('the option values and the deep widths ask for no card picture', async () => {
  const fake = fakeBrowser();
  await browserChecks(
    fake.browser,
    input({
      deep: true,
      options: [
        {
          id: 'columns',
          label: 'Columns',
          default: '3',
          values: [
            { id: '2', label: '2' },
            { id: '3', label: '3' },
          ],
        },
      ],
    }),
    NO_RULES,
  );
  const withOptions = fake.visits.filter((one) => Object.keys(one.options).length > 0);
  assert.ok(withOptions.length > 0);
  assert.ok(withOptions.every((one) => one.card === null));
  const asked = fake.visits.filter((one) => one.card !== null);
  assert.equal(asked.length, 1);
  assert.deepEqual(asked[0]?.options, {});
});

test('deep adds its pass at 390 and 1280, and the deep widths with no pass and no screenshot', async () => {
  assert.deepEqual(
    visitPlan(true).map((plan) => [plan.width, plan.height, plan.passes, plan.shot]),
    [
      [390, 844, ['reflow', 'focus', 'states', 'spacing', 'reveal', 'graphics', 'deep'], true],
      [
        1280,
        900,
        ['focus', 'states', 'spacing', 'reveal', 'graphics', 'press', 'forms', 'deep', 'views'],
        true,
      ],
      [600, 960, [], true],
      [768, 1024, [], true],
      [1024, 768, [], true],
      [1920, 1080, [], true],
      [1440, 900, [], false],
      [2560, 1440, [], false],
    ],
  );
  const fake = fakeBrowser();
  const result = await browserChecks(fake.browser, input({ deep: true }), NO_RULES);
  assert.deepEqual(
    fake.visits.map((one) => [one.width, one.screenshot === null]),
    [
      [390, false],
      [1280, false],
      [600, false],
      [768, false],
      [1024, false],
      [1920, false],
      [1440, true],
      [2560, true],
    ],
  );
  assert.deepEqual(
    result.shots.map((shot) => shot.width),
    [390, 1280, 600, 768, 1024, 1920],
  );
});

test('each visit with facts gets the rules with its screen, state kind, catalog and components', async () => {
  const fake = fakeBrowser((shown) => ({
    facts: factsOf(shown),
    usage: [{ id: 'sections/Hero:section/Button', component: 'Button', props: {} }],
  }));
  const all = spy('ui/any');
  const wide = spy('ui/page-overflow');
  const result = await browserChecks(
    fake.browser,
    input({ states: ['filled', 'empty-orders'], screen: 'form', deep: true }),
    { visit: [all.rule, wide.rule], states: [], deep: [], deepWidth: ['ui/page-overflow'] },
  );
  // Every visit rule at the main widths; at the deep widths only those named for them.
  assert.deepEqual(where(all.inputs), [
    ['filled', 390],
    ['filled', 1280],
    ['empty-orders', 390],
    ['empty-orders', 1280],
  ]);
  assert.deepEqual(where(wide.inputs), [
    ['filled', 390],
    ['filled', 1280],
    ['filled', 600],
    ['filled', 768],
    ['filled', 1024],
    ['filled', 1920],
    ['filled', 1440],
    ['filled', 2560],
    ['empty-orders', 390],
    ['empty-orders', 1280],
    ['empty-orders', 600],
    ['empty-orders', 768],
    ['empty-orders', 1024],
    ['empty-orders', 1920],
    ['empty-orders', 1440],
    ['empty-orders', 2560],
  ]);
  assert.deepEqual(
    all.inputs.map((one) => [one.stateKind, one.screen, one.catalog, one.facts.viewport[0]]),
    [
      ['baseline', 'form', [BUTTON], 390],
      ['baseline', 'form', [BUTTON], 1280],
      ['empty', 'form', [BUTTON], 390],
      ['empty', 'form', [BUTTON], 1280],
    ],
  );
  const first = all.inputs[0];
  assert.equal(first?.report.facts, first?.facts);
  assert.equal(first?.seen.components.get('sections/Hero:section/Button'), 'Button');
  // Their findings come back with the visit's state and width.
  assert.deepEqual(placesOf(result.findings, 'ui/page-overflow'), where(wide.inputs));
  assert.equal(placesOf(result.findings, 'ui/any').length, 4);
});

test('state rules run once per main width: the baseline against the other states', async () => {
  const calls: StatesInput[] = [];
  const statesRule: StatesRule = {
    id: 'ux/states',
    run(given) {
      calls.push(given);
      return [];
    },
  };
  const rules = { ...NO_RULES, states: [statesRule] };
  const states = ['empty', 'filled', 'loading'];
  const fake = fakeBrowser((shown) => ({ facts: factsOf(shown) }));
  await browserChecks(fake.browser, input({ states, deep: true }), rules);
  assert.deepEqual(
    calls.map((call) => [
      call.width,
      call.baseline.seen.state,
      call.baseline.seen.width,
      call.visits.map((one) => [one.seen.state, one.seen.width, one.stateKind]),
    ]),
    [
      [
        390,
        'filled',
        390,
        [
          ['empty', 390, 'empty'],
          ['loading', 390, 'loading'],
        ],
      ],
      [
        1280,
        'filled',
        1280,
        [
          ['empty', 1280, 'empty'],
          ['loading', 1280, 'loading'],
        ],
      ],
    ],
  );

  // Where the baseline measured nothing, the state rules have nothing to compare with.
  calls.length = 0;
  const blank = fakeBrowser((shown) => ({
    facts: shown.state === 'filled' && shown.width === 390 ? null : factsOf(shown),
  }));
  await browserChecks(blank.browser, input({ states }), rules);
  assert.deepEqual(
    calls.map((call) => call.width),
    [1280],
  );
});

test('deep rules run on the visits that bring deep facts', async () => {
  const seen: [string, number, DeepFacts][] = [];
  const deepRule: DeepRule = {
    id: 'ui/long-text',
    run({ visit: given, deep }) {
      seen.push([given.seen.state, given.seen.width, deep]);
      return [];
    },
  };
  const rules = { ...NO_RULES, deep: [deepRule] };
  const answer = (shown: Visit) => ({
    facts: factsOf(shown),
    deep: shown.passes.includes('deep') ? DEEP : null,
  });
  await browserChecks(fakeBrowser(answer).browser, input({ deep: true }), rules);
  assert.deepEqual(seen, [
    ['filled', 390, DEEP],
    ['filled', 1280, DEEP],
  ]);
  seen.length = 0;
  await browserChecks(fakeBrowser(answer).browser, input(), rules);
  assert.deepEqual(seen, []);
});

test('a page that did not load gives its runtime findings and no rule runs', async () => {
  const all = spy('ui/any');
  const fake = fakeBrowser(() => ({ rendered: false }));
  const result = await browserChecks(fake.browser, input({ deep: true }), {
    ...NO_RULES,
    visit: [all.rule],
    deepWidth: ['ui/any'],
  });
  assert.deepEqual(all.inputs, []);
  // The deep widths add no runtime findings of their own.
  assert.deepEqual(
    result.findings.map((finding) => [finding.rule, finding.widths]),
    [
      ['runtime/blank', [390]],
      ['runtime/blank', [1280]],
    ],
  );
});

test('a blank page with empty facts: every rule of the book is silent, only runtime/blank stays', async () => {
  const fake = fakeBrowser((shown) => ({
    rendered: false,
    facts: factsOf(shown),
    deep: shown.passes.includes('deep') ? DEEP : null,
  }));
  const states = ['filled', 'empty', 'loading', 'error'];
  const result = await browserChecks(fake.browser, input({ states, deep: true }), BROWSER_RULES);
  assert.deepEqual([...new Set(result.findings.map((finding) => finding.rule))], ['runtime/blank']);
});

test('facts cut at the node cap are reported, and the rules still run on them', async () => {
  const all = spy('ui/any');
  const fake = fakeBrowser((shown) => ({
    facts: page([], { viewport: [shown.width, shown.height], truncated: shown.width === 1440 }),
  }));
  const rules = { ...NO_RULES, visit: [all.rule], deepWidth: ['ui/any'] };
  const cut = await browserChecks(fake.browser, input({ deep: true }), rules);
  assert.equal(cut.truncated, true);
  assert.equal(all.inputs.length, 8);
  const whole = await browserChecks(fake.browser, input(), rules);
  assert.equal(whole.truncated, false);
});

test('runRules keeps at most MAX_FINDINGS_PER_RULE findings of one rule on one visit', () => {
  const many: VisitRule = {
    id: 'ui/any',
    run(input) {
      return Array.from({ length: 12 }, () =>
        ruleFinding(input, {
          rule: 'ui/any',
          severity: 'review',
          node: 0,
          message: { key: 'checkRule.x', params: {} },
          hint: { key: 'checkHint.x', params: {} },
        }),
      );
    },
  };
  const rules: BrowserRules = { visit: [many], states: [], deep: [], deepWidth: [] };
  const found = runRules([visit(page([node({ text: text('Hello') })]))], rules);
  assert.equal(found.length, MAX_FINDINGS_PER_RULE);
  assert.equal(MAX_FINDINGS_PER_RULE, 5);
});

test('runRules: deep widths take only their rules and no deep rule; states group by width', () => {
  const all = spy('ui/any');
  const wide = spy('ui/clipped-text');
  let deepRuns = 0;
  const deepRule: DeepRule = {
    id: 'ui/long-number',
    run() {
      deepRuns += 1;
      return [];
    },
  };
  const widths: number[] = [];
  const statesRule: StatesRule = {
    id: 'ux/state-shift',
    run(given) {
      widths.push(given.width, given.visits.length);
      return [];
    },
  };
  const at = (width: number, state: string, kind: VisitInput['stateKind']) =>
    visit(page([node({ text: text('Hello') })], { viewport: [width, 900] }), {
      seen: { state, width },
      stateKind: kind,
      report: { deep: DEEP },
    });
  const rules: BrowserRules = {
    visit: [all.rule, wide.rule],
    states: [statesRule],
    deep: [deepRule],
    deepWidth: ['ui/clipped-text'],
  };
  const visits = [
    at(390, 'filled', 'baseline'),
    at(1440, 'filled', 'baseline'),
    at(390, 'error', 'error'),
  ];
  const findings = runRules(visits, rules);
  assert.deepEqual(where(all.inputs), [
    ['filled', 390],
    ['error', 390],
  ]);
  assert.deepEqual(where(wide.inputs), [
    ['filled', 390],
    ['filled', 1440],
    ['error', 390],
  ]);
  assert.equal(deepRuns, 2);
  // 390 has a baseline and one other state; 1280 has no visit at all.
  assert.deepEqual(widths, [390, 1]);
  assert.equal(findings.length, 5);
});

/** The passes that use the page: they change it, so each runs once a state. */
const USES = ['press', 'forms', 'views'];

test('the uses run once a state at 1280: press and forms always, views with --deep, none for an option value', async () => {
  const usesOf = async (deep: boolean) => {
    const fake = fakeBrowser();
    const columns = {
      id: 'columns',
      label: 'Columns',
      default: '3',
      values: [
        { id: '2', label: '2' },
        { id: '3', label: '3' },
      ],
    };
    await browserChecks(fake.browser, input({ deep, options: [columns] }), NO_RULES);
    return fake.visits
      .filter((one) => one.width === 1280)
      .map((one) => [one.options, one.passes.filter((pass) => USES.includes(pass))]);
  };
  assert.deepEqual(await usesOf(false), [
    [{}, ['press', 'forms']],
    [{ columns: '2' }, []],
  ]);
  assert.deepEqual(await usesOf(true), [
    [{}, ['press', 'forms', 'views']],
    [{ columns: '2' }, []],
  ]);
});

/** A message of the book: a view's finding is put into words inside the view's own. */
const PRESSED = { key: 'checkRule.uxDeadControl', params: { name: 'Weekly' } };

/** A visit rule that reports the first node of the facts it is given, when there is one. */
const firstNode: VisitRule = {
  id: 'ui/any',
  run(given) {
    if (given.facts.nodes.length === 0) return [];
    return [
      ruleFinding(given, {
        rule: 'ui/any',
        severity: 'review',
        node: 0,
        message: PRESSED,
        hint: message,
      }),
    ];
  },
};

test('a finding in a view a link opened says which view; without --deep no view is read', async () => {
  const billing = (shown: Visit) =>
    page([node({ ks: 'sections/Billing:table' })], { viewport: [shown.width, shown.height] });
  // The fake gives a view only to a visit that asks for the views pass, as the browser does.
  const answer = (shown: Visit) => ({
    facts: factsOf(shown),
    views: shown.passes.includes('views') ? [{ name: 'Billing', facts: billing(shown) }] : [],
  });
  const rules = { ...NO_RULES, visit: [firstNode] };
  const deep = await browserChecks(fakeBrowser(answer).browser, input({ deep: true }), rules);
  assert.deepEqual(
    deep.findings.map((finding) => [
      finding.message,
      finding.element,
      finding.states,
      finding.widths,
    ]),
    [
      [
        {
          key: 'checkRule.inView',
          params: { view: 'Billing', message: t(PRESSED.key, PRESSED.params) },
        },
        'sections/Billing:table',
        ['filled'],
        [1280],
      ],
    ],
  );
  const normal = fakeBrowser(answer);
  const plain = await browserChecks(normal.browser, input(), rules);
  assert.deepEqual(plain.findings, []);
  assert.ok(normal.visits.every((one) => !one.passes.includes('views')));
});

test('a finding the state shows already is not repeated for a view', async () => {
  const nav = (shown: Visit) =>
    page([node({ ks: 'sections/Nav:nav' })], { viewport: [shown.width, shown.height] });
  const fake = fakeBrowser((shown) => ({
    facts: nav(shown),
    views: shown.passes.includes('views') ? [{ name: 'Billing', facts: nav(shown) }] : [],
  }));
  const rules = { ...NO_RULES, visit: [firstNode] };
  const result = await browserChecks(fake.browser, input({ deep: true }), rules);
  assert.deepEqual(
    result.findings.map((finding) => [finding.message.key, finding.widths]),
    [
      [PRESSED.key, [390]],
      [PRESSED.key, [1280]],
    ],
  );
});

test('what the caps of the uses left out is the most any visit left out, for the notes', async () => {
  const fake = fakeBrowser((shown) => ({
    facts: factsOf(shown),
    leftOut:
      shown.width !== 1280
        ? { forms: 0, views: 0 }
        : shown.state === 'filled'
          ? { forms: 1, views: 2 }
          : { forms: 3, views: 0 },
  }));
  const cut = await browserChecks(
    fake.browser,
    input({ states: ['filled', 'empty'], deep: true }),
    NO_RULES,
  );
  assert.deepEqual(cut.leftOut, { forms: 3, views: 2 });
  const whole = await browserChecks(fakeBrowser().browser, input(), NO_RULES);
  assert.deepEqual(whole.leftOut, { forms: 0, views: 0 });
});

/** A browser whose later visits end before earlier ones, and that counts the most open at once. */
function slowStart() {
  const fake = fakeBrowser((shown) => ({ facts: factsOf(shown) }));
  let running = 0;
  let most = 0;
  let started = 0;
  const browser: Browser = {
    async open() {
      const session = await fake.browser.open();
      return {
        ...session,
        async visit(shown) {
          const order = started;
          started += 1;
          running += 1;
          most = Math.max(most, running);
          await delay(Math.max(0, 10 - order) * 2);
          const report = await session.visit(shown);
          running -= 1;
          return report;
        },
      };
    },
  };
  return { browser, most: () => most };
}

test('visits run up to `pages` at once and the answer is the same as one at a time', async () => {
  const options: DraftOption[] = [
    {
      id: 'columns',
      label: 'Columns',
      default: '3',
      values: [
        { id: '2', label: '2' },
        { id: '3', label: '3' },
      ],
    },
  ];
  const rules: BrowserRules = { ...NO_RULES, visit: [spy('ui/each-visit').rule] };
  const states = ['filled', 'empty'];
  const one = slowStart();
  const many = slowStart();
  const first = await browserChecks(one.browser, input({ states, options, pages: 1 }), rules);
  const second = await browserChecks(many.browser, input({ states, options, pages: 3 }), rules);

  assert.ok(first.findings.length >= 6);
  assert.deepEqual(second, first);
  assert.equal(one.most(), 1);
  assert.equal(many.most(), 3);
});
