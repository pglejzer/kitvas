import assert from 'node:assert/strict';
import { test } from 'node:test';
import { elementPlace, type IdEntry } from '../../../src/checks/domain/code/ids.ts';
import {
  type CatalogComponent,
  usageFindings,
  withoutAcceptedProps,
} from '../../../src/checks/domain/page/usage.ts';
import type { RawFinding } from '../../../src/checks/index.ts';

const FILE = 'src/tsx/sections/Hero.tsx';
const IDS: IdEntry[] = [
  { id: 'sections/Hero:section/Button', file: FILE, line: 9, column: 7, tag: 'Button' },
  { id: 'sections/Hero:section/Icon', file: FILE, line: 10, column: 7, tag: 'Icon' },
];

const CATALOG: CatalogComponent[] = [
  {
    name: 'Button',
    category: 'action',
    styling: ['className', 'style'],
    props: [
      { name: 'variant', type: 'enum', values: ['solid', 'plain'] },
      { name: 'children', type: 'node', required: true },
      { name: 'onClick', type: 'callback' },
    ],
  },
  {
    name: 'Icon',
    category: 'display',
    styling: [],
    props: [{ name: 'name', type: 'string', required: true }],
  },
];

test('an id is placed where it is written; an unknown id has no place', () => {
  assert.deepEqual(elementPlace(IDS, 'sections/Hero:section/Icon'), {
    file: FILE,
    line: 10,
    column: 7,
  });
  assert.deepEqual(elementPlace(IDS, 'nope'), { file: null, line: 0, column: 0 });
  assert.deepEqual(elementPlace(IDS, null), { file: null, line: 0, column: 0 });
});

test('rendered kit components are held to the catalog', () => {
  const findings = usageFindings({
    usage: [
      {
        id: 'sections/Hero:section/Button',
        component: 'Button',
        props: {
          children: 'Buy',
          variant: 'ghost',
          className: 'hero-buy',
          'aria-label': 'Buy now',
          sizes: 'x',
          onClick: null,
        },
      },
      { id: 'sections/Hero:section/Icon', component: 'Icon', props: {} },
      { id: 'sections/Hero:section/Toolbar', component: 'Toolbar', props: {} },
      {
        id: 'sections/Hero:section/Button',
        component: 'Button',
        props: { children: null, variant: 'plain' },
      },
    ],
    catalog: CATALOG,
    ids: IDS,
    sources: [],
    state: 'empty',
    width: 1280,
  });
  assert.deepEqual(
    findings.map((finding) => [finding.rule, finding.element, finding.line, finding.message]),
    [
      [
        'ds/bad-value',
        'sections/Hero:section/Button',
        9,
        {
          key: 'checkRule.badValue',
          params: { component: 'Button', prop: 'variant', value: 'ghost', values: 'solid, plain' },
        },
      ],
      [
        'ds/unknown-prop',
        'sections/Hero:section/Button',
        9,
        { key: 'checkRule.unknownProp', params: { component: 'Button', prop: 'sizes' } },
      ],
      [
        'ds/missing-prop',
        'sections/Hero:section/Icon',
        10,
        { key: 'checkRule.missingProp', params: { component: 'Icon', prop: 'name' } },
      ],
      [
        'ds/not-in-catalog',
        'sections/Hero:section/Toolbar',
        0,
        { key: 'checkRule.notInCatalog', params: { name: 'Toolbar' } },
      ],
    ],
  );
  assert.deepEqual(findings[0], {
    check: 'ds',
    rule: 'ds/bad-value',
    severity: 'fix',
    file: FILE,
    line: 9,
    column: 7,
    element: 'sections/Hero:section/Button',
    message: {
      key: 'checkRule.badValue',
      params: { component: 'Button', prop: 'variant', value: 'ghost', values: 'solid, plain' },
    },
    hint: { key: 'checkHint.badValue', params: {} },
    states: ['empty'],
    widths: [1280],
  });
  assert.deepEqual(findings[1]?.hint, {
    key: 'checkHint.unknownProp',
    params: { component: 'Button' },
  });
  assert.deepEqual(findings[2]?.hint, {
    key: 'checkHint.missingProp',
    params: { component: 'Icon' },
  });
  assert.deepEqual(findings[3]?.hint, { key: 'checkHint.notInCatalog', params: {} });
});

