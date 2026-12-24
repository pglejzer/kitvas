// The reference run with a fake bundler, fake sheets and a fake browser: what it asks of each, and
// what it makes of a page's answer. The page's answer is data from a package, so every test holds
// it to the port's shape.

import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { referenceRun } from '../../../src/checks/app/reference-run.ts';
import { pinnedFrame } from '../../../src/checks/domain/kit/original-page.ts';
import type { PageRun, PageRunReport } from '../../../src/checks/index.ts';
import {
  type AngularRequest,
  type ReferenceDrawn,
  type ReferenceExample,
  type ReferenceRun,
  RUN_LINE,
  type VueRequest,
} from '../../../src/kit/index.ts';
import { CATALOG_BODY_RULE } from '../../../src/render/index.ts';
import { referenceDir } from '../../../src/shared/index.ts';
import { answer, BUNDLE_JS, type ShopOptions, shop } from './helpers/run-shop.ts';
import {
  namedProject,
  removeProject,
  STARTED,
  TINY,
  TINY_ENTRIES,
} from './helpers/tiny-package.ts';

/** A project that names every package a starter loads; the fakes read nothing else of it. */
const PROJECT = namedProject();
after(() => removeProject(PROJECT));

const button = { name: 'TinyButton', from: `${TINY}/button` };
const EXAMPLES: ReferenceExample[] = [
  {
    key: 'TinyButton.1',
    markup: '<button wd-button data-kv-scope="TinyButton">Save</button>',
    imports: [button],
    reads: [{ member: 'tone', fields: [], args: null, as: 'tone' }],
  },
  {
    key: 'TinyButton.2',
    markup: `<button wd-button data-kv-scope="TinyButton" [tone]="'quiet'">Save</button>`,
    imports: [button],
    reads: [{ member: 'tone', fields: [], args: null, as: 'tone' }],
  },
  {
    key: 'TinyListItem.1',
    markup: '<wd-list-item data-kv-scope="TinyListItem">One</wd-list-item>',
    imports: [{ name: 'TinyListItem', from: `${TINY}/list` }],
    reads: [],
  },
];

/** The frame the judge's pages have, last on the page: what a package's code puts there moves none of it. */
const FRAME = [CATALOG_BODY_RULE, pinnedFrame('html, body', 'body')];

const request = (project = PROJECT): AngularRequest => ({
  project,
  package: TINY,
  technology: 'angular',
  entries: TINY_ENTRIES,
  styles: ['src/theme.scss', 'src/base.css'],
  providers: [],
  examples: EXAMPLES,
});

/** The answer with its example at `index` swapped for `other`. */
function withExample(index: number, other: unknown): unknown {
  const good = answer();
  return {
    ...good,
    examples: good.examples.map((example, at) => (at === index ? other : example)),
  };
}

const NO_ANSWER: ReferenceRun = {
  state: 'not-run',
  why: 'the page gave no answer kitvas can read',
};

test("a page that does not answer in its time is the run's reason: the package did not settle in 60 s", async () => {
  const { deps, runs } = shop({ page: () => ({ state: 'late' }) });

  assert.deepEqual(await referenceRun(deps, request()), {
    state: 'not-run',
    why: 'the package did not settle in 60 s',
  });
  // The whole page run has that time, and the page is told so.
  assert.equal(runs[0]?.timeoutMs, 60_000);
});

test("a framework that does not start is the run's reason, with its own first line", async () => {
  const { deps } = shop({
    page: () => ({
      state: 'failed',
      error: 'E100: no compiler is loaded.\n    at start (index.js:4:2)',
    }),
  });

  assert.deepEqual(await referenceRun(deps, request()), {
    state: 'not-run',
    why: 'the package did not start: E100: no compiler is loaded.',
  });
});

test('with no browser the run did not happen: no browser', async () => {
  const { deps, runs } = shop({ browser: 'none' });

  assert.deepEqual(await referenceRun(deps, request()), { state: 'not-run', why: 'no browser' });
  assert.equal(runs.length, 0);
});

