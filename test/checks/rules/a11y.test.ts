import assert from 'node:assert/strict';
import { test } from 'node:test';
import { A11Y_REFLOW } from '../../../src/checks/domain/guidelines/a11y.ts';
import {
  type FieldFacts,
  type FocusStop,
  guidelineFor,
  type NodeStyle,
  type RawFinding,
  VISIT_RULES,
  type VisitInput,
} from '../../../src/checks/index.ts';
import { t } from '../../helpers/translate.ts';
import { node, page, text, visit } from './facts.ts';

function run(id: string, input: VisitInput): RawFinding[] {
  const rule = VISIT_RULES.find((entry) => entry.id === id);
  assert.ok(rule, `rule ${id} is registered`);
  return rule.run(input);
}

/** The parts of a finding a test is about. */
function brief(findings: RawFinding[]) {
  return findings.map((f) => ({
    rule: f.rule,
    severity: f.severity,
    element: f.element,
    message: f.message.key,
    hint: f.hint.key,
  }));
}

function field(part: Partial<FieldFacts> = {}): FieldFacts {
  return {
    control: 'input',
    type: 'text',
    name: '',
    value: '',
    placeholder: '',
    required: false,
    invalid: false,
    autocomplete: '',
    label: 'visible',
    labelText: '',
    labelBox: null,
    described: [],
    group: -1,
    groupName: '',
    form: -1,
    mark: null,
    unreachable: false,
    inRow: false,
    groupLabelBox: null,
    ...part,
  };
}

function stop(part: Partial<FocusStop> = {}): FocusStop {
  return {
    node: 0,
    changed: true,
    ring: null,
    ringGround: null,
    defaultRing: false,
    covered: 'none',
    ...part,
  };
}

const empty = visit(page([]));

test('every a11y rule has a guideline entry and gives nothing on an empty page', () => {
  const ids = [
    'a11y/reflow',
    'a11y/text-spacing',
    'a11y/focus-visible',
    'a11y/focus-hidden',
    'a11y/focus-order',
    'a11y/control-contrast',
    'a11y/graphic-contrast',
    'a11y/focus-contrast',
    'a11y/contrast-unsure',
    'a11y/error-text',
    'a11y/autocomplete',
  ];
  for (const id of ids) {
    assert.ok(guidelineFor(id), `${id} has an entry`);
    assert.deepEqual(run(id, empty), [], id);
  }
  assert.equal(guidelineFor('a11y/focus-order')?.basis, 'heuristic');
});

test('reflow reports the elements past the edge at 320', () => {
  const facts = page([node({ ks: 'a', tag: 'div' }), node({ tag: 'span' })], {
    reflow: { scrollWidth: 400, over: [0] },
  });
  assert.deepEqual(brief(run('a11y/reflow', visit(facts))), [
    {
      rule: 'a11y/reflow',
      severity: 'fix',
      element: 'a',
      message: 'checkRule.a11yReflow',
      hint: 'checkHint.a11yReflow',
    },
  ]);
});

test('reflow stays silent when 390 overflows, when 320 fits, and without the pass', () => {
  const overflowing = page([node()], {
    scrollWidth: 500,
    reflow: { scrollWidth: 500, over: [0] },
  });
  assert.deepEqual(run('a11y/reflow', visit(overflowing)), []);
  const fits = page([node()], { reflow: { scrollWidth: 320, over: [0] } });
  assert.deepEqual(run('a11y/reflow', visit(fits)), []);
  assert.deepEqual(run('a11y/reflow', visit(page([node()]))), []);
});

test('reflow skips tables, code and media, and what sits inside them', () => {
  const nodes = [
    node({ tag: 'table' }),
    node({ tag: 'td', parent: 0 }),
    node({ tag: 'pre' }),
    node({ tag: 'img' }),
    node({ tag: 'p' }),
  ];
  const facts = page(nodes, { reflow: { scrollWidth: 600, over: [0, 1, 2, 3, 4] } });
  assert.deepEqual(
    brief(run('a11y/reflow', visit(facts))).map((f) => f.rule),
    ['a11y/reflow'],
  );
});

