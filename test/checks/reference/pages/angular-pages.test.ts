// The reference run of an Angular package of more examples than one page draws, with a fake browser:
// how the examples are split over pages, and how the pages' answers are joined.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { referenceRun } from '../../../../src/checks/app/reference-run.ts';
import type { PageRun } from '../../../../src/checks/index.ts';
import { type AngularRequest, RUN_LINE } from '../../../../src/kit/index.ts';
import { askedKeys, drewAll, shop } from '../helpers/run-shop.ts';
import { namedProject, removeProject, TINY, TINY_ENTRIES } from '../helpers/tiny-package.ts';

/** A project that names every package a starter loads; the fakes read nothing else of it. */
const PROJECT = namedProject();
after(() => removeProject(PROJECT));

/** 50 examples, `Tiny.1` and on: two whole pages and a page of two. */
const REQUEST: AngularRequest = {
  project: PROJECT,
  package: TINY,
  technology: 'angular',
  entries: TINY_ENTRIES,
  styles: [],
  providers: [],
  examples: Array.from({ length: 50 }, (_, at) => ({
    key: `Tiny.${at + 1}`,
    markup: '<wd-tiny data-kv-scope="Tiny"></wd-tiny>',
    imports: [{ name: 'Tiny', from: `${TINY}/tiny` }],
    reads: [],
  })),
};

/** The number of the page `input` asks, from 0. */
const pageOf = (input: PageRun): number =>
  ['Tiny.1', 'Tiny.25', 'Tiny.49'].indexOf(askedKeys(input)[0] ?? '');

test("the examples are drawn 24 a page, a few pages at once, and come back in the kit's order whichever page ends first", async () => {
  let open = 0;
  let most = 0;
  const { deps, runs, bundles, opened, closed } = shop({
    async page(input) {
      open += 1;
      most = Math.max(most, open);
      // The first page is the last to answer.
      await new Promise((resolve) => setTimeout(resolve, pageOf(input) === 0 ? 40 : 1));
      open -= 1;
      return drewAll(input);
    },
  });
  const keys = REQUEST.examples.map(({ key }) => key);

  const run = await referenceRun(deps, REQUEST);

  // Failed while one page drew the whole kit: each step of its walk waited on every example.
  assert.deepEqual(runs.map(askedKeys), [keys.slice(0, 24), keys.slice(24, 48), keys.slice(48)]);
  assert.equal(most, deps.pages);
  assert.ok(run.state === 'ran');
  assert.deepEqual(
    run.examples.map(({ key }) => key),
    keys,
  );
  // One bundle and one browser for them all.
  assert.deepEqual([bundles.length, opened(), closed()], [1, 1, 1]);
  // Each page has its own examples' time to walk them.
  assert.deepEqual(
    runs.map(({ walk }) => walk?.ms),
    [240_000, 240_000, 20_000],
  );
});

test("the pages' sheets stand once each in the order they first came, and an example names none of them", async () => {
  const added = [['.a{}', '.b{}'], ['.b{}', '.c{}'], ['.a{}']];
  const written = [['.one{}'], ['.two{}', '.one{}'], []];
  for (const css of ['', '.imported{}\n']) {
    const { deps } = shop({
      css,
      page: (input) => drewAll(input, written[pageOf(input)], added[pageOf(input)]),
    });

    const run = await referenceRun(deps, REQUEST);

    assert.ok(run.state === 'ran');
    // Failed while a page's sheets came back as one text: a sheet two pages had would stand twice.
    const put = '.a{}\n.b{}\n.one{}\n.c{}\n.two{}';
    assert.equal(run.css, css === '' ? put : `${css}${RUN_LINE}\n${put}`);
    assert.deepEqual(run.written, ['.one{}', '.two{}']);
    // One that names no sheets wears the whole text, as its copy does.
    assert.ok(run.examples.every((one) => !('sheets' in one)));
  }
});

test('a page that is late costs its own examples only, and a run no page of which answered did not happen', async () => {
  const why = 'the package did not settle in 60 s';
  const { deps } = shop({
    page: (input) => (pageOf(input) === 1 ? { state: 'late' } : drewAll(input)),
  });

  const run = await referenceRun(deps, REQUEST);

  // Failed while one page drew the whole kit: a late one left no original of the package.
  assert.ok(run.state === 'ran');
  assert.equal(run.examples.length, 50);
  assert.deepEqual(
    run.examples.filter(({ state }) => state === 'refused'),
    Array.from({ length: 24 }, (_, at) => ({ key: `Tiny.${at + 25}`, state: 'refused', why })),
  );

  const none = shop({
    page: (input) =>
      pageOf(input) === 0 ? { state: 'late' } : { state: 'failed', error: 'E100: no compiler.' },
  });
  assert.deepEqual(await referenceRun(none.deps, REQUEST), { state: 'not-run', why });
});