test('a browser that cannot start is no browser', async () => {
  const none = shop({ browser: 'missing' });
  assert.deepEqual(await referenceRun(none.deps, request()), {
    state: 'not-run',
    why: 'no browser',
  });
  assert.equal(none.runs.length, 0);

  // One that starts and whose pages can run no script counts the same, and is closed.
  const old = shop({ browser: 'no-run' });
  assert.deepEqual(await referenceRun(old.deps, request()), {
    state: 'not-run',
    why: 'no browser',
  });
  assert.equal(old.closed(), 1);
});

test('a framework package the project lacks is named with the install command, and the browser is never opened', async () => {
  for (const lacking of STARTED) {
    const project = namedProject(lacking);
    try {
      const { deps, opened, runs } = shop();

      assert.deepEqual(await referenceRun(deps, request(project)), {
        state: 'not-run',
        why: `${lacking} is not installed in the project (npm install ${lacking})`,
      });
      assert.equal(opened(), 0, lacking);
      assert.equal(runs.length, 0, lacking);
    } finally {
      removeProject(project);
    }
  }
});

test("a bundle error is the run's reason with its first line", async () => {
  const { deps, runs } = shop({
    errors: [
      {
        source: 'bundle',
        file: 'reference.ts',
        line: 3,
        column: 1,
        message: `Could not resolve "${TINY}/button"\nYou can mark the path as external.`,
      },
      { source: 'bundle', file: 'reference.ts', line: 4, column: 1, message: 'A second error.' },
    ],
  });

  assert.deepEqual(await referenceRun(deps, request()), {
    state: 'not-run',
    why: `the package did not bundle: Could not resolve "${TINY}/button"`,
  });
  // A script that did not bundle reaches no page.
  assert.equal(runs.length, 0);
});

test("the page is asked once, with every example in the request's order", async () => {
  const { deps, runs, bundles } = shop();
  const asked = request();

  await referenceRun(deps, asked);

  assert.equal(runs.length, 1);
  const run = runs[0];
  assert.ok(run);
  assert.deepEqual(run.input, { examples: asked.examples });
  assert.equal(run.script, BUNDLE_JS);

  // One bundle, of the project's own packages: the starter and every entry point as a namespace,
  // and the global function the page is asked to call.
  assert.equal(bundles.length, 1);
  const bundle = bundles[0];
  assert.ok(bundle);
  assert.equal(bundle.project, asked.project);
  const { source } = bundle.entry;
  assert.ok(source.includes('tiny-starter.ts'), source);
  for (const entry of asked.entries) {
    assert.match(source, new RegExp(`import \\* as [\\w$]+ from ['"]${entry}['"]`));
  }
  assert.match(run.call, /^[A-Za-z_$][\w$]*$/);
  assert.ok(source.includes(run.call), source);
});

test("the framework's router is bundled beside the framework when the project has it, and only then", async () => {
  const project = namedProject();
  try {
    const router = join(project, 'node_modules', '@angular', 'router');
    mkdirSync(router, { recursive: true });
    writeFileSync(join(router, 'package.json'), '{"name":"@angular/router","version":"1.0.0"}\n');
    const { deps, bundles } = shop();
    await referenceRun(deps, request(project));
    await referenceRun(deps, request());
    const [had = '', lacked = ''] = bundles.map((bundle) => bundle.entry.source);
    // Failed while the run bundled the framework's four packages only: a class that reads the
    // router threw that it has no provider.
    const handed = /import \* as (\w+) from "@angular\/router";/.exec(had)?.[1];
    assert.ok(handed !== undefined, had);
    assert.match(had, new RegExp(`start\\(\\{[^}]*"@angular/router": ${handed}\\b`));
    assert.ok(!lacked.includes('@angular/router'), lacked);
  } finally {
    removeProject(project);
  }
});

test("the package is bundled in the project's own folder for it, which the run makes first", async () => {
  const { deps, steps } = shop();
  const asked = request();

  await referenceRun(deps, asked);

  // A person may have deleted the cache: the run asks for the folder each time, before the bundle.
  const folder = referenceDir(asked.project);
  assert.deepEqual(steps, [`folder ${folder}`, `bundle ${folder}`]);
});