test('reflow reports at most the cap', () => {
  const nodes = Array.from({ length: A11Y_REFLOW.thresholds.cap + 3 }, () => node());
  const over = nodes.map((_, index) => index);
  const facts = page(nodes, { reflow: { scrollWidth: 600, over } });
  assert.equal(run('a11y/reflow', visit(facts)).length, A11Y_REFLOW.thresholds.cap);
});

test('text-spacing reports each clipped node once, and nothing for a clean or missing pass', () => {
  const facts = page([node({ ks: 'a' }), node({ ks: 'b' })], {
    spacing: { clipped: [0, 1, 0], overlapping: [] },
  });
  assert.deepEqual(brief(run('a11y/text-spacing', visit(facts))), [
    {
      rule: 'a11y/text-spacing',
      severity: 'fix',
      element: 'a',
      message: 'checkRule.a11yTextSpacing',
      hint: 'checkHint.a11yTextSpacing',
    },
    {
      rule: 'a11y/text-spacing',
      severity: 'fix',
      element: 'b',
      message: 'checkRule.a11yTextSpacing',
      hint: 'checkHint.a11yTextSpacing',
    },
  ]);
  const clean = page([node()], { spacing: { clipped: [], overlapping: [] } });
  assert.deepEqual(run('a11y/text-spacing', visit(clean)), []);
  assert.deepEqual(run('a11y/text-spacing', visit(page([node()]))), []);
});

test('text-spacing names two texts that overlap, with a hint that has its text', () => {
  const facts = page(
    [node({ ks: 'a', text: text('Termin') }), node({ ks: 'b', text: text('Kwota') })],
    {
      spacing: { clipped: [], overlapping: [[0, 1]] },
    },
  );
  const [finding] = run('a11y/text-spacing', visit(facts));
  assert.ok(finding);
  assert.match(t(finding.message.key, finding.message.params), /"Termin" and "Kwota" overlap/);
  assert.match(t(finding.hint.key, finding.hint.params), /grow with their text/);
});

test('focus-visible reports a stop that shows no change', () => {
  const facts = page([node({ ks: 'a' }), node({ ks: 'b' })], {
    focus: [stop({ node: 0, changed: false }), stop({ node: 1 })],
  });
  assert.deepEqual(brief(run('a11y/focus-visible', visit(facts))), [
    {
      rule: 'a11y/focus-visible',
      severity: 'fix',
      element: 'a',
      message: 'checkRule.a11yFocusVisible',
      hint: 'checkHint.a11yFocusVisible',
    },
  ]);
});

test('focus-hidden is fix when fully covered and review when partly', () => {
  const facts = page([node({ ks: 'a' }), node({ ks: 'b' }), node({ ks: 'c' })], {
    focus: [
      stop({ node: 0, covered: 'fully' }),
      stop({ node: 1, covered: 'partly' }),
      stop({ node: 2, covered: 'none' }),
    ],
  });
  assert.deepEqual(
    brief(run('a11y/focus-hidden', visit(facts))).map((f) => [f.element, f.severity]),
    [
      ['a', 'fix'],
      ['b', 'review'],
    ],
  );
});

test('focus-order reports a stop clearly above the previous one in the same column', () => {
  const nodes = [
    node({ ks: 'a', box: [0, 400, 100, 20] }),
    node({ ks: 'b', box: [10, 100, 100, 20] }),
  ];
  const facts = page(nodes, { focus: [stop({ node: 0 }), stop({ node: 1 })] });
  assert.deepEqual(brief(run('a11y/focus-order', visit(facts))), [
    {
      rule: 'a11y/focus-order',
      severity: 'review',
      element: 'b',
      message: 'checkRule.a11yFocusOrder',
      hint: 'checkHint.a11yFocusOrder',
    },
  ]);
});

