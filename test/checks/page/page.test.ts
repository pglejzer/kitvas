import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IdEntry } from '../../../src/checks/domain/code/ids.ts';
import {
  a11yFindings,
  buildPath,
  consoleText,
  formatConsole,
  isDeprecation,
  isNotice,
  type PageReport,
  runtimeFindings,
} from '../../../src/checks/domain/page/page.ts';
import { PAGE_ORIGIN } from '../../../src/shared/index.ts';

const IDS: IdEntry[] = [
  {
    id: 'sections/Hero:section/img',
    file: 'src/tsx/sections/Hero.tsx',
    line: 8,
    column: 7,
    tag: 'img',
  },
];
const SEEN = {
  state: 'filled',
  width: 390,
  ids: IDS,
  components: new Map([['sections/Hero:section/Button', 'Button']]),
};

const REPORT: PageReport = {
  rendered: false,
  console: [
    { type: 'error', text: 'Failed to load resource: net::ERR_FILE_NOT_FOUND' },
    { type: 'error', text: 'Each child in a list should have a unique "key" prop.' },
    { type: 'warning', text: 'Old API' },
  ],
  pageErrors: ['boom'],
  failedRequests: [
    { url: `${PAGE_ORIGIN}/C:/w/v1/build/img/my%20cat.png`, reason: 'net::ERR_FILE_NOT_FOUND' },
  ],
  violations: [],
  usage: [],
  shot: true,
  facts: null,
  deep: null,
  contrastUnsure: [],
  craft: null,
  views: [],
  leftOut: { forms: 0, views: 0 },
};

test('axe violations are placed at the nearest element; impact sets the severity', () => {
  const findings = a11yFindings(
    [
      {
        id: 'image-alt',
        impact: 'critical',
        help: 'Images must have alternative text',
        nodes: [
          {
            element: 'sections/Hero:section/img',
            summary: 'Fix any of the following:\n  Element does not have an alt attribute\n',
            guard: false,
          },
        ],
      },
      {
        id: 'list',
        impact: 'moderate',
        help: 'Lists are lists',
        nodes: [{ element: null, summary: '', guard: false }],
      },
    ],
    SEEN,
  );
  assert.deepEqual(findings[0], {
    check: 'a11y',
    rule: 'a11y/image-alt',
    severity: 'fix',
    file: 'src/tsx/sections/Hero.tsx',
    line: 8,
    column: 7,
    element: 'sections/Hero:section/img',
    message: { key: 'checkRule.tool', params: { text: 'Images must have alternative text' } },
    hint: {
      key: 'checkRule.tool',
      params: { text: 'Fix any of the following:\n  Element does not have an alt attribute' },
    },
    states: ['filled'],
    widths: [390],
  });
  assert.deepEqual(
    [findings[1]?.severity, findings[1]?.file, findings[1]?.element],
    ['review', null, null],
  );
});

test('a node inside a kit component is a review with the kit hint; a plain element is unchanged', () => {
  const violation = (element: string) => ({
    id: 'color-contrast',
    impact: 'serious',
    help: 'Contrast',
    nodes: [{ element, summary: 'low', guard: false }],
  });
  const [kit] = a11yFindings([violation('sections/Hero:section/Button')], SEEN);
  assert.equal(kit?.severity, 'review');
  assert.equal(kit?.message.key, 'checkRule.tool');
  assert.deepEqual(kit?.hint, { key: 'checkHint.kitInternal', params: { component: 'Button' } });
  const [plain] = a11yFindings([violation('sections/Hero:section/img')], SEEN);
  assert.equal(plain?.severity, 'fix');
  assert.equal(plain?.hint.key, 'checkRule.tool');
});

test('a tree item inside a kit component is a review; the same violation on the draft is a fix', () => {
  const violation = (element: string) => ({
    id: 'label-content-name-mismatch',
    impact: 'serious',
    help: 'Elements must have their visible text as part of their accessible name',
    nodes: [{ element, summary: 'src', guard: false }],
  });
  const [kit] = a11yFindings([violation('sections/Hero:section/Button')], SEEN);
  assert.equal(kit?.severity, 'review');
  assert.deepEqual(kit?.hint, { key: 'checkHint.kitInternal', params: { component: 'Button' } });
  const [own] = a11yFindings([violation('sections/Hero:section/img')], SEEN);
  assert.equal(own?.severity, 'fix');
});

test('a focus guard gives no finding; a focusable button inside an aria-hidden region is a fix', () => {
  const nodes = (guard: boolean) => [
    { element: 'sections/Hero:section/img', summary: 'Focusable content', guard },
  ];
  const violation = (guard: boolean) => ({
    id: 'aria-hidden-focus',
    impact: 'serious',
    help: 'ARIA hidden element must not be focusable',
    nodes: nodes(guard),
  });
  assert.deepEqual(a11yFindings([violation(true)], SEEN), []);
  const [own] = a11yFindings([violation(false)], SEEN);
  assert.deepEqual([own?.rule, own?.severity], ['a11y/aria-hidden-focus', 'fix']);
  const mixed = a11yFindings(
    [{ ...violation(false), nodes: [...nodes(true), ...nodes(true), ...nodes(false)] }],
    SEEN,
  );
  assert.equal(mixed.length, 1);
});