test("the kit's sheets reach the page before the script, compiled as an original's are, then the judge's frame, in the run's folder", async () => {
  const { deps, runs, sheets } = shop();
  const asked = request();

  await referenceRun(deps, asked);

  // Each sheet goes through the project's own style compiler, in the kit's order.
  assert.deepEqual(
    sheets.map(({ project, file }) => ({ project, file })),
    asked.styles.map((file) => ({ project: asked.project, file })),
  );
  // The page gets the compiled texts as its styles, which it adds before the script, and the frame
  // the judge's pages have last, pinned as there; it stands in the run's folder, where the files the
  // styles name load.
  assert.deepEqual(runs[0]?.css, ['/* src/theme.scss */', '/* src/base.css */', ...FRAME]);
  assert.equal(runs[0]?.script, BUNDLE_JS);
  assert.equal(runs[0]?.dir, referenceDir(asked.project));
});

test('a sheet of the kit with nothing in it is not handed to the page', async () => {
  const { deps, runs } = shop({
    sheet: ({ file }) => (file === 'src/base.css' ? { ok: true, css: '\n' } : undefined),
  });
  await referenceRun(deps, request());
  // Failed while the page was handed it: it refused a style of no text, and the run stopped.
  assert.deepEqual(runs[0]?.css, ['/* src/theme.scss */', ...FRAME]);
});

test("a sheet of the kit that does not compile is the run's reason, and the browser is never opened", async () => {
  const { deps, opened, bundles } = shop({
    sheet: ({ file }) =>
      file === 'src/base.css'
        ? { ok: false, reason: 'failed', detail: 'src/base.css: Undefined variable.' }
        : undefined,
  });

  // The package would draw without the look the kit gives its originals: no run is the honest answer.
  assert.deepEqual(await referenceRun(deps, request()), {
    state: 'not-run',
    why: 'a sheet of the kit did not compile: src/base.css: Undefined variable.',
  });
  assert.equal(opened(), 0);
  assert.equal(bundles.length, 0);
});

test("a page that fails is the run's reason", async () => {
  const { deps } = shop({
    page: () => {
      throw new Error('The page has been closed.\n    at run (page.js:1:1)');
    },
  });

  // The run never throws: a page that broke is an answer too.
  assert.deepEqual(await referenceRun(deps, request()), {
    state: 'not-run',
    why: 'the package did not start: The page has been closed.',
  });
});

test("an answer that is not the contract's is refused whole", async () => {
  const good = answer();
  const drawn = good.examples[0];
  const refused = good.examples[2];
  assert.ok(drawn?.state === 'drawn' && refused?.state === 'refused');
  const { html: _html, ...noMarkup } = drawn;
  const { why: _why, ...noReason } = refused;
  const bad: [string, unknown][] = [
    ['nothing', undefined],
    ['a text', 'drawn'],
    ['no list of examples', { ...good, examples: 'TinyButton.1' }],
    ['a style text that is no text', { ...good, css: 7 }],
    ['no style text', { examples: good.examples }],
    ['a drawn example with no markup', withExample(0, noMarkup)],
    ['markup that is no text', withExample(0, { ...drawn, html: 5 })],
    ['a state that is neither', withExample(0, { ...drawn, state: 'mounted' })],
    ['a refusal with no reason', withExample(2, noReason)],
    ['values that are no record', withExample(0, { ...drawn, values: ['plain'] })],
    ['a number JSON lacks', withExample(0, { ...drawn, values: { ratio: Number.NaN } })],
    ['held whole other than true', withExample(0, { ...drawn, whole: false })],
    ['an example nobody asked for', withExample(1, { ...drawn, key: 'TinyOther.1' })],
    ['an example short', { ...good, examples: good.examples.slice(0, 2) }],
    ['the examples in another order', { ...good, examples: [...good.examples].reverse() }],
  ];

  for (const [what, value] of bad) {
    const { deps } = shop({ page: () => ({ state: 'returned', value }) });
    // One part that does not hold refuses the examples beside it too.
    assert.deepEqual(await referenceRun(deps, request()), NO_ANSWER, what);
  }
});

