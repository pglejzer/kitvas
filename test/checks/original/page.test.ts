import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  hasBreakpoint,
  needsBuild,
  originalMarks,
  originalPage,
  scanStyles,
  scopedCss,
  sheetCss,
} from '../../../src/checks/domain/kit/original-page.ts';
import { originalIssue } from '../../../src/kit/domain/original-issue.ts';

const FRAME = 'body { margin: 0; padding: 16px; }';
const BUTTON =
  '<acme-button data-kv-scope="Button"><button type="button" class="btn">Save</button></acme-button>';

test('the marks of an original, each once, in order', () => {
  const card = `<div data-kv-scope="Card">${BUTTON}${BUTTON}<i data-kv-scope='Icon'></i></div>`;
  assert.deepEqual(originalMarks(card), ['Card', 'Button', 'Icon']);
  assert.deepEqual(originalMarks('<p>none</p>'), []);
});

test('a scoped style starts at the parent of the marked root and reads :host as that root', () => {
  const css = ':host { display: inline-flex; }\n:host(.wide:not(.x)) .btn { width: 100%; }';
  assert.equal(
    scopedCss(css, 'Button'),
    [
      '@scope (:has(> [data-kv-scope="Button"])) to (:scope > :not([data-kv-scope="Button"]), [data-kv-scope="Button"] [data-kv-scope] > :not([data-kv-slot="Button"], :has([data-kv-slot="Button"]))) {',
      '[data-kv-scope="Button"] { display: inline-flex; }',
      '[data-kv-scope="Button"]:is(.wide:not(.x)) .btn { width: 100%; }',
      '}',
      '',
    ].join('\n'),
  );
});

test('a selector that depends on what is around the component is left unreadable', () => {
  const scoped = scopedCss(':host-context(.dark) .btn { color: white; }', 'Button');
  assert.ok(scoped.includes(':kv-unread-context(.dark) .btn'));
  assert.deepEqual(scanStyles(scoped).selectors, [':kv-unread-context(.dark) .btn']);
});

test('the page holds the styles in order, the frame rule last, and the markup in the root', () => {
  const page = originalPage({
    markup: BUTTON,
    styles: [
      { css: 'body { color: red; }', scope: undefined },
      { css: '.btn { color: blue; }', scope: 'Button' },
    ],
    base: 'file:///C:/work/shop/',
    frame: FRAME,
    shell: undefined,
  });
  const order = [
    '<base href="file:///C:/work/shop/">',
    'body { color: red; }',
    '@scope (:has(> [data-kv-scope="Button"]))',
    '.btn { color: blue; }',
    FRAME,
    `<div id="root">${BUTTON}</div>`,
  ].map((part) => page.indexOf(part));
  assert.ok(order.every((at) => at !== -1));
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
  assert.ok(page.startsWith('<!doctype html>'));
});

test('a style text cannot close its own tag', () => {
  const page = originalPage({
    markup: '<p>x</p>',
    styles: [{ css: '.a::after { content: "</style><p>y</p>"; }', scope: undefined }],
    base: 'file:///p/',
    frame: FRAME,
    shell: undefined,
  });
  assert.equal(page.includes('</style><p>y</p>'), false);
});

test('the app shell stands around the root, and no wrapper takes the id root', () => {
  const page = originalPage({
    markup: BUTTON,
    styles: [],
    base: 'file:///p/',
    frame: FRAME,
    shell: {
      html: { class: 'dark', lang: 'pl' },
      body: { class: 'app "wide"' },
      wrappers: [
        { tag: 'div', attributes: { id: 'root', class: 'layout' } },
        { tag: 'acme-shell', attributes: { 'data-density': 'compact' } },
      ],
    },
  });
  assert.ok(page.includes('<html lang="pl" class="dark">'));
  assert.ok(page.includes('<body class="app &quot;wide&quot;">'));
  assert.ok(
    page.includes(
      [
        '<div class="layout">',
        '<acme-shell data-density="compact">',
        `<div id="root">${BUTTON}</div>`,
        '</acme-shell>',
        '</div>',
        '</body>',
      ].join('\n'),
    ),
  );
  assert.equal(page.split('id="root"').length, 2);
});

test("an example's page stands inside the shell and around the root", () => {
  const page = originalPage({
    markup: BUTTON,
    styles: [],
    base: 'file:///p/',
    frame: FRAME,
    shell: { html: {}, body: {}, wrappers: [{ tag: 'app-root', attributes: {} }] },
    around: [
      { tag: 'div', attributes: { class: 'article-page' } },
      { tag: 'div', attributes: { class: 'row', id: 'root' } },
    ],
  });
  assert.ok(
    page.includes(
      [
        '<app-root>',
        '<div class="article-page">',
        '<div class="row">',
        `<div id="root">${BUTTON}</div>`,
        '</div>',
        '</div>',
        '</app-root>',
      ].join('\n'),
    ),
  );
});

type FakeElement = Record<string, unknown> & {
  attributes: { name: string; value: string }[];
  removeAttribute(name: string): void;
  getAttribute(name: string): string | null;
  getAttributeNames(): string[];
};