test('focus-order stays silent for a normal order, another column, a fixed bar', () => {
  const down = page([node({ box: [0, 100, 100, 20] }), node({ box: [0, 200, 100, 20] })], {
    focus: [stop({ node: 0 }), stop({ node: 1 })],
  });
  assert.deepEqual(run('a11y/focus-order', visit(down)), []);
  const other = page([node({ box: [0, 400, 100, 20] }), node({ box: [300, 100, 50, 20] })], {
    focus: [stop({ node: 0 }), stop({ node: 1 })],
  });
  assert.deepEqual(run('a11y/focus-order', visit(other)), []);
  const bar = page(
    [
      node({ box: [0, 400, 100, 20] }),
      node({ box: [0, 0, 100, 20], style: { position: 'fixed' } }),
    ],
    { focus: [stop({ node: 0 }), stop({ node: 1 })] },
  );
  assert.deepEqual(run('a11y/focus-order', visit(bar)), []);
});

const FAINT: Partial<NodeStyle> = {
  background: '#f4f4f4ff',
  borderColor: '#e0e0e0ff',
  border: [1, 1, 1, 1],
};

type NodePart = NonNullable<Parameters<typeof node>[0]>;

function lowContrastField(label: FieldFacts['label'], extra: NodePart = {}) {
  return node({
    ks: 'f',
    tag: 'input',
    field: field({ label }),
    ...extra,
    style: { ...FAINT, ...extra.style },
  });
}

test('control-contrast is fix without a visible label and review with one', () => {
  const unlabeled = page([node(), lowContrastField('none', { parent: 0 })]);
  assert.deepEqual(brief(run('a11y/control-contrast', visit(unlabeled))), [
    {
      rule: 'a11y/control-contrast',
      severity: 'fix',
      element: 'f',
      message: 'checkRule.a11yControlContrast',
      hint: 'checkHint.a11yControlContrast',
    },
  ]);
  const labeled = page([node(), lowContrastField('visible', { parent: 0 })]);
  assert.equal(run('a11y/control-contrast', visit(labeled))[0]?.severity, 'review');
});

test('control-contrast reads an edge the wrapper of one field draws around it, as a notched outline', () => {
  // A form field: the wrapper holds the input's box and three outline pieces beside it.
  const outlined = (colour: string, second = false) =>
    page([
      node(),
      node({ ks: 'wrap', parent: 0 }),
      node({ ks: 'infix', parent: 1 }),
      node({ ks: 'f', tag: 'input', parent: 2, field: field({ label: 'none' }) }),
      node({ parent: 1, style: { border: [1, 0, 1, 1], borderColor: colour } }),
      node({ parent: 1, style: { border: [1, 0, 1, 0], borderColor: colour } }),
      node({ parent: 1, style: { border: [1, 1, 1, 0], borderColor: colour } }),
      ...(second
        ? [node({ ks: 'g', tag: 'input', parent: 1, field: field({ label: 'none' }) })]
        : []),
    ]);
  assert.deepEqual(run('a11y/control-contrast', visit(outlined('#79747eff'))), []);
  // A faint outline is still a finding; so is a wrapper that holds two fields: its lines are no one's.
  assert.equal(run('a11y/control-contrast', visit(outlined('#e0e0e0ff'))).length, 1);
  assert.equal(run('a11y/control-contrast', visit(outlined('#79747eff', true))).length, 2);
});

test('control-contrast stays silent for a dark border or a strong fill', () => {
  const border = page([
    node(),
    lowContrastField('none', { parent: 0, style: { borderColor: '#767676ff' } }),
  ]);
  assert.deepEqual(run('a11y/control-contrast', visit(border)), []);
  const fill = page([
    node(),
    lowContrastField('none', { parent: 0, style: { background: '#333333ff' } }),
  ]);
  assert.deepEqual(run('a11y/control-contrast', visit(fill)), []);
});

test('control-contrast compares with the parent ground, and treats a role switch as a control', () => {
  const facts = page([
    node({ style: { ground: '#222222ff' } }),
    node({
      ks: 's',
      tag: 'div',
      role: 'switch',
      parent: 0,
      style: { background: '#f4f4f4ff', ground: '#f4f4f4ff' },
    }),
  ]);
  assert.deepEqual(run('a11y/control-contrast', visit(facts)), []);
  const light = page([
    node(),
    node({ tag: 'div', role: 'switch', parent: 0, style: { background: '#f4f4f4ff' } }),
  ]);
  assert.equal(run('a11y/control-contrast', visit(light)).length, 1);
});