test('a drawn example and a refused one both come back, each under its key', async () => {
  const { deps } = shop();

  const run = await referenceRun(deps, request());

  const expected: ReferenceRun = { state: 'ran', ...answer() };
  assert.deepEqual(run, expected);
  assert.ok(run.state === 'ran');
  const states = run.examples.map((example: ReferenceDrawn) => [example.key, example.state]);
  assert.deepEqual(states, [
    ['TinyButton.1', 'drawn'],
    ['TinyButton.2', 'drawn'],
    ['TinyListItem.1', 'refused'],
  ]);
});

test('an example the page held whole comes back held whole', async () => {
  const stand = '<wd-list><wd-list-item data-kv-scope="TinyListItem">Mail</wd-list-item></wd-list>';
  const whole = { key: 'TinyListItem.1', state: 'drawn', html: stand, values: {}, whole: true };
  const { deps } = shop({ page: () => ({ state: 'returned', value: withExample(2, whole) }) });

  const run = await referenceRun(deps, request());

  assert.ok(run.state === 'ran');
  assert.deepEqual(run.examples[2], whole);
});

// Failed while the walk had five minutes whatever the kit: a kit of a few hundred examples ran out
// of it in its last window, and the examples at its end were read there at rest only.
test('the page is asked to walk each example as the judge walks a page: four controls, five seconds for each example in each window', async () => {
  const { deps, runs } = shop();

  await referenceRun(deps, request());
  await referenceRun(deps, { ...request(), examples: [...EXAMPLES, ...EXAMPLES] });

  // In each window the judge reads an original in.
  assert.deepEqual(runs[0]?.walk, {
    controls: 4,
    ms: 3 * 2 * 5000,
    windows: [
      { width: 1280, height: 900 },
      { width: 390, height: 900 },
    ],
  });
  // A kit with twice the examples has twice the time.
  assert.equal(runs[1]?.walk?.ms, 6 * 2 * 5000);
  // The start and the end keep their own time.
  assert.equal(runs[0]?.timeoutMs, 60_000);
});

test('the states the walk kept of an example come back with it, and a state that is none refuses the answer', async () => {
  const [first] = answer().examples;
  const lit = {
    state: 'focus',
    control: 0,
    html: '<button wd-button="" data-kv-scope="TinyButton" class="wd-button wd-button--lit" data-kv-focus="">Save</button>',
    width: 1280,
  };
  const walked = shop({
    page: () => ({ state: 'returned', value: withExample(0, { ...first, states: [lit] }) }),
  });

  const run = await referenceRun(walked.deps, request());

  assert.ok(run.state === 'ran');
  assert.deepEqual(run.examples[0], { ...first, states: [lit] });
  // Walked with nothing kept is an answer too.
  const none = shop({
    page: () => ({ state: 'returned', value: withExample(0, { ...first, states: [] }) }),
  });
  const quiet = await referenceRun(none.deps, request());
  assert.ok(quiet.state === 'ran');
  assert.deepEqual(quiet.examples[0], { ...first, states: [] });

  const bad = [
    { ...lit, state: 'held' },
    { ...lit, control: '0' },
    { state: 'focus', control: 0 },
    { ...lit, width: '1280' },
  ];
  for (const state of bad) {
    const { deps } = shop({
      page: () => ({ state: 'returned', value: withExample(0, { ...first, states: [state] }) }),
    });
    assert.deepEqual(await referenceRun(deps, request()), NO_ANSWER, JSON.stringify(state));
  }
});

