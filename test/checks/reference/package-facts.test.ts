// The read of a package's facts with a fake bundler and a fake browser: what it asks of each, what
// it leaves out when a module does not bundle, and what it makes of the page's answer.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { after, test } from 'node:test';
import { packageFacts } from '../../../src/checks/app/reference/package-facts.ts';
import type { PackagePageDeps } from '../../../src/checks/app/reference/package-page.ts';
import type { Browser, BrowserSession, PageRun, PageRunReport } from '../../../src/checks/index.ts';
import type { BundleInput, Bundler } from '../../../src/render/index.ts';
import { KitvasError, referenceDir } from '../../../src/shared/index.ts';

/** A folder with `vue` installed, or without it. */
function project(vue: boolean): string {
  const root = mkdtempSync(join(tmpdir(), 'kitvas-facts-'));
  if (vue) {
    mkdirSync(join(root, 'node_modules', 'vue'), { recursive: true });
    writeFileSync(join(root, 'node_modules', 'vue', 'package.json'), '{"name":"vue"}');
  }
  after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}
const PROJECT = project(true);

const ANSWER = {
  components: [
    {
      name: 'TinyCard',
      from: 'tiny',
      exported: 'default',
      props: [{ name: 'tone', types: ['String'], required: false }],
      inherited: ['tone'],
      defaults: { tone: 'quiet' },
      slots: ['menu'],
      events: ['hide'],
    },
  ],
  plugins: [{ from: 'tiny', exported: 'createTiny', make: true }],
  calls: [{ from: 'tiny', exported: 'useTiny', kind: 'hook' }],
  skipped: [{ name: 'broken', why: 'no options' }],
};

/** The modules an entry imports, in its order. */
const imported = (input: BundleInput): string[] =>
  [...input.entry.source.matchAll(/^import \* as m\d+ from "([^"]+)";$/gm)].map(
    (match) => match[1] ?? '',
  );

type Options = {
  page?: PageRunReport;
  /** The module that throws when it starts, in any page that starts it. */
  throws?: string;
  /** The message a bundle of these modules fails with; undefined when it builds. */
  fails?: (modules: string[]) => string | undefined;
  /** The file that error stands in, from the build's folder. */
  file?: string;
  browser?: 'none' | 'missing';
};

function shop(options: Options = {}) {
  const runs: PageRun[] = [];
  const bundles: BundleInput[] = [];
  let closed = 0;
  const session: BrowserSession = {
    name: 'fake',
    visit: () => Promise.reject(new Error('a read visits no page')),
    async run(input) {
      runs.push(input);
      const { throws } = options;
      if (throws !== undefined && input.script.includes(`"${throws}"`)) {
        return input.script.includes(`import("${throws}")`)
          ? {
              state: 'returned',
              errors: [],
              value: [{ name: throws, why: 'make is not a function' }],
            }
          : { state: 'failed', error: 'make is not a function' };
      }
      return options.page ?? { state: 'returned', errors: [], value: ANSWER };
    },
    async close() {
      closed += 1;
    },
  };
  const browser: Browser = {
    async open() {
      if (options.browser === 'missing') throw new KitvasError('BROWSER_MISSING', { dir: 'x' });
      return session;
    },
  };
  const bundler: Bundler = {
    async transform() {
      return undefined;
    },
    async bundle(input) {
      bundles.push(input);
      const message = options.fails?.(imported(input));
      const errors =
        message === undefined
          ? []
          : [
              {
                source: 'bundle' as const,
                file: options.file ?? '',
                line: 0,
                column: 0,
                message,
              },
            ];
      return { js: errors.length > 0 ? '' : input.entry.source, css: '', errors };
    },
    async draftPart() {
      return { js: '', css: '', errors: [], outside: [], setup: '', read: [] };
    },
    async vendorPart() {
      return { js: '', css: '', errors: [] };
    },
    async exportNames() {
      return { names: [], errors: [] };
    },
    async minify(text) {
      return text;
    },
    async dispose() {},
  };
  const deps: PackagePageDeps = {
    browser: options.browser === 'none' ? undefined : browser,
    bundler,
    starter: (name) => join(PROJECT, `${name}.ts`),
    makeDir() {},
  };
  return { deps, runs, bundles, closed: () => closed };
}

const request = (modules = ['tiny', 'tiny/card'], at = PROJECT) => ({
  project: at,
  package: 'tiny',
  modules,
});

test('every module is bundled with the real vue, last, and read in one page with no walk', async () => {
  const { deps, runs, bundles, closed } = shop();

  assert.deepEqual(await packageFacts(deps, request()), { state: 'read', facts: ANSWER });
  assert.deepEqual(imported(bundles[0] as BundleInput), ['tiny', 'tiny/card', 'vue']);
  assert.equal(bundles[0]?.vue, 'own');
  assert.equal(bundles[0]?.project, PROJECT);
  assert.equal(bundles[0]?.workingDir, referenceDir(PROJECT));
  assert.match(bundles[0]?.entry.source ?? '', /\{ from: "vue", exports: m2 \}\]\)/);
  assert.equal(runs[0]?.walk, undefined);
  assert.deepEqual(runs[0]?.css, []);
  assert.equal(closed(), 1);
});