function fakeElement(attributes: Record<string, string>): FakeElement {
  const element: FakeElement = {
    attributes: Object.entries(attributes).map(([name, value]) => ({ name, value })),
    removeAttribute(name) {
      element.attributes = element.attributes.filter((one) => one.name !== name);
    },
    getAttribute: (name) => element.attributes.find((one) => one.name === name)?.value ?? null,
    getAttributeNames: () => element.attributes.map((one) => one.name),
  };
  return element;
}

/** Runs the page's own script against elements that stand in for a loaded page. */
function loadPage(page: string, elements: FakeElement[]): void {
  const script = /<script>([\s\S]*?)<\/script>/.exec(page)?.[1];
  assert.ok(script !== undefined, 'the page has a loader script');
  const now = (_name: string, handler: () => void): void => handler();
  const doc = {
    readyState: 'complete',
    // The fake page holds no template: only the walk of every element finds something.
    querySelectorAll: (selector: string) => (selector === '*' ? elements : []),
    addEventListener: now,
  };
  const win = { addEventListener: now, requestAnimationFrame: (handler: () => void) => handler() };
  new Function('document', 'window', script)(doc, win);
}

const PROPS_MARKUP =
  '<input data-kv-scope="Field" data-kv-prop-default-value="&quot;hi&quot;" data-kv-prop-indeterminate="true" data-kv-prop-max="3">';

test('a named DOM property is set before the page is measured, and its attribute is gone', () => {
  assert.equal(originalIssue(PROPS_MARKUP), undefined);
  const page = originalPage({
    markup: PROPS_MARKUP,
    styles: [],
    base: 'file:///p/',
    frame: FRAME,
    shell: undefined,
  });
  const input = fakeElement({
    'data-kv-scope': 'Field',
    'data-kv-prop-default-value': '"hi"',
    'data-kv-prop-indeterminate': 'true',
    'data-kv-prop-max': '3',
  });
  loadPage(page, [input]);
  assert.equal(input.defaultValue, 'hi');
  assert.equal(input.indeterminate, true);
  assert.equal(input.max, 3);
  assert.deepEqual(input.getAttributeNames(), ['data-kv-scope']);
});

test('a focus class named on an element is added on focus and removed on blur, and its attribute is gone', () => {
  const markup = '<div data-kv-scope="Field" data-kv-focus-class="lit  ring"><input></div>';
  assert.equal(originalIssue(markup), undefined);
  const page = originalPage({
    markup,
    styles: [],
    base: 'file:///p/',
    frame: FRAME,
    shell: undefined,
  });
  const classes = new Set<string>();
  const handlers: Record<string, () => void> = {};
  const field = fakeElement({ 'data-kv-scope': 'Field', 'data-kv-focus-class': 'lit  ring' });
  field.classList = {
    add: (...names: string[]) => {
      for (const name of names) classes.add(name);
    },
    remove: (...names: string[]) => {
      for (const name of names) classes.delete(name);
    },
    toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)),
  };
  field.matches = () => true;
  field.addEventListener = (type: string, handler: () => void) => {
    handlers[type] = handler;
  };
  loadPage(page, [field]);
  assert.deepEqual(field.getAttributeNames(), ['data-kv-scope']);
  assert.deepEqual([...classes], []);
  handlers.focusin?.();
  assert.deepEqual([...classes].sort(), ['lit', 'ring']);
  field.matches = () => false;
  handlers.focusout?.();
  assert.deepEqual([...classes], []);
});

test('a value that is no JSON primitive is skipped', () => {
  const page = originalPage({
    markup: '<input data-kv-prop-list="{}">',
    styles: [],
    base: 'file:///p/',
    frame: FRAME,
    shell: undefined,
  });
  const input = fakeElement({
    'data-kv-prop-list': '{"a":1}',
    'data-kv-prop-nothing': 'null',
    'data-kv-prop-many': '[1,2]',
    'data-kv-prop-bad': 'oops',
    'data-kv-prop-ok': '"yes"',
  });
  loadPage(page, [input]);
  assert.equal(input.list, undefined);
  assert.equal(input.nothing, undefined);
  assert.equal(input.many, undefined);
  assert.equal(input.bad, undefined);
  assert.equal(input.ok, 'yes');
});

test('a page without a shell is a plain page', () => {
  const page = originalPage({
    markup: BUTTON,
    styles: [],
    base: 'file:///p/',
    frame: FRAME,
    shell: undefined,
  });
  assert.ok(page.includes('<html lang="en">'));
  assert.ok(page.includes(`<body>\n<div id="root">${BUTTON}</div>\n</body>`));
});

test('a sheet is the style as the page holds it', () => {
  assert.equal(sheetCss({ css: '.a { color: red; }', scope: undefined }), '.a { color: red; }');
  assert.equal(
    sheetCss({ css: '.a { color: red; }', scope: 'Card' }),
    scopedCss('.a { color: red; }', 'Card'),
  );
});