test('the session is closed after a run and after a failure', async () => {
  const pages: [string, NonNullable<ShopOptions['page']>][] = [
    ['a run', () => ({ state: 'returned', value: answer() })],
    ['a page that failed', () => ({ state: 'failed', error: 'E100: no compiler is loaded.' })],
    [
      'a page that threw',
      () => {
        throw new Error('The page has been closed.');
      },
    ],
    ['an answer that is refused', () => ({ state: 'returned', value: 'drawn' })],
  ];

  for (const [what, page] of pages) {
    const { deps, opened, closed } = shop({ page });
    await referenceRun(deps, request());
    assert.equal(opened(), 1, what);
    assert.equal(closed(), 1, what);
  }
});

test("the page's script makes each call the project makes of a provider function, with what the call imports and the constants it uses", async () => {
  const { deps, bundles } = shop();
  const preset = `import { Ink } from "${PROJECT.replaceAll('\\', '/')}/src/ink";`;
  const asked: AngularRequest = {
    ...request(),
    providers: [
      {
        name: 'provideTinyTheme',
        imports: [`import { provideTinyTheme as themed } from "${TINY}/theme";`, preset],
        consts: ['const depth = 2;'],
        call: 'themed({ theme: { ink: Ink, depth } })',
      },
      // A second call of the same file imports the same preset: the script imports it once.
      { name: 'provideTinyTone', imports: [preset], consts: [], call: 'provideTinyTone(Ink)' },
    ],
  };

  await referenceRun(deps, asked);

  const source = bundles[0]?.entry.source ?? '';
  // Failed while the script held nothing of the project's calls.
  assert.equal(source.split(preset).length, 2, source);
  assert.ok(source.includes(`import { provideTinyTheme as themed } from "${TINY}/theme";`), source);
  // Each call under the name the package exports it by, its constants inside its own function.
  assert.match(
    source,
    /"provideTinyTheme": \(\) => \{\nconst depth = 2;\n\s*return themed\(\{ theme: \{ ink: Ink, depth \} \}\);\n\s*\},/,
  );
  assert.match(source, /"provideTinyTone": \(\) => \{\n\s*return provideTinyTone\(Ink\);\n\s*\},/);
  // The starter is handed them after the page's input.
  assert.match(source, /start\(\{[^\n]*\}, \{[^\n]*\}, input, (\w+)\);/);
  const handed = /input, (\w+)\);/.exec(source)?.[1] ?? '';
  assert.ok(source.includes(`const ${handed} = {`), source);
});

/** A project with a framework's folder in it, for the test alone. */
function vueProject(t: TestContext): string {
  const project = namedProject();
  t.after(() => removeProject(project));
  const folder = join(project, 'node_modules', 'vue');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'package.json'), '{"name":"vue","version":"3.0.0"}\n');
  return project;
}

const vueRequest = (project: string): VueRequest => ({
  project,
  package: TINY,
  technology: 'vue',
  kit: join(project, 'kit.ts'),
  styles: [],
  examples: [
    { key: 'TinyButton.1', code: '<TinyButton>Save</TinyButton>', imports: ['TinyButton'] },
    { key: 'TinyButton.2', code: '<TinyOpen>', imports: ['TinyOpen', 'TinyButton'] },
    { key: 'TinyListItem.1', code: '<TinyListItem />', imports: ['TinyListItem'] },
  ],
});