test('a module the errors name is left out, with its line, and the rest is read', async () => {
  const { deps, bundles } = shop({
    fails: (modules) =>
      modules.includes('tiny/card') ? 'Could not resolve "tiny/card"\nmore' : undefined,
  });

  const answer = await packageFacts(deps, request());

  assert.equal(answer.state, 'read');
  assert.deepEqual(answer.state === 'read' && answer.facts.skipped, [
    { name: 'tiny/card', why: 'Could not resolve "tiny/card"' },
    ...ANSWER.skipped,
  ]);
  assert.equal(bundles.length, 2);
  assert.deepEqual(imported(bundles[1] as BundleInput), ['tiny', 'vue']);
});

test('when the errors name no module, each is tried alone and the failing one left out', async () => {
  const { deps, bundles } = shop({
    fails: (modules) => (modules.includes('tiny/card') ? 'Could not resolve "absent"' : undefined),
  });

  const answer = await packageFacts(deps, request());

  assert.equal(answer.state === 'read' && answer.facts.skipped[0]?.name, 'tiny/card');
  assert.deepEqual(imported(bundles.at(-1) as BundleInput), ['tiny', 'vue']);
});

test('a file an error stands in is left out by that error alone, and names reach the reader', async () => {
  const at = PROJECT.replaceAll('\\', '/');
  const [good, bad] = [`${at}/src/Good.vue`, `${at}/src/Bad.vue`];
  const { deps, bundles } = shop({
    fails: (modules) => (modules.includes(bad) ? 'Unexpected token' : undefined),
    file: relative(referenceDir(PROJECT), bad).replaceAll('\\', '/'),
  });

  const names = { [good]: 'Good', [bad]: 'Bad' };
  const answer = await packageFacts(deps, { ...request([good, bad]), names });

  assert.deepEqual(answer.state === 'read' && answer.facts.skipped[0], {
    name: bad,
    why: 'Unexpected token',
  });
  assert.equal(bundles.length, 2);
  assert.ok(bundles[1]?.entry.source.includes(`], ${JSON.stringify(names)});`));
});

test('one failing module of many is found by halves, not by a bundle each', async () => {
  const many = Array.from({ length: 64 }, (_, at) => `tiny/${at}`);
  const { deps, bundles } = shop({
    fails: (modules) => (modules.includes('tiny/41') ? 'Could not resolve "absent"' : undefined),
  });

  const answer = await packageFacts(deps, request(many));

  assert.equal(answer.state === 'read' && answer.facts.skipped[0]?.name, 'tiny/41');
  // The whole, two for each of the six halvings, and the rest.
  assert.equal(bundles.length, 14);
});

test('a module that throws when it starts is left out, with why, and the rest is read', async () => {
  const { deps, runs } = shop({ throws: 'tiny/tool' });

  const answer = await packageFacts(deps, request(['tiny', 'tiny/tool']));

  assert.deepEqual(answer.state === 'read' && answer.facts.skipped[0], {
    name: 'tiny/tool',
    why: 'make is not a function',
  });
  assert.equal(runs.length, 3);
  const alone = shop({ throws: 'tiny' });
  assert.deepEqual(await packageFacts(alone.deps, request(['tiny'])), {
    state: 'not-read',
    why: 'the package did not start: make is not a function',
  });
});

test('a package of which no module bundles is not read', async () => {
  const { deps, runs } = shop({ fails: () => 'Could not resolve "absent"' });

  assert.deepEqual(await packageFacts(deps, request()), {
    state: 'not-read',
    why: 'the package did not bundle: Could not resolve "absent"',
  });
  assert.equal(runs.length, 0);
});

test('a project with no vue is told to install it', async () => {
  const { deps, bundles } = shop();

  assert.deepEqual(await packageFacts(deps, request(['tiny'], project(false))), {
    state: 'not-read',
    why: 'vue is not installed in the project (npm install vue)',
  });
  assert.equal(bundles.length, 0);
});

test('a page that fails, is late or answers something else is the reason, never an error', async () => {
  const cases: [PageRunReport, string][] = [
    [{ state: 'late' }, 'the package did not settle in 60 s'],
    [{ state: 'failed', error: 'no document\n  at x' }, 'the package did not start: no document'],
    [
      { state: 'returned', errors: [], value: { components: 1 } },
      'the page gave no answer kitvas can read',
    ],
  ];
  for (const [page, why] of cases) {
    const { deps, runs, closed } = shop({ page });
    assert.deepEqual(await packageFacts(deps, request()), { state: 'not-read', why });
    assert.equal(closed(), runs.length);
  }
});

test('with no browser, or one that cannot start, nothing is read: no browser', async () => {
  for (const browser of ['none', 'missing'] as const) {
    const { deps } = shop({ browser });
    assert.deepEqual(await packageFacts(deps, request()), {
      state: 'not-read',
      why: 'no browser',
    });
  }
});