test('control-contrast leaves a native checkbox alone', () => {
  const facts = page([
    node(),
    node({ tag: 'input', parent: 0, field: field({ type: 'checkbox' }) }),
  ]);
  assert.deepEqual(run('a11y/control-contrast', visit(facts)), []);
});

test('control-contrast inside a kit component is review with the kitInternal hint', () => {
  const ks = 'sections/Form:Input';
  const facts = page([node(), lowContrastField('none', { parent: 0, ks })]);
  const input = visit(facts, {
    seen: { components: new Map([[ks, 'Input']]) },
    report: { usage: [{ id: ks, component: 'Input', props: {} }] },
  });
  const [finding] = run('a11y/control-contrast', input);
  assert.equal(finding?.severity, 'review');
  assert.deepEqual(finding?.hint, { key: 'checkHint.kitInternal', params: { component: 'Input' } });
});

test('graphic-contrast reports a graphic most of whose pixels do not stand out', () => {
  const facts = page([node(), node({ ks: 'logo', role: 'img', parent: 0 })], {
    graphics: [{ node: 1, covered: 200, share: 0.9 }],
  });
  assert.deepEqual(brief(run('a11y/graphic-contrast', visit(facts))), [
    {
      rule: 'a11y/graphic-contrast',
      severity: 'fix',
      element: 'logo',
      message: 'checkRule.a11yGraphicContrast',
      hint: 'checkHint.a11yGraphicContrast',
    },
  ]);
});

test('graphic-contrast is silent for a graphic that reads, or with no graphics measured', () => {
  const nodes = [node(), node({ ks: 'logo', role: 'img', parent: 0 })];
  const reads = page(nodes, { graphics: [{ node: 1, covered: 200, share: 0.2 }] });
  assert.deepEqual(run('a11y/graphic-contrast', visit(reads)), []);
  assert.deepEqual(run('a11y/graphic-contrast', visit(page(nodes))), []);
});

test('focus-contrast reports a custom ring under 3:1, not the default ring', () => {
  const facts = page([node({ ks: 'a' }), node({ ks: 'b' }), node({ ks: 'c' })], {
    focus: [
      stop({ node: 0, ring: '#dddddd', ringGround: '#ffffffff' }),
      stop({ node: 1, ring: '#dddddd', ringGround: '#ffffffff', defaultRing: true }),
      stop({ node: 2, ring: '#1d4ed8', ringGround: '#ffffffff' }),
    ],
  });
  assert.deepEqual(brief(run('a11y/focus-contrast', visit(facts))), [
    {
      rule: 'a11y/focus-contrast',
      severity: 'fix',
      element: 'a',
      message: 'checkRule.a11yFocusContrast',
      hint: 'checkHint.a11yFocusContrast',
    },
  ]);
  const none = page([node()], { focus: [stop({ ring: null })] });
  assert.deepEqual(run('a11y/focus-contrast', visit(none)), []);
});

test('focus-contrast names the ring, the ground and their ratio in its hint', () => {
  const low = page([node({ ks: 'a' })], {
    focus: [stop({ node: 0, ring: '#999999ff', ringGround: '#ffffffff' })],
  });
  const [found] = run('a11y/focus-contrast', visit(low));
  assert.equal(found?.severity, 'fix');
  const params = found?.hint.params;
  // Colours without their alpha pair, the ratio to one decimal, as `a11y/state-contrast` writes it.
  assert.equal(params?.ring, '#999999');
  assert.equal(params?.ground, '#ffffff');
  assert.equal(params?.ratio, '2.8');
  assert.equal(params?.min, 3);
  const clear = page([node({ ks: 'a' })], {
    focus: [stop({ node: 0, ring: '#0969daff', ringGround: '#f6f8faff' })],
  });
  assert.deepEqual(run('a11y/focus-contrast', visit(clear)), []);
});

test('contrast-unsure reports each entry, page-level when the node is -1', () => {
  const facts = page([node({ ks: 'a' })]);
  const input = visit(facts, {
    report: {
      contrastUnsure: [
        { node: 0, element: 'a', reason: 'bgImage' },
        { node: -1, element: null, reason: '' },
      ],
    },
  });
  const found = run('a11y/contrast-unsure', input);
  assert.deepEqual(
    found.map((f) => [f.element, f.severity, f.rule]),
    [
      ['a', 'review', 'a11y/contrast-unsure'],
      [null, 'review', 'a11y/contrast-unsure'],
    ],
  );
});