test("a Vue package's examples are bundled as JSX over the kit's entry, with Vue's own names", async (t) => {
  const { deps, bundles, runs } = shop();
  const asked = vueRequest(vueProject(t));

  const run = await referenceRun(deps, asked);

  assert.equal(run.state, 'ran');
  assert.equal(bundles.length, 1);
  const [bundle] = bundles;
  assert.ok(bundle);
  // Read as TSX, `@kit` the kit's entry and `vue` the project's own.
  assert.match(bundle.entry.name, /\.tsx$/);
  assert.deepEqual(bundle.alias, { '@kit': asked.kit });
  assert.equal(bundle.vue, 'own');
  assert.equal(bundle.project, asked.project);
  const { source } = bundle.entry;
  // Each name once, however many examples use it.
  assert.ok(source.includes('const { TinyButton, TinyOpen, TinyListItem } = KitvasKit;'), source);
  assert.match(source, /function KitvasExample0\(\) \{\n\s*return \(<>\n<TinyButton>Save</);
  // The starter is handed Vue, what the kit gives an application, and each example the page is
  // asked for, by its key.
  assert.ok(
    source.includes(
      '{ "TinyButton.1": KitvasExample0, "TinyButton.2": KitvasExample1, "TinyListItem.1": KitvasExample2 }',
    ),
    source,
  );
  assert.ok(source.includes(`globalThis.${runs[0]?.call} = ({ examples }) =>`), source);
  assert.deepEqual(runs[0]?.input, { examples: asked.examples });
});

/** A Vue request of `count` examples, `Tiny.1` and on. */
const manyVue = (project: string, count: number): VueRequest => ({
  ...vueRequest(project),
  examples: Array.from({ length: count }, (_, at) => ({
    key: `Tiny.${at + 1}`,
    code: '<Tiny />',
    imports: ['Tiny'],
  })),
});

/** The keys of the examples a page was asked for. */
const askedKeys = ({ input }: PageRun): string[] =>
  (input as { examples: { key: string }[] }).examples.map(({ key }) => key);

/** What a page that drew each example it was asked for answers, with the sheets it wrote. */
const drewAll = (input: PageRun, written: string[] = []): PageRunReport => ({
  state: 'returned',
  value: {
    examples: askedKeys(input).map((key) => ({ key, state: 'drawn', html: key, values: {} })),
    css: written.join('\n'),
    written,
  },
});

test('the examples of a Vue package are drawn ten to a page, a few pages at once, and come back in order whichever page ends first', async (t) => {
  let open = 0;
  let most = 0;
  const { deps, runs, bundles, opened, closed } = shop({
    async page(input) {
      open += 1;
      most = Math.max(most, open);
      // The first page is the last to answer.
      await new Promise((resolve) =>
        setTimeout(resolve, askedKeys(input)[0] === 'Tiny.1' ? 40 : 1),
      );
      open -= 1;
      return drewAll(input);
    },
  });
  const asked = manyVue(vueProject(t), 25);
  const keys = asked.examples.map(({ key }) => key);

  const run = await referenceRun(deps, asked);

  // Failed while one page drew every example.
  assert.deepEqual(runs.map(askedKeys), [keys.slice(0, 10), keys.slice(10, 20), keys.slice(20)]);
  assert.equal(most, deps.pages);
  assert.ok(run.state === 'ran');
  assert.deepEqual(
    run.examples.map(({ key }) => key),
    keys,
  );
  // One bundle and one browser for them all; each page has the time of its own examples.
  assert.deepEqual([bundles.length, opened(), closed()], [1, 1, 1]);
  assert.deepEqual(
    runs.map(({ timeoutMs, walk }) => `${timeoutMs} ${walk?.ms}`),
    ['70000 100000', '70000 100000', '65000 50000'],
  );
});

test('a style written on several pages stands once, in the order the pages wrote it, whichever ends first', async (t) => {
  // The second page puts a sheet between two the first page wrote too, and one ahead of all.
  const sheets = [
    ['.base{}', '.button{}', '.last{}'],
    ['.reset{}', '.base{}', '.menu{}', '.last{}'],
  ];
  const project = vueProject(t);
  for (const slow of [0, 1]) {
    const { deps } = shop({
      async page(input) {
        const at = askedKeys(input).includes('Tiny.1') ? 0 : 1;
        await new Promise((resolve) => setTimeout(resolve, at === slow ? 20 : 1));
        return drewAll(input, sheets[at]);
      },
    });

    const run = await referenceRun(deps, manyVue(project, 11));

    assert.ok(run.state === 'ran');
    const joined = ['.reset{}', '.base{}', '.button{}', '.menu{}', '.last{}'];
    assert.deepEqual(run.written, joined, `page ${slow} ends last`);
    assert.equal(run.css, joined.join('\n'));
  }
});

test('a style one page wrote twice stands once, where it stood last, and moves no other', async (t) => {
  const { deps } = shop({
    page: (input) =>
      drewAll(input, askedKeys(input).includes('Tiny.1') ? ['.a{}', '.b{}', '.c{}', '.b{}'] : []),
  });

  const run = await referenceRun(deps, manyVue(vueProject(t), 11));

  // Failed while a sheet met again moved the place of the ones before it.
  assert.ok(run.state === 'ran');
  assert.deepEqual(run.written, ['.a{}', '.c{}', '.b{}']);
});

test("the css the package's modules import is on the page after the kit's sheets, and comes back ahead of what its code wrote", async (t) => {
  const css = '.wd-button { border: 0; }\n';
  const asked = { ...vueRequest(vueProject(t)), styles: ['src/theme.scss'] };
  const { deps, runs } = shop({ css });

  const run = await referenceRun(deps, asked);

  // Failed while the run dropped it: the package drew, and its original stood, without its look.
  assert.deepEqual(runs[0]?.css, ['/* src/theme.scss */', css, ...FRAME]);
  assert.ok(run.state === 'ran');
  assert.equal(run.css, `${css}${RUN_LINE}\n${answer().css}`);
  // Of it, the code wrote none as it ran.
  assert.deepEqual(run.written, []);
});

test('the examples of a page that did not answer are refused with its reason, and the other pages keep theirs', async (t) => {
  const { deps } = shop({
    page: (input) => (askedKeys(input).includes('Tiny.1') ? { state: 'late' } : drewAll(input)),
  });

  const run = await referenceRun(deps, manyVue(vueProject(t), 12));

  assert.ok(run.state === 'ran');
  const why = 'the package did not settle in 70 s';
  assert.deepEqual(run.examples[0], { key: 'Tiny.1', state: 'refused', why });
  const drawn = run.examples.filter(({ state }) => state === 'drawn');
  assert.equal(run.examples.length, 12);
  assert.deepEqual(drawn, [run.examples[10], run.examples[11]]);
});

test('an example that does not parse is a function that says so, and the others are bundled', async (t) => {
  const { deps, bundles } = shop();

  await referenceRun(deps, vueRequest(vueProject(t)));

  const source = bundles[0]?.entry.source ?? '';
  // Its text in the bundle would refuse the whole script.
  assert.ok(!source.includes('<TinyOpen>'), source);
  assert.match(
    source,
    /function KitvasExample1\(\) \{\n\s*throw new Error\("[^"]*not parse"\);\n\}/,
  );
  assert.ok(source.includes('<TinyListItem />'), source);
});

test('a start that mounts the examples one after another has a second more for each', async (t) => {
  const { deps, runs } = shop({ page: () => ({ state: 'late' }) });

  assert.deepEqual(await referenceRun(deps, vueRequest(vueProject(t))), {
    state: 'not-run',
    why: 'the package did not settle in 63 s',
  });
  assert.equal(runs[0]?.timeoutMs, 63_000);
});

test('a project without Vue is told to install it', async () => {
  const { deps, opened } = shop();

  assert.deepEqual(await referenceRun(deps, vueRequest(PROJECT)), {
    state: 'not-run',
    why: 'vue is not installed in the project (npm install vue)',
  });
  assert.equal(opened(), 0);
});

test("the sheets the package's own code wrote come back in page order, and an answer without them is refused", async () => {
  const written = [':root{--wd-ink:#102030}', '.wd-swatch{color:var(--wd-ink)}'];
  const wrote = shop({ page: () => ({ state: 'returned', value: { ...answer(), written } }) });

  const run = await referenceRun(wrote.deps, request());

  // Failed while the answer's shape had no such field: the whole answer was refused.
  assert.ok(run.state === 'ran');
  assert.deepEqual(run.written, written);

  const { written: _left, ...without } = answer();
  for (const value of [
    without,
    { ...answer(), written: ':root{}' },
    { ...answer(), written: [1] },
  ]) {
    const { deps } = shop({ page: () => ({ state: 'returned', value }) });
    assert.deepEqual(await referenceRun(deps, request()), NO_ANSWER, JSON.stringify(value));
  }
});