/** `Button` written at line 9, column 7 of FILE with the tag text it is given. */
const sourceWith = (tag: string): { file: string; text: string }[] => [
  { file: FILE, text: `${'\n'.repeat(8)}      ${tag}\n` },
];

const unknownProps = (
  props: Record<string, string | number | boolean | null>,
  tag: string,
): unknown[] =>
  usageFindings({
    usage: [{ id: 'sections/Hero:section/Button', component: 'Button', props }],
    catalog: CATALOG,
    ids: IDS,
    state: 'filled',
    width: 1280,
    sources: sourceWith(tag),
  })
    .filter((finding) => finding.rule === 'ds/unknown-prop')
    .map((finding) => finding.message.params);

test('props a render prop hands over and the draft spreads are not the maker’s', () => {
  const props = { children: 'Open', tabIndex: 0, onKeyDown: null, role: 'button' };
  assert.deepEqual(unknownProps(props, '<Button {...anchorProps}>Open</Button>'), []);
});

test('twin: an unknown prop written by name beside a spread is still reported, the spread’s are not', () => {
  const props = { children: 'Open', tabIndex: 0, sizes: 'x' };
  assert.deepEqual(unknownProps(props, '<Button {...anchorProps} sizes="x">Open</Button>'), [
    { component: 'Button', prop: 'sizes' },
  ]);
});

test('twin: with no spread on the tag every unknown prop is the maker’s', () => {
  const props = { children: 'Open', tabIndex: 0 };
  assert.deepEqual(unknownProps(props, '<Button tabIndex={0}>Open</Button>'), [
    { component: 'Button', prop: 'tabIndex' },
  ]);
});

test('a record of a part gives no usage finding; an unknown top-level component is still not in the catalog', () => {
  const run = (component: string) =>
    usageFindings({
      usage: [{ id: 'sections/Hero:section/Toolbar', component, props: { sizes: 'x' } }],
      catalog: CATALOG,
      ids: IDS,
      sources: [],
      state: 'filled',
      width: 1280,
    }).map((finding) => [finding.rule, finding.message.params]);
  assert.deepEqual(run('Button.Item'), []);
  assert.deepEqual(run('Toolbar'), [['ds/not-in-catalog', { name: 'Toolbar' }]]);
});

const SYSTEM: CatalogComponent[] = [
  {
    name: 'Chip',
    category: 'display',
    styling: ['className', 'styleProps'],
    polymorphic: { prop: 'as', child: 'asChild' },
    props: [
      { name: 'size', type: 'enum', values: ['sm', 'md', 'lg'], open: true },
      { name: 'tone', type: 'enum', values: ['plain', 'loud'] },
      { name: 'cols', type: 'number', responsive: true },
      { name: 'ranges', type: 'array' },
    ],
  },
  {
    name: 'Scope',
    category: 'layout',
    styling: [],
    props: [],
  },
];

const systemFindings = (
  component: string,
  props: Record<string, string | number | boolean | null>,
): unknown[] =>
  usageFindings({
    usage: [{ id: 'sections/Hero:section/Button', component, props }],
    catalog: SYSTEM,
    styleProps: ['mt', 'px'],
    ids: IDS,
    sources: [],
    state: 'filled',
    width: 1280,
  } as Parameters<typeof usageFindings>[0]).map((finding) => [
    finding.rule,
    finding.message.params,
  ]);

test('an open enum takes a value that is no listed value; a closed one does not', () => {
  assert.deepEqual(systemFindings('Chip', { size: 36 }), []);
  assert.deepEqual(systemFindings('Chip', { size: '100%' }), []);
  assert.deepEqual(systemFindings('Chip', { tone: '100%' }), [
    ['ds/bad-value', { component: 'Chip', prop: 'tone', value: '100%', values: 'plain, loud' }],
  ]);
});

test('a kit style prop is known on a component that takes style props only', () => {
  assert.deepEqual(systemFindings('Chip', { mt: 'md', px: 4 }), []);
  assert.deepEqual(systemFindings('Scope', { mt: 'md' }), [
    ['ds/unknown-prop', { component: 'Scope', prop: 'mt' }],
  ]);
});

test('asChild on a component whose polymorphic child is asChild is not unknown', () => {
  assert.deepEqual(systemFindings('Chip', { asChild: true, as: 'a' }), []);
  assert.deepEqual(systemFindings('Scope', { asChild: true }), [
    ['ds/unknown-prop', { component: 'Scope', prop: 'asChild' }],
  ]);
});