test('contrast-unsure skips text a sideways scroller cuts off, and keeps the rest', () => {
  const nodes = [
    node({ ks: 'a', box: [16, 0, 358, 200], style: { overflowX: 'auto' } }),
    node({ parent: 0, ks: 'b', box: [300, 10, 80, 20] }),
    node({ parent: 0, ks: 'c', box: [20, 10, 80, 20] }),
  ];
  const input = visit(page(nodes), {
    report: {
      contrastUnsure: [
        { node: 1, element: 'b', reason: 'bgImage' },
        { node: 2, element: 'c', reason: 'bgImage' },
      ],
    },
  });
  assert.deepEqual(
    run('a11y/contrast-unsure', input).map((f) => f.element),
    ['c'],
  );
});

test('contrast-unsure names a symbol the check cannot measure; the ground reasons keep their message', () => {
  const facts = page([node({ ks: 'a' }), node({ ks: 'b' })]);
  const input = visit(facts, {
    report: {
      contrastUnsure: [
        { node: 0, element: 'a', reason: 'nonBmp' },
        { node: 1, element: 'b', reason: 'bgImage' },
      ],
    },
  });
  assert.deepEqual(
    run('a11y/contrast-unsure', input).map((f) => [f.element, f.message.key]),
    [
      ['a', 'checkRule.a11yContrastUnsureSymbol'],
      ['b', 'checkRule.a11yContrastUnsure'],
    ],
  );
});

const read = (part: Record<string, unknown> = {}, texts: Record<string, unknown>[] = [{}]) => ({
  node: 0,
  state: 'hover' as const,
  on: false,
  name: 'Weekly',
  texts: texts.map((text) => ({
    node: 0,
    ink: '#ffffffff',
    ground: '#ffffffff',
    large: false,
    unsure: false,
    ...text,
  })),
  fill: null,
  ...part,
});

test('state-contrast fires once per read, at the lowest text under its minimum', () => {
  const facts = page([node({ ks: 'k' })], {
    states: [
      read({}, [{ ink: '#777777ff' }, { ink: '#ffffffff' }]),
      read({ state: 'focus' }, [{ ink: '#ccccccff' }]),
    ],
  });
  const found = run('a11y/state-contrast', visit(facts));
  assert.equal(found.length, 2);
  assert.deepEqual(found[0]?.message, {
    key: 'checkRule.a11yStateContrast',
    params: { name: 'Weekly', ratio: '1.0' },
  });
  assert.deepEqual(found[0]?.hint, { key: 'checkHint.a11yStateContrast', params: { min: 4.5 } });
  assert.equal(found[0]?.severity, 'fix');
  assert.equal(found[0]?.element, 'k');
  assert.equal(found[1]?.message.key, 'checkRule.a11yStateContrastFocus');
});

test('state-contrast is silent for enough contrast, large text at 3, unsure ground and no reads', () => {
  const facts = page([node()], {
    states: [
      read({}, [{ ink: '#000000ff' }]),
      // #888888 is 3.5:1, under 4.5 for small text but over 3 for large text.
      read({}, [{ ink: '#888888ff', large: true, ground: '#ffffffff' }]),
      read({}, [{ ink: '#ffffffff', unsure: true }]),
    ],
  });
  assert.deepEqual(run('a11y/state-contrast', visit(facts)), []);
  assert.deepEqual(run('a11y/state-contrast', visit(page([node()]))), []);
});

const card = 'sections/Plans:Card';
const button = 'sections/Plans:Card/Button';
const cardAndButton = new Map([
  [card, 'Card'],
  [button, 'Button'],
]);

test('state-contrast keeps fix inside a kit component the draft styles', () => {
  const facts = page([node({ ks: card, ownKs: true }), node({ ks: button, parent: 0 })], {
    states: [read({ node: 1 })],
  });
  for (const props of [{ className: 'plans__on' }, { style: null }]) {
    const input = visit(facts, {
      seen: { components: cardAndButton },
      report: { usage: [{ id: button, component: 'Button', props }] },
    });
    assert.equal(run('a11y/state-contrast', input)[0]?.severity, 'fix');
  }
});

