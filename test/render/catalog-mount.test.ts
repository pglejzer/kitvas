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
