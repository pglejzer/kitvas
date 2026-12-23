import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CATALOG_BODY_RULE,
  catalogCss,
  catalogMountSource,
  exampleFunction,
  examplesSource,
} from '../../src/render/domain/catalog-mount.ts';

const EXAMPLES = [
  { key: 'Button.1', code: '<Button>Save</Button>' },
  { key: 'Icon.1', code: '<Icon name="check" />' },
];

test('the entry imports the runtime, the context reader before the kit, the kit, then every example, then starts', () => {
  const source = catalogMountSource({
    providers: [],
    components: ['Button', 'Icon'],
    examples: EXAMPLES,
    unmarked: [],
  });
  const order = [
    "import { flushSync } from 'react-dom';",
    "import { createRoot } from 'react-dom/client';",
    "import { startExample } from 'kitvas-example';",
    "import 'kitvas-contexts';",
    "import * as Kit from '@kit';",
    '(globalThis as { __KITVAS_KIT__?: unknown }).__KITVAS_KIT__ = Kit;',
    'const { Button, Icon } = Kit as Record<string, unknown>;',
    'function KitvasExample0() {',
    'function KitvasExample1() {',
    'class KitvasBoundary',
    'startExample({ keys: ["Button.1","Icon.1"], render });',
  ].map((line) => source.indexOf(line));
  assert.ok(
    order.every((at) => at >= 0),
    String(order),
  );
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
  assert.ok(
    source.includes(
      'const EXAMPLES: [string, () => unknown][] = [["Button.1", KitvasExample0], ["Icon.1", KitvasExample1]];',
    ),
  );
});

test('the entry lists the unmarked kit components after the kit; with none it has no trace', () => {
  const kit = '(globalThis as { __KITVAS_KIT__?: unknown }).__KITVAS_KIT__ = Kit;';
  const list = '__KITVAS_UNMARKED__ = ["Group","Layer"]';
  const source = catalogMountSource({
    providers: [],
    components: ['Button'],
    examples: EXAMPLES,
    unmarked: ['Group', 'Layer'],
  });
  assert.ok(source.includes(list));
  assert.ok(source.indexOf(kit) >= 0 && source.indexOf(kit) < source.indexOf(list));
  assert.ok(source.includes(`${kit}\n(globalThis as`));
  const none = catalogMountSource({
    providers: [],
    components: ['Button'],
    examples: EXAMPLES,
    unmarked: [],
  });
  assert.ok(!none.includes('__KITVAS_UNMARKED__'));
});

test('example code is inserted as JSX text inside a fragment', () => {
  const source = catalogMountSource({
    providers: [],
    components: ['Button'],
    examples: [EXAMPLES[0] ?? { key: '', code: '' }],
    unmarked: [],
  });
  assert.ok(
    source.includes('function KitvasExample0() {\n  return (<>\n<Button>Save</Button>\n</>);\n}'),
  );
  assert.equal(exampleFunction('X', '<a />'), 'function X() {\n  return (<>\n<a />\n</>);\n}');
});

test('leading const lines of the code are statements before the return; no such line keeps the bytes', () => {
  assert.equal(
    exampleFunction('X', 'const dialog = useDialog();\n<Dialog {...dialog} />'),
    'function X() {\n  const dialog = useDialog();\n  return (<>\n<Dialog {...dialog} />\n</>);\n}',
  );
  assert.equal(
    exampleFunction('X', 'const a = useA();\nconst b = useB(a);\n<Box b={b} />'),
    'function X() {\n  const a = useA();\n  const b = useB(a);\n  return (<>\n<Box b={b} />\n</>);\n}',
  );
  // A const that is not a leading line stays JSX text.
  assert.equal(
    exampleFunction('X', '<p />\nconst x = 1;'),
    'function X() {\n  return (<>\n<p />\nconst x = 1;\n</>);\n}',
  );
});