test("state-contrast is review when the draft styles only a kit component around the control: a class there styles that one, not the control's states", () => {
  const usage = [
    { id: card, component: 'Card', props: { className: 'plans__card' } },
    { id: button, component: 'Button', props: { variant: 'primary' } },
  ];
  const direct = page([node({ ks: card, ownKs: true }), node({ ks: button, parent: 0 })], {
    states: [read({ node: 1 })],
  });
  // An element the draft draws between them changes nothing.
  const between = page(
    [
      node({ ks: card, ownKs: true }),
      node({ ks: 'sections/Plans:div', parent: 0 }),
      node({ ks: button, parent: 1 }),
    ],
    { states: [read({ node: 2 })] },
  );
  for (const facts of [direct, between]) {
    const found = run(
      'a11y/state-contrast',
      visit(facts, { seen: { components: cardAndButton }, report: { usage } }),
    )[0];
    assert.equal(found?.severity, 'review');
    assert.deepEqual(found?.hint, {
      key: 'checkHint.kitInternal',
      params: { component: 'Button' },
    });
  }
});

test("state-contrast is review inside a kit component the draft does not style: the kit's own look", () => {
  const ks = 'sections/Plans:Button';
  const facts = page([node({ ks, ownKs: true })], { states: [read()] });
  const input = visit(facts, {
    seen: { components: new Map([[ks, 'Button']]) },
    report: { usage: [{ id: ks, component: 'Button', props: { variant: 'primary' } }] },
  });
  const found = run('a11y/state-contrast', input)[0];
  assert.equal(found?.severity, 'review');
  assert.deepEqual(found?.hint, { key: 'checkHint.kitInternal', params: { component: 'Button' } });
});

test('error-text reports an invalid field with no linked text, in an error state only', () => {
  const bare = node({ ks: 'e', field: field({ invalid: true }) });
  const blank = node({
    field: field({ invalid: true, described: [{ text: ' ', box: null, errorMessage: true }] }),
  });
  const linked = node({
    field: field({
      invalid: true,
      described: [{ text: 'Enter an email.', box: [0, 0, 10, 10], errorMessage: true }],
    }),
  });
  const valid = node({ field: field() });
  const facts = page([bare, blank, linked, valid]);
  const found = run('a11y/error-text', visit(facts, { stateKind: 'error' }));
  assert.equal(found.length, 2);
  assert.deepEqual(brief(found.slice(0, 1)), [
    {
      rule: 'a11y/error-text',
      severity: 'fix',
      element: 'e',
      message: 'checkRule.a11yErrorText',
      hint: 'checkHint.a11yErrorText',
    },
  ]);
  assert.deepEqual(run('a11y/error-text', visit(facts)), []);
});

test('error-text keeps fix inside a kit component, because the draft owns the text', () => {
  const ks = 'sections/Form:Input';
  const facts = page([node({ ks, field: field({ invalid: true }) })]);
  const input = visit(facts, {
    stateKind: 'error',
    seen: { components: new Map([[ks, 'Input']]) },
  });
  assert.equal(run('a11y/error-text', input)[0]?.severity, 'fix');
});

test('autocomplete reports a user field with none, matching type, name and label', () => {
  const facts = page([
    node({ ks: 'a', field: field({ type: 'email' }) }),
    node({ ks: 'b', field: field({ name: 'firstName' }) }),
    node({ ks: 'c', field: field({ labelText: 'Postal code' }) }),
    node({ ks: 'd', field: field({ type: 'tel', autocomplete: 'tel' }) }),
    node({ ks: 'e', field: field({ name: 'hotel' }) }),
    node({ ks: 'f', field: field({ type: 'search', name: 'name' }) }),
    node({ ks: 'g', field: field({ labelText: 'Notes' }) }),
  ]);
  assert.deepEqual(
    brief(run('a11y/autocomplete', visit(facts))),
    ['a', 'b', 'c'].map((ks) => ({
      rule: 'a11y/autocomplete',
      severity: 'review',
      element: ks,
      message: 'checkRule.a11yAutocomplete',
      hint: 'checkHint.a11yAutocomplete',
    })),
  );
});

