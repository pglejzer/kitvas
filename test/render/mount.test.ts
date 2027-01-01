import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mountSource } from '../../src/render/domain/mount.ts';
import { DRAFT_SCRIPTS, pageHtml } from '../../src/render/domain/page.ts';
import { buildFiles } from '../../src/render/domain/report.ts';

test('the entry hands the frame runtime the states, its stamp and a way to mount the draft', () => {
  assert.equal(
    mountSource({
      providers: [],
      states: ['filled', 'empty'],
      defaultState: 'filled',
      options: [],
      shared: [],
      themes: [],
      things: false,
      runtime: 'abc123',
      unmarked: [],
      kit: true,
    }),
    [
      "import { flushSync } from 'react-dom';",
      "import { createRoot } from 'react-dom/client';",
      "import { startFrame } from 'kitvas-frame';",
      "import { Draft } from '@draft';",
      "import * as Kit from '@kit';",
      '',
      '(globalThis as { __KITVAS_KIT__?: unknown }).__KITVAS_KIT__ = Kit;',
      'const STATES: string[] = ["filled","empty"];',
      'const OPTIONS = [];',
      'const RUNTIME = "abc123";',
      "const asked = new URLSearchParams(window.location.search).get('state');",
      'const state = asked !== null && STATES.includes(asked) ? asked : "filled";',
      "const element = document.getElementById('root');",
      'if (element) {',
      '  const mount = () => {',
      '    const root = createRoot(element);',
      '    return {',
      '      render(shown: string): void {',
      '        document.documentElement.dataset.state = shown;',
      '        flushSync(() => root.render(<Draft state={shown} />));',
      '      },',
      '      unmount(): void {',
      '        root.unmount();',
      '      },',
      '    };',
      '  };',
      '  startFrame({ states: STATES, options: OPTIONS, initial: state, mount, runtime: RUNTIME });',
      '}',
      '',
    ].join('\n'),
  );
});

test('options go to the runtime as data and to the draft as the choice it is rendered with', () => {
  const source = mountSource({
    providers: [],
    states: ['filled'],
    defaultState: 'filled',
    options: [
      {
        id: 'columns',
        label: 'Columns "x"',
        default: '3',
        values: [
          { id: '3', label: 'Three' },
          { id: '2', label: 'Two' },
        ],
      },
    ],
    // Not the option `theme`: the themes stay out of the entry.
    shared: [],
    themes: [{ id: 'dark', attributes: { 'data-scheme': 'dark' } }],
    things: false,
    runtime: 'r',
    unmarked: [],
    kit: true,
  });
  assert.ok(source.includes('const OPTIONS = [{"id":"columns","label":"Columns \\"x\\"",'));
  assert.ok(!source.includes('THEMES'));
  assert.ok(source.includes('render(shown: string, choice: Record<string, string>): void {'));
  assert.ok(source.includes('root.render(<Draft state={shown} options={choice} />)'));
  assert.ok(source.includes('startFrame({ states: STATES, options: OPTIONS,'));
  // No second parser of the address: the runtime reads `opt-*` and sets the attributes.
  assert.ok(!source.includes('opt-'));
  assert.ok(!source.includes('data-opt'));
});

test('with the option theme, the attributes of the themes that have some go to the runtime', () => {
  const source = mountSource({
    providers: [],
    states: ['filled'],
    defaultState: 'filled',
    options: [
      {
        id: 'theme',
        label: 'Theme',
        default: 'light',
        values: [
          { id: 'light', label: 'Light' },
          { id: 'dark', label: 'Dark' },
        ],
      },
    ],
    shared: [],
    themes: [
      { id: 'light', attributes: {} },
      { id: 'dark', attributes: { 'data-mui-color-scheme': 'dark' } },
    ],
    things: false,
    runtime: 'r',
    unmarked: [],
    kit: true,
  });
  assert.ok(source.includes('const THEMES = {"dark":{"data-mui-color-scheme":"dark"}};'));
  assert.ok(
    source.includes(
      '  startFrame({ states: STATES, options: OPTIONS, initial: state, mount, runtime: RUNTIME, themes: THEMES });',
    ),
  );
  // The entry sets nothing itself: the runtime puts the attributes on the body.
  assert.ok(!source.includes('document.body'));
});