test('with hook lines the marks of the catalog still sit on the right example', () => {
  const examples = [
    { key: 'A.1', code: 'const one = useOne();\n<Box one={one} />' },
    { key: 'B.1', code: '<Box />' },
  ];
  const source = examplesSource(examples);
  const lines = source.split('\n');
  const firstB = lines.indexOf('function KitvasExample1() {') + 1;
  assert.ok(firstB > 0);
  // Each function is its code's lines plus the four lines around them (const lines count as code).
  assert.equal(firstB, 1 + 2 + 4 + 1);
});

test('opens writes the click after the first render; without it there is none', () => {
  const click = 'button[aria-expanded="false"]';
  const withOpens = catalogMountSource({
    providers: [],
    components: ['Box'],
    examples: [{ key: 'A.1', code: '<Box />', opens: true }],
    unmarked: [],
  });
  assert.ok(withOpens.includes(click), withOpens);
  assert.ok(withOpens.includes('.click()'));
  assert.ok(withOpens.indexOf('.click()') > withOpens.indexOf('flushSync(() => root.render('));
  const without = catalogMountSource({
    providers: [],
    components: ['Box'],
    examples: [{ key: 'A.1', code: '<Box />' }],
    unmarked: [],
  });
  assert.ok(!without.includes('aria-expanded'));
  assert.ok(!without.includes('.click()'));
});

test('server imports the server renderer and puts markup in through a contextual fragment; none without', () => {
  const withServer = catalogMountSource({
    providers: [],
    components: ['Box'],
    examples: [
      { key: 'A.1', code: '<Box />', server: true },
      { key: 'B.1', code: '<Box />' },
    ],
    unmarked: [],
  });
  assert.ok(withServer.includes("from 'react-dom/server.browser'"));
  assert.ok(withServer.includes('renderToString'));
  assert.ok(withServer.includes('createContextualFragment'));
  // The markup goes in under the example's component, so what its scripts do is put down to it.
  assert.ok(withServer.includes("import { served } from 'kitvas-effects';"));
  assert.ok(!withServer.includes("import 'kitvas-effects';"));
  assert.match(
    withServer,
    /served\(key\.slice\(0, key\.lastIndexOf\('\.'\)\), \(\) =>\s+element\.replaceChildren\(/,
  );
  const without = catalogMountSource({
    providers: [],
    components: ['Box'],
    examples: EXAMPLES,
    unmarked: [],
  });
  assert.ok(!without.includes('react-dom/server'));
  assert.ok(!without.includes('createContextualFragment'));
  assert.ok(!without.includes('served'));
});

test('the entry imports the effects reader right after the context reader', () => {
  const source = catalogMountSource({
    providers: [],
    components: [],
    examples: EXAMPLES,
    unmarked: [],
  });
  const contexts = source.indexOf("import 'kitvas-contexts';");
  const effects = source.indexOf("import 'kitvas-effects';");
  assert.ok(contexts >= 0 && effects > contexts);
  assert.ok(effects < source.indexOf("import * as Kit from '@kit';"));
});

test('the examples alone are the functions the entry holds, for class names', () => {
  assert.equal(
    examplesSource(EXAMPLES),
    'function KitvasExample0() {\n  return (<>\n<Button>Save</Button>\n</>);\n}\n\n' +
      'function KitvasExample1() {\n  return (<>\n<Icon name="check" />\n</>);\n}\n',
  );
  assert.equal(examplesSource([]), '\n');
});

test('a failure inside an example is caught and reported as not shown', () => {
  const source = catalogMountSource({
    providers: [],
    components: [],
    examples: EXAMPLES,
    unmarked: [],
  });
  assert.ok(source.includes('componentDidCatch() {\n    failed = true;'));
  assert.ok(
    source.includes(
      'flushSync(() => root.render(<KitvasBoundary><KitvasShown /></KitvasBoundary>));',
    ),
  );
  assert.ok(source.includes('  return !failed;'));
  // A key the bundle does not hold renders nothing.
  assert.match(source, /if \([^)]*!entry[^)]*\) return false;/);
});