test('a responsive prop’s { base: 1, sm: 2 } and an array literal are no bad value', () => {
  // The runtime records an object or an array as `null`.
  assert.deepEqual(systemFindings('Chip', { cols: null, ranges: null }), []);
});

test('the prop a kit names as polymorphic is known without being listed in props', () => {
  const catalog: CatalogComponent[] = [
    {
      name: 'Button',
      category: 'action',
      styling: [],
      polymorphic: { prop: 'component' },
      props: [{ name: 'children', type: 'node' }],
    },
  ];
  const usage = [
    { id: 'sections/Hero:section/Button', component: 'Button', props: { component: 'a', as: 'a' } },
  ];
  const found = usageFindings({
    usage,
    catalog,
    ids: IDS,
    sources: [],
    state: 'filled',
    width: 1280,
  });
  assert.deepEqual(
    found.map((finding) => [finding.rule, finding.message.params]),
    [['ds/unknown-prop', { component: 'Button', prop: 'as' }]],
  );
});

test("a prop the component's root element takes (its rest props) is no unknown prop; one it does not take still is", () => {
  const props = { children: 'Buy', onClick: null, tabIndex: 0, draggable: true, sizes: 'x' };
  const unknown = (rest?: string[]) =>
    usageFindings({
      usage: [{ id: 'sections/Hero:section/Button', component: 'Button', props, rest }],
      catalog: CATALOG,
      ids: IDS,
      sources: [],
      state: 'filled',
      width: 1280,
    }).map((finding) => finding.message.params.prop);
  assert.deepEqual(unknown(['tabIndex', 'draggable']), ['sizes']);
  // A component that swallows its rest props has no such element: every prop is held to the catalog.
  assert.deepEqual(unknown(), ['tabIndex', 'draggable', 'sizes']);
});

const unknownProp = (prop: string, file = 'src/tsx/sections/Form.tsx'): RawFinding => ({
  check: 'ds',
  rule: 'ds/unknown-prop',
  severity: 'fix',
  file,
  line: 12,
  column: 5,
  element: 'sections/Form:form/Textarea',
  message: { key: 'checkRule.unknownProp', params: { component: 'Textarea', prop } },
  hint: { key: 'checkHint.unknownProp', params: { component: 'Textarea' } },
  states: ['filled'],
  widths: [1280],
});

const typeMessage = (text: string): RawFinding => ({
  check: 'types',
  rule: 'types/TS2322',
  severity: 'fix',
  file: 'src/tsx/sections/Form.tsx',
  line: 14,
  column: 7,
  element: null,
  message: { key: 'checkRule.tool', params: { text } },
  hint: { key: 'checkHint.tool', params: {} },
  states: [],
  widths: [],
});

test('a file the types pass whole drops its unknown props; a file with a type message keeps every one', () => {
  const refused = typeMessage(
    "Property 'sizes' does not exist on type 'IntrinsicAttributes & TextareaProps'.",
  );
  const wrong = unknownProp('sizes');
  const accepted = unknownProp('maxLength');
  // Form.tsx has a type message: both its findings stay. Other.tsx has none: its finding is dropped.
  assert.deepEqual(
    withoutAcceptedProps([
      accepted,
      wrong,
      unknownProp('sizes', 'src/tsx/sections/Other.tsx'),
      refused,
    ]),
    [accepted, wrong, refused],
  );
});

test('a type message that names another prop of the file does not drop the finding', () => {
  // tsc names one problem per element: it names `variant`, never `sizes` of the same element.
  const wrong = unknownProp('sizes');
  const variant = typeMessage(`Type '"ghost"' is not assignable to type '"solid" | "plain"'.`);
  assert.deepEqual(withoutAcceptedProps([wrong, variant]), [wrong, variant]);
});

test('a role is as open as an aria attribute: no component lists it, every element takes it', () => {
  const findings = usageFindings({
    usage: [
      {
        id: 'sections/Hero:section/Button',
        component: 'Button',
        props: { children: 'Buy', role: 'status', roles: 'x' },
      },
    ],
    catalog: CATALOG,
    ids: IDS,
    sources: [],
    state: 'empty',
    width: 1280,
  });
  assert.deepEqual(
    findings.map((finding) => [finding.rule, finding.message]),
    [
      [
        'ds/unknown-prop',
        { key: 'checkRule.unknownProp', params: { component: 'Button', prop: 'roles' } },
      ],
    ],
  );
});