test('with the option theme, a provider gets the props of the theme that shows', () => {
  const themed = {
    from: 'antd',
    name: 'ConfigProvider',
    isDefault: false,
    props: {},
    bindings: [],
    themes: [
      {
        theme: 'dark',
        props: {},
        bindings: [{ prop: 'theme', from: '/kit/theme.ts', name: 'dark' }],
      },
    ],
  };
  const input = {
    providers: [themed],
    states: ['filled'],
    defaultState: 'filled',
    shared: [],
    themes: [
      { id: 'light', attributes: {} },
      { id: 'dark', attributes: {} },
    ],
    things: false,
    runtime: 'r',
    unmarked: [],
    kit: true,
  };
  const source = mountSource({
    ...input,
    options: [
      {
        id: 'theme',
        label: 'Theme',
        default: 'light',
        values: [
          { id: 'light', label: 'Light' },
          { id: 'dark', label: 'Dark' },
        ],
      },
    ],
  });
  assert.ok(
    source.includes(
      'root.render(<Provider0 theme={choice["theme"] === "dark" ? Theme0_0_0 : undefined}><Draft state={shown} options={choice} /></Provider0>)',
    ),
  );
  // No theme has attributes: nothing for the body.
  assert.ok(!source.includes('THEMES'));
  // Without the option the provider keeps its own props.
  assert.ok(
    mountSource({ ...input, options: [] }).includes(
      'root.render(<Provider0><Draft state={shown} /></Provider0>)',
    ),
  );
});