test('each render makes its own root, after the root of the render before is unmounted', () => {
  const source = catalogMountSource({
    providers: [],
    components: [],
    examples: EXAMPLES,
    unmarked: [],
  });
  // No root made once at load: a page kept loaded draws one example after another.
  assert.ok(!source.includes('const root = element ? createRoot(element) : undefined;'));
  const render = source.slice(source.indexOf('const render ='), source.indexOf('startExample('));
  assert.ok(render.includes("document.getElementById('root')"), render);
  const order = ['.unmount()', 'createRoot(', 'flushSync('].map((part) => render.indexOf(part));
  assert.ok(
    order.every((at) => at >= 0),
    String(order),
  );
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
});

test('no components and no examples still gives a valid entry without a destructuring', () => {
  const source = catalogMountSource({
    providers: [],
    components: [],
    examples: [],
    unmarked: [],
  });
  assert.ok(!source.includes('Kit as Record'));
  assert.ok(source.includes('const EXAMPLES: [string, () => unknown][] = [];'));
  assert.ok(source.includes('startExample({ keys: [], render });'));
});

test('the providers wrap the boundary, the first outermost', () => {
  const source = catalogMountSource({
    providers: [
      { from: '@kit', name: 'Theme', isDefault: false, props: { mode: 'light' } },
      { from: 'some-lib', name: undefined, isDefault: true, props: {} },
    ],
    components: ['Button'],
    examples: [EXAMPLES[0] ?? { key: '', code: '' }],
    unmarked: [],
  });
  assert.match(source, /^import \{ Theme as Provider0 \} from "@kit";$/m);
  assert.match(source, /^import Provider1 from "some-lib";$/m);
  assert.ok(
    source.includes(
      'root.render(<Provider0 mode={"light"}><Provider1><KitvasBoundary><KitvasShown /></KitvasBoundary></Provider1></Provider0>)',
    ),
  );
});

test("the entry hands on the kit's themes, and its providers take the shown theme's props", () => {
  const themes = {
    option: {
      id: 'theme',
      label: 'theme',
      default: 'light',
      values: [
        { id: 'light', label: 'Light' },
        { id: 'dark', label: 'Dark' },
      ],
    },
    attributes: { dark: { 'data-acme-scheme': 'dark' } },
  };
  const source = catalogMountSource({
    providers: [
      {
        from: '@kit',
        name: 'Theme',
        isDefault: false,
        props: { mode: 'light' },
        themes: [{ theme: 'dark', props: { mode: 'dark' }, bindings: [] }],
      },
    ],
    components: ['Button'],
    examples: [EXAMPLES[0] ?? { key: '', code: '' }],
    themes,
    unmarked: [],
  });
  assert.ok(source.includes(`const THEMES = ${JSON.stringify(themes)};`));
  assert.ok(source.includes('startExample({ keys: ["Button.1"], render, themes: THEMES });'));
  assert.ok(source.includes('const render = (key: string, theme?: string): boolean => {'));
  assert.ok(source.includes('<Provider0 mode={theme === "dark" ? "dark" : "light"}>'));
  // Without themes the provider keeps its own props.
  const plain = catalogMountSource({
    providers: [{ from: '@kit', name: 'Theme', isDefault: false, props: { mode: 'light' } }],
    components: ['Button'],
    examples: [EXAMPLES[0] ?? { key: '', code: '' }],
    unmarked: [],
  });
  assert.ok(!plain.includes('THEMES'));
  assert.ok(plain.includes('<Provider0 mode={"light"}>'));
});

test('the sheet is tokens, kit styles, then the page rule', () => {
  assert.equal(catalogCss(':root {}\n', '.a {}\n'), `:root {}\n\n.a {}\n\n${CATALOG_BODY_RULE}`);
  assert.ok(CATALOG_BODY_RULE.startsWith('body {\n  margin: 0;\n  padding: 16px;\n}\n'));
  // A modal dialog starts at the top at full height, so the frame can grow to fit it.
  assert.match(
    CATALOG_BODY_RULE,
    /dialog:modal \{[^}]*inset-block-end: auto;[^}]*max-height: none;/,
  );
});