test('the page itself: blank, errors, console and files that did not load', () => {
  const findings = runtimeFindings(REPORT, SEEN);
  assert.deepEqual(
    findings.map((finding) => [finding.rule, finding.severity, finding.message]),
    [
      ['runtime/blank', 'fix', { key: 'checkRule.blank', params: { state: 'filled' } }],
      ['runtime/page-error', 'fix', { key: 'checkRule.tool', params: { text: 'boom' } }],
      [
        'runtime/console-error',
        'fix',
        {
          key: 'checkRule.tool',
          params: { text: 'Each child in a list should have a unique "key" prop.' },
        },
      ],
      ['runtime/console-warning', 'review', { key: 'checkRule.tool', params: { text: 'Old API' } }],
      [
        'runtime/request-failed',
        'fix',
        {
          key: 'checkRule.requestFailed',
          params: { url: 'build/img/my cat.png', reason: 'net::ERR_FILE_NOT_FOUND' },
        },
      ],
    ],
  );
  assert.deepEqual(findings[0]?.hint, { key: 'checkHint.blank', params: {} });
  assert.deepEqual(findings[2]?.hint, { key: 'checkHint.console', params: {} });
  assert.deepEqual(findings[4]?.hint, { key: 'checkHint.requestFailed', params: {} });
  assert.deepEqual([findings[0]?.states, findings[0]?.widths], [['filled'], [390]]);
  assert.deepEqual(
    runtimeFindings(
      { ...REPORT, rendered: true, console: [], pageErrors: [], failedRequests: [] },
      SEEN,
    ),
    [],
  );
});

// Failed while a check's pages stood at file addresses: the page address was shown whole.
test('a page address of the build is shown from the build folder on', () => {
  assert.equal(buildPath(`${PAGE_ORIGIN}/C:/w/v1/build/img/a.png`), 'build/img/a.png');
  assert.equal(buildPath('https://example.test/a.png'), 'https://example.test/a.png');
});

test("a console message loses React's format string and the lines of its stack", () => {
  const react = [
    '%o\n\n%s\n\n%s\n ReferenceError: value is not defined',
    '    at KitvasExample14 (file:///C:/w/build/js/index.js:25553:9)',
    '    at renderWithHooks (file:///C:/w/build/js/index.js:7270:26)',
  ].join('\n');
  assert.equal(consoleText(react), 'ReferenceError: value is not defined');
  assert.equal(consoleText('Failed to load resource: 404'), 'Failed to load resource: 404');
  assert.equal(consoleText('Key "%s" is used twice'), 'Key "%s" is used twice');
});

test("a warning's %s are filled in order and extra arguments follow after a space", () => {
  assert.equal(
    formatConsole('Invalid %s `%s` supplied to `%s`.', ['prop', 'size', 'Select']),
    'Invalid prop `size` supplied to `Select`.',
  );
  assert.equal(formatConsole('Warning: %s', ['first', 'second', 3]), 'Warning: first second 3');
  assert.equal(formatConsole('%d of %i, ratio %f', [4, 9, 0.5]), '4 of 9, ratio 0.5');
  assert.equal(formatConsole('%o and %O', ['one', 'two']), 'one and two');
});

test('a %c and the style argument it takes are dropped', () => {
  assert.equal(formatConsole('%cbold%c plain', ['font-weight: 700', '']), 'bold plain');
  assert.equal(formatConsole('%cTag%c %s', ['color: red', '', 'text']), 'Tag text');
});

test('a message with no arguments, or fewer than its placeholders, is left as written', () => {
  assert.equal(formatConsole('Failed to load: 100% sure', []), 'Failed to load: 100% sure');
  assert.equal(formatConsole('%s then %s', ['one']), 'one then %s');
  assert.equal(formatConsole('plain', []), 'plain');
});

test('the console text keeps no stack lines after the arguments are filled in', () => {
  const filled = formatConsole('%s\n    at Select (file:///w/build/js/index.js:1:1)', ['Boom']);
  assert.equal(consoleText(filled), 'Boom');
});

test('a console line that says something is deprecated is a deprecation, any other is not', () => {
  assert.equal(isDeprecation('Warning: Old is deprecated.'), true);
  assert.equal(isDeprecation('`<Group.Item />` IS DEPRECATED and will go'), true);
  // A package may call the same thing legacy.
  assert.equal(isDeprecation('Warning: [Rack] `Rack.Slot` is legacy usage, use `items`.'), true);
  assert.equal(isDeprecation('The `size` prop IS LEGACY.'), true);
  assert.equal(isDeprecation('The legacy root threw: value is not defined'), false);
  assert.equal(isDeprecation('ReferenceError: value is not defined'), false);
  assert.equal(isDeprecation('Use of deprecatedThing is unsafe'), false);
});

test('a deprecation, a failed load, a permissions policy violation and a script tag React renders are notices; any other console line is not', () => {
  for (const notice of [
    'Warning: Old is deprecated.',
    'Failed to load resource: net::ERR_NAME_NOT_RESOLVED',
    'Permissions policy violation: unload is not allowed in this document.',
    '[Violation] Permissions policy violation: fullscreen is not allowed.',
    'Encountered a script tag while rendering React component. Scripts inside React components are never executed when rendering on the client.',
  ]) {
    assert.equal(isNotice(notice), true, notice);
  }
  assert.equal(isNotice('ReferenceError: value is not defined'), false);
  assert.equal(isNotice('In HTML, <script> cannot be a child of <tr>.'), false);
});