test('the entry makes no root itself: only `mount` does, when the runtime calls it', () => {
  const source = mountSource({
    providers: [],
    states: ['a'],
    defaultState: 'a',
    options: [],
    shared: [],
    themes: [],
    things: false,
    runtime: 'r',
    unmarked: [],
    kit: true,
  });
  const body = source.slice(source.indexOf('if (element) {'));
  assert.equal(body.match(/createRoot\(/g)?.length, 1);
  assert.ok(body.indexOf('const mount = () => {') < body.indexOf('createRoot('));
  assert.ok(!/^ {2}(mount\(\)|const root)/m.test(body), 'nothing is mounted by the entry');
});

test('the stamp of the runtime is written as a string, whatever it holds', () => {
  const source = mountSource({
    providers: [],
    states: ['a'],
    defaultState: 'a',
    options: [],
    shared: [],
    themes: [],
    things: false,
    runtime: '"x',
    unmarked: [],
    kit: true,
  });
  assert.ok(source.includes('const RUNTIME = "\\"x";'));
});

test('the providers of the kit wrap the draft, the first outermost', () => {
  const source = mountSource({
    providers: [
      { from: '@kit', name: 'Theme', isDefault: false, props: { mode: 'light' } },
      { from: 'some-lib', name: undefined, isDefault: true, props: {} },
    ],
    states: ['filled'],
    defaultState: 'filled',
    options: [],
    shared: [],
    themes: [],
    things: false,
    runtime: 'abc123',
    unmarked: [],
    kit: true,
  });
  assert.match(source, /^import \{ Theme as Provider0 \} from "@kit";$/m);
  assert.match(source, /^import Provider1 from "some-lib";$/m);
  assert.ok(
    source.includes(
      'root.render(<Provider0 mode={"light"}><Provider1><Draft state={shown} /></Provider1></Provider0>)',
    ),
  );
});

test('a provider bound to a theme export gets it as a prop, its import after the kit', () => {
  const source = mountSource({
    providers: [
      {
        from: '@acme/ui',
        name: 'AcmeProvider',
        isDefault: false,
        props: {},
        bindings: [{ prop: 'theme', from: '/work/app/src/theme', name: 'theme' }],
      },
    ],
    states: ['filled'],
    defaultState: 'filled',
    options: [],
    shared: [],
    themes: [],
    things: false,
    runtime: 'abc123',
    unmarked: [],
    kit: true,
  });
  assert.ok(
    source.includes(
      [
        "import * as Kit from '@kit';",
        'import { AcmeProvider as Provider0 } from "@acme/ui";',
        'import { theme as Binding0_0 } from "/work/app/src/theme";',
        '',
      ].join('\n'),
    ),
  );
  assert.ok(
    source.includes(
      'root.render(<Provider0 theme={Binding0_0}><Draft state={shown} /></Provider0>)',
    ),
  );
});

test('the page links the sheet and its scripts in their order, and escapes the title', () => {
  const html = pageHtml({ title: 'Bikes & <more>', scripts: DRAFT_SCRIPTS });
  assert.match(html, /^<!doctype html>\n<html lang="en">\n/);
  assert.ok(html.includes('<title>Bikes &amp; &lt;more&gt;</title>'));
  assert.ok(html.includes('<link rel="stylesheet" href="../css/index.css">'));
  const at = (file: string): number => html.indexOf(`<script src="../js/${file}"></script>`);
  assert.ok(html.indexOf('<div id="root"></div>') < at('vendor.js'));
  assert.ok(at('vendor.js') < at('index.js'), 'the vendor part runs first');
  const one = pageHtml({ title: 'Tiny examples', scripts: ['../js/index.js'] });
  assert.ok(one.includes('</div>\n<script src="../js/index.js"></script>\n</body>'));
  assert.ok(!one.includes('vendor.js'));
  assert.ok(!one.includes('<meta name="about"'));
});

test('a page may stand beside its files and say about itself what is text, never markup', () => {
  const html = pageHtml({
    title: 'Bikes',
    scripts: ['index.js'],
    style: 'index.css',
    meta: { name: 'about', content: 'A "new" <page> & more' },
  });
  assert.ok(html.includes('<link rel="stylesheet" href="index.css">'));
  assert.ok(html.includes('<script src="index.js"></script>'));
  assert.ok(
    html.includes('<meta name="about" content="A &quot;new&quot; &lt;page&gt; &amp; more">'),
  );
});

test('an entry for a page that leaves the studio holds no kit', () => {
  const source = mountSource({
    providers: [],
    states: ['filled'],
    defaultState: 'filled',
    options: [],
    shared: [],
    themes: [],
    things: false,
    runtime: '',
    unmarked: [],
    kit: false,
  });
  assert.ok(!source.includes('@kit'));
  assert.ok(!source.includes('__KITVAS_KIT__'));
});

test("the page has no browser margin, and the kit's own sheet comes after that and wins", () => {
  const html = pageHtml({ title: 'Bikes', scripts: DRAFT_SCRIPTS });
  const reset = html.indexOf('<style>body { margin: 0; }</style>');
  assert.ok(reset > 0);
  assert.ok(reset < html.indexOf('<link rel="stylesheet"'));
});

test('output paths sit in folders by file type', () => {
  assert.deepEqual(buildFiles('v2'), {
    html: 'v2/build/html/index.html',
    js: 'v2/build/js/index.js',
    vendor: 'v2/build/js/vendor.js',
    css: 'v2/build/css/index.css',
    ids: 'v2/build/json/ids.json',
  });
});

const RANGE = {
  id: 'range',
  label: 'Range',
  default: '30d',
  values: [
    { id: '30d', label: '30 days' },
    { id: '90d', label: '90 days' },
  ],
};

test('shared values are held by the entry and the draft is drawn through Held', () => {
  const source = mountSource({
    providers: [],
    states: ['filled'],
    defaultState: 'filled',
    options: [],
    shared: [RANGE],
    themes: [],
    things: false,
    runtime: 'r',
    unmarked: [],
    kit: true,
  });
  assert.ok(source.includes("import { useState } from 'react';"));
  assert.ok(source.includes("import { holdShared, startFrame } from 'kitvas-frame';"));
  assert.ok(source.includes('const SHARED = [{"id":"range","label":"Range","default":"30d",'));
  assert.ok(source.includes('const shared = holdShared(SHARED);'));
  assert.ok(source.includes('function Held(props: { state: string }) {'));
  assert.ok(source.includes('const [now, setNow] = useState(shared.get());'));
  assert.ok(
    source.includes(
      '<Draft {...props} shared={now} setShared={(change) => setNow(shared.set(change))} />',
    ),
  );
  assert.ok(source.includes('root.render(<Held state={shown} />)'));
  assert.ok(!source.includes('root.render(<Draft'));
});

test('with options and shared values Held takes the choice too', () => {
  const source = mountSource({
    providers: [],
    states: ['filled'],
    defaultState: 'filled',
    options: [RANGE],
    shared: [RANGE],
    themes: [],
    things: false,
    runtime: 'r',
    unmarked: [],
    kit: true,
  });
  assert.ok(source.includes('props: { state: string; options: Record<string, string> }'));
  assert.ok(source.includes('root.render(<Held state={shown} options={choice} />)'));
});

test('a draft with no shared values has no trace of them in the entry', () => {
  const source = mountSource({
    providers: [],
    states: ['filled'],
    defaultState: 'filled',
    options: [],
    shared: [],
    themes: [],
    things: false,
    runtime: 'r',
    unmarked: [],
    kit: true,
  });
  for (const word of ['holdShared', 'useState', 'Held', 'SHARED']) {
    assert.ok(!source.includes(word), word);
  }
});

const UNMARKED_BASE = {
  providers: [],
  states: ['filled'],
  defaultState: 'filled',
  options: [],
  shared: [],
  themes: [],
  things: false,
  runtime: 'r',
  kit: true,
};

test('the entry lists the unmarked kit components after the kit; with none it has no trace', () => {
  const source = mountSource({ ...UNMARKED_BASE, unmarked: ['Group', 'Layer'] });
  const kit = '(globalThis as { __KITVAS_KIT__?: unknown }).__KITVAS_KIT__ = Kit;';
  const list = '__KITVAS_UNMARKED__ = ["Group","Layer"]';
  assert.ok(source.includes(list));
  assert.ok(source.indexOf(kit) >= 0 && source.indexOf(kit) < source.indexOf(list));
  assert.ok(source.includes(`${kit}\n(globalThis as`));
  assert.ok(!mountSource({ ...UNMARKED_BASE, unmarked: [] }).includes('__KITVAS_UNMARKED__'));
});

const THINGS = {
  providers: [],
  states: ['filled'],
  defaultState: 'filled',
  options: [],
  shared: [],
  themes: [],
  unmarked: [],
  runtime: 'r',
  kit: true,
};

test('a bundle asked for ?thing= of a name it has imports Board; one with no thing has no trace of it', () => {
  const source = mountSource({ ...THINGS, things: true });
  assert.ok(source.includes("import { Board, Draft } from '@draft';"));
  assert.ok(source.includes("get('thing')"));
  assert.ok(source.includes('Object.hasOwn(Board, THING)'));
  assert.ok(source.includes("dataset.thing = Thing === null ? 'missing' : 'shown'"));
  assert.ok(source.includes('root.render(<Page state={shown} />)'));
  assert.ok(source.includes('if (THING === null) return <Draft {...props} />;'));
  const without = mountSource({ ...THINGS, things: false });
  for (const word of ['Board', 'THING', 'Page', 'data-thing', 'dataset.thing', 'threw']) {
    assert.ok(!without.includes(word), word);
  }
  assert.ok(without.includes('root.render(<Draft state={shown} />)'));
});

test("a thing's render that throws marks the page `threw` and is reported as React would (plan 31)", () => {
  const source = mountSource({ ...THINGS, things: true });
  assert.ok(source.includes('const root = createRoot(element, { onUncaughtError: threw });'));
  assert.ok(
    source.includes(
      [
        'function threw(error: unknown): void {',
        "  if (THING !== null) document.documentElement.dataset.thing = 'threw';",
        '  reportError(error);',
        '}',
      ].join('\n'),
    ),
  );
  // Still one root, made only by `mount`.
  const body = source.slice(source.indexOf('if (element) {'));
  assert.equal(body.match(/createRoot\(/g)?.length, 1);
});

test('a thing is drawn in the providers with the props a section gets, the shared values held by Held', () => {
  const source = mountSource({
    ...THINGS,
    providers: [{ from: '@kit', name: 'Provider', isDefault: false, props: {} }],
    shared: [{ id: 'q', label: 'Q', default: '', values: null }],
    things: true,
  });
  assert.ok(source.includes('<Provider0><Held state={shown} /></Provider0>'));
  assert.ok(
    source.includes(
      '<Page {...props} shared={now} setShared={(change) => setNow(shared.set(change))} />',
    ),
  );
  assert.ok(source.includes('function Page(props: Parameters<typeof Draft>[0]) {'));
  assert.ok(source.includes('return Thing === null ? null : <Thing {...props} />;'));
});