test('the scan reads selectors, declarations and at-rules', () => {
  const scan = scanStyles(
    [
      '@use-not-css "x";',
      '/* .hidden { color: red; } */',
      '.btn,\n.btn--quiet:hover { padding: 8px  16px; --own: { a: b }; color: #1f5fd0 !important; }',
      '.a::after { content: "} {"; }',
      '@media (max-width: 600px) { .card { padding: 12px; } }',
      '@keyframes spin { from { rotate: 0deg; } to { rotate: 360deg; } }',
      '@font-face { font-family: Acme; src: url(a.woff2); }',
      '.nest { > .child { gap: 4px; } &:hover { gap: 8px; } }',
    ].join('\n'),
  );
  assert.deepEqual(scan.selectors, [
    '.btn',
    '.btn--quiet:hover',
    '.a::after',
    '.card',
    '.nest',
    '& > .child',
    '&:hover',
  ]);
  assert.deepEqual(scan.declarations, [
    ['padding', '8px 16px'],
    ['color', '#1f5fd0'],
    ['content', '"} {"'],
    ['padding', '12px'],
    ['gap', '4px'],
    ['gap', '8px'],
  ]);
  assert.deepEqual(scan.atRules, ['use-not-css', 'media', 'keyframes', 'font-face']);
});

test('only what the project build would change is reported', () => {
  const scan = scanStyles(
    '@tailwind base;\n@import "x.css";\n@media print { .a { color: red; } }\n@-moz-document url-prefix() { .a { color: red; } }',
  );
  assert.deepEqual(
    needsBuild(scan, [
      '::ng-deep .x',
      'button::-moz-focus-inner',
      ':-moz-focusring',
      // Chromium reads it in a sheet, yet says no to it in `CSS.supports(selector())`.
      '.field::-webkit-outer-spin-button',
      'display: -ms-flexbox',
      '-moz-appearance: none',
      // What one version of Safari called `env()`, before it had the name.
      'padding-top: constant(safe-area-inset-top)',
      'color: theme("colors.red")',
      '.video-o-matic:deep(.x)',
    ]),
    [
      '@tailwind',
      '@import',
      '::ng-deep .x',
      'color: theme("colors.red")',
      '.video-o-matic:deep(.x)',
    ],
  );
  assert.deepEqual(needsBuild(scanStyles('.a { color: red; }'), []), []);
  // A sheet from the network: no build makes it readable, and both pages are drawn offline.
  const remote =
    "@import url('https://fonts.example.com/a.css');\n@import '//cdn.example.com/b.css';";
  assert.deepEqual(needsBuild(scanStyles(`${remote}\n.a { color: red; }`), []), []);
});

test('a declaration every browser drops is no build step: the app drops it too', () => {
  const scan = scanStyles(
    '.a { cursor: hand; *zoom: 1; filter: alpha(opacity=0); scrollbar-color: rgba(0, 0, 0, 0); transform: translateX(50%, -50%); translate: spacing(2); outline-color: rgba(#000, 0.5); color: v-bind(tone); width: $gap; margin: @gap; composes: b; }',
  );
  assert.deepEqual(
    needsBuild(scan, [
      'cursor: hand',
      '*zoom: 1',
      'filter: alpha(opacity=0)',
      'scrollbar-color: rgba(0, 0, 0, 0)',
      'transform: translateX(50%, -50%)',
      'translate: spacing(2)',
      'outline-color: rgba(#000, 0.5)',
      'color: v-bind(tone)',
      'width: $gap',
      'margin: @gap',
      'composes: b',
    ]),
    [
      'translate: spacing(2)',
      'outline-color: rgba(#000, 0.5)',
      'color: v-bind(tone)',
      'width: $gap',
      'margin: @gap',
      'composes: b',
    ],
  );
});

test('a breakpoint is a width condition of the page or of a container', () => {
  assert.equal(hasBreakpoint('@media (max-width: 600px) { .a { color: red; } }'), true);
  assert.equal(hasBreakpoint('@media (width >= 40rem) { .a { color: red; } }'), true);
  assert.equal(hasBreakpoint('@container (min-inline-size: 300px) { .a { color: red; } }'), true);
  assert.equal(hasBreakpoint('@media (prefers-color-scheme: dark) { .a { color: red; } }'), false);
  assert.equal(hasBreakpoint('.a { max-width: 600px; }'), false);
});

test('a pseudo-element followed by a pseudo-class is no build step: every browser drops it', () => {
  const scan = scanStyles('.toggle .ripple::after:not(:empty) { transform: translateZ(0); }');
  assert.deepEqual(needsBuild(scan, ['.toggle .ripple::after:not(:empty)', '::ng-deep .x']), [
    '::ng-deep .x',
  ]);
  // A name written onto a closed bracket is a selector no browser and no build step reads.
  assert.deepEqual(needsBuild(scan, [':where(.css-1p3)-placement-left .inner']), []);
});

// Failed while it was told as a selector the browser cannot read: it can, and it matches nothing.
test('a selector with an empty list matches nothing on either side, so no browser is asked', () => {
  const { selectors } = scanStyles(':is() { color: red; } .a:where( ), .b { color: blue; }');
  assert.deepEqual(selectors, ['.b']);
});