test('autocomplete skips a field inside a search landmark', () => {
  const facts = page([node({ landmark: 'search', field: field({ name: 'name' }) })]);
  assert.deepEqual(run('a11y/autocomplete', visit(facts)), []);
});

test('autocomplete skips the types that take no text: a radio or a checkbox labelled "Phone"', () => {
  for (const type of ['radio', 'checkbox', 'file', 'range', 'color']) {
    const facts = page([node({ ks: 'p', field: field({ type, labelText: 'Phone' }) })]);
    assert.deepEqual(run('a11y/autocomplete', visit(facts)), [], type);
  }
});

test('twin: autocomplete still reports a text field labelled "Phone" with no autocomplete', () => {
  const facts = page([node({ ks: 'p', field: field({ type: 'text', labelText: 'Phone' }) })]);
  assert.deepEqual(
    run('a11y/autocomplete', visit(facts)).map((f) => f.element),
    ['p'],
  );
});

test('focus-hidden: a stop that is the scrolling pane itself is not hidden', () => {
  for (const covered of ['fully', 'partly'] as const) {
    for (const style of [{ overflowY: 'auto' }, { overflowX: 'scroll' }]) {
      const facts = page([node({ ks: 'pane', style })], {
        focus: [stop({ node: 0, covered })],
      });
      assert.deepEqual(run('a11y/focus-hidden', visit(facts)), [], covered);
    }
  }
});

test('twin: focus-hidden still reports a stop under a sticky bar, a link in a scrolling pane included', () => {
  const facts = page(
    [
      node({ ks: 'page' }),
      node({ ks: 'bar', parent: 0, style: { position: 'sticky' } }),
      node({ ks: 'stop', parent: 0 }),
      node({ ks: 'open', parent: 0, style: { overflowY: 'hidden' } }),
      node({ ks: 'inner', parent: 3 }),
      node({ ks: 'pane', parent: 0, style: { overflowY: 'auto' } }),
      node({ ks: 'link', tag: 'a', parent: 5 }),
    ],
    {
      focus: [
        stop({ node: 2, covered: 'fully' }),
        stop({ node: 4, covered: 'partly' }),
        stop({ node: 6, covered: 'fully' }),
      ],
    },
  );
  assert.deepEqual(
    run('a11y/focus-hidden', visit(facts)).map((f) => [f.element, f.severity]),
    [
      ['stop', 'fix'],
      ['inner', 'review'],
      ['link', 'fix'],
    ],
  );
});

const PARAGRAPHS = [
  node({ ks: 'root', tag: 'div' }),
  node({ ks: 'a', tag: 'p', parent: 0, text: text('Opening hours') }),
  node({ ks: 'b', tag: 'p', parent: 0, text: text('Closing time') }),
];

test('text-spacing reports a pair of overlapping texts once, on its second node, naming both', () => {
  const facts = page(PARAGRAPHS, { spacing: { clipped: [], overlapping: [[1, 2]] } });
  const found = run('a11y/text-spacing', visit(facts));
  assert.deepEqual(
    found.map((f) => f.element),
    ['b'],
  );
  const said = JSON.stringify(found[0]?.message);
  assert.ok(said.includes('Opening hours') && said.includes('Closing time'), said);
});

test('text-spacing never reports the page root: a pair that starts at the root lands on the other node', () => {
  const facts = page(PARAGRAPHS, { spacing: { clipped: [], overlapping: [[0, 2]] } });
  assert.deepEqual(
    run('a11y/text-spacing', visit(facts)).map((f) => f.element),
    ['b'],
  );
});

test('twin: text-spacing still reports a clipped paragraph, not its root', () => {
  const facts = page(PARAGRAPHS, { spacing: { clipped: [1], overlapping: [] } });
  const found = run('a11y/text-spacing', visit(facts));
  assert.deepEqual(
    found.map((f) => [f.element, f.severity]),
    [['a', 'fix']],
  );
});
