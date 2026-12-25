// `render`, `look` and `original` keep a few pages open at once (KB-097). Whatever order the pages
// end in, the answer is the one a run of one page at a time gives, never more pages are open than
// the limit, and each finished unit (an example of `render`, a component of the other two) is told.

import assert from 'node:assert/strict';
import { basename, join } from 'node:path';
import { test } from 'node:test';
import { parseExamples } from '../../../src/checks/app/verify/example-parse.ts';
import { lookStep } from '../../../src/checks/app/verify/look.ts';
import { originalStep } from '../../../src/checks/app/verify/original.ts';
import { renderStep } from '../../../src/checks/app/verify/render.ts';
import type {
  Capture,
  CaptureReport,
  InspectReport,
  LayerNode,
  Measure,
  MeasureReport,
  VerifyIssue,
} from '../../../src/checks/index.ts';
import { type FlatToken, type LoadedKit, parseKit } from '../../../src/kit/index.ts';
import { tinyKitJson } from '../../helpers/kit/kits.ts';
import { bar, solid } from '../pixels.ts';
import {
  ACME_CATALOG,
  acmeLoaded,
  buttonNodes,
  catalog,
  codeLoaded,
  fakeBundler,
  fakeInspector,
  fakeStyles,
  frameOf,
  measured,
  memoryFs,
  ORIGINAL_MARKUP,
  REFERENCE,
  writtenLoaded,
} from './support.ts';

/** The turns of the event loop each call waits, by the order it came in: the first ends last. */
const WAITS = [6, 0, 4, 1, 5, 2, 3];

const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

type Seen = { most: number; started: number[]; ended: number[] };

/**
 * `call` held back by the turns of `WAITS`, so the calls end in another order than they began;
 * `seen` counts the calls running at once and keeps the order they began and ended in.
 */
function scrambled<I, O>(call: (input: I) => Promise<O>) {
  const seen: Seen = { most: 0, started: [], ended: [] };
  let running = 0;
  const held = async (input: I): Promise<O> => {
    const order = seen.started.length;
    seen.started.push(order);
    running += 1;
    seen.most = Math.max(seen.most, running);
    try {
      for (let wait = WAITS[order % WAITS.length] ?? 0; wait > 0; wait -= 1) await turn();
      return await call(input);
    } finally {
      running -= 1;
      seen.ended.push(order);
    }
  };
  return { call: held, seen };
}

/** A `progress` that keeps what it was told. */
function listener() {
  const told: [number, number][] = [];
  return { told, progress: (done: number, total: number) => told.push([done, total]) };
}

/** What a step tells when it finishes `total` units: 1 of total, 2 of total, … */
const rising = (total: number): [number, number][] =>
  Array.from({ length: total }, (_, at): [number, number] => [at + 1, total]);

/** Each issue by its key and the example or component it names (else its place). */
const named = (issues: VerifyIssue[]) =>
  issues.map((issue) => [issue.key, issue.params.key ?? issue.params.component ?? issue.path]);

/** A component of the tiny kit's shape; each record of `examples` adds its fields to one example. */
function component(name: string, examples: Record<string, unknown>[], project?: unknown) {
  return {
    name,
    category: 'display',
    description: `Shows a ${name}.`,
    import: { from: '@kit', name },
    props: [],
    examples: examples.map((extra, at) => ({
      title: `${name} ${at + 1}`,
      code: `<${name} />`,
      imports: [name],
      ...extra,
    })),
    ...(project === undefined ? {} : { project }),
  };
}

// render

const FONT: FlatToken = { path: ['font', 'body'], type: 'fontFamily', value: ['Inter', 'serif'] };

/** Something to report on every example, so the order of the answer shows. */
const INSPECTED: Record<string, Partial<InspectReport>> = {
  '?example=Button.1': { errors: ['first error'], fonts: { Inter: false } },
  '?example=Button.2': { example: 'failed', errors: ['second error'] },
  '?example=TextField.1': {
    failed: ['font.woff2 (net::ERR_FILE_NOT_FOUND)'],
    marks: ['TextField.1:TextField'],
    base: { margin: false, font: true },
  },
  '?example=Badge.1': { example: null },
};

async function render(limit: number) {
  const { kit } = acmeLoaded();
  const bundler = fakeBundler();
  const inspector = scrambled(fakeInspector(INSPECTED).inspect);
  const heard = listener();
  const result = await renderStep({
    build: catalog({ shown: ['Button.1', 'Button.2', 'TextField.1', 'Badge.1'] }),
    dir: ACME_CATALOG,
    examples: await parseExamples(bundler, kit),
    reported: new Set(),
    heldWhole: new Set(),
    packageErrors: new Map(),
    inspect: inspector.call,
    bundler,
    forwards: [
      { name: 'Button', path: 'components.0' },
      { name: 'TextField', path: 'components.1' },
    ],
    compiled: false,
    components: [],
    tokens: [FONT],
    limit,
    progress: heard.progress,
  });
  return { result, seen: inspector.seen, told: heard.told };
}

test('render: pages opened four at once give the answer of one at a time, in its order', async () => {
  const one = await render(1);
  const four = await render(4);
  assert.deepEqual(four.result, one.result);
  // Every example has its say, in the catalog's order, so a change of order would show. The fonts
  // are the first example's page's, whichever page ends first.
  assert.deepEqual(named(one.result.issues), [
    ['kitIssue.exampleError', 'Button.1'],
    ['kitIssue.exampleNotShown', 'Button.2'],
    ['kitIssue.exampleError', 'Button.2'],
    ['kitIssue.exampleError', 'TextField.1'],
    ['kitIssue.exampleNotShown', 'Badge.1'],
    ['kitIssue.pageBase', 'runtime.styles'],
    ['kitIssue.fontMissing', 'tokens.font.body'],
    ['kitIssue.restNotForwarded', 'components.0'],
  ]);
  assert.equal(one.seen.most, 1);
  assert.equal(four.seen.most, 4);
  assert.notDeepEqual(four.seen.ended, four.seen.started);
});

test('render: each example done is told, with the count of all', async () => {
  assert.deepEqual((await render(1)).told, rising(4));
  assert.deepEqual((await render(4)).told, rising(4));
});

// look

const SAME = bar(40, 20, 8);
const FAR = solid(40, 20, [50, 50, 200]);

/** The written tiny kit and two more components, Card with two pictured examples and Chip one. */
function writtenMany(): LoadedKit {
  const json = tinyKitJson();
  json.source = { type: 'web', urls: ['https://example.com/'] };
  const [button] = json.components as { examples: { reference?: string }[] }[];
  const example = button?.examples[0];
  if (example) example.reference = REFERENCE;
  const crop = (name: string) => ({ reference: `source/web/1-1280/crops/${name}.png` });
  (json.components as unknown[]).push(
    component('Card', [crop('card-0'), crop('card-1')]),
    component('Chip', [crop('chip-0')]),
  );
  return { ...writtenLoaded(), kit: parseKit(json, 'tiny') };
}

async function look(limit: number) {
  const capture = scrambled(async (input: Capture): Promise<CaptureReport> => {
    if (input.search === '?example=Card.2') throw new Error('the page crashed');
    const rendered: Record<string, CaptureReport['rendered']> = {
      '?example=Card.1': FAR,
      '?example=Chip.1': undefined,
    };
    const shot = input.search in rendered ? rendered[input.search] : SAME;
    return { errors: [], rendered: shot, reference: SAME };
  });
  const loaded = writtenMany();
  const heard = listener();
  const result = await lookStep({
    loaded,
    build: catalog({ shown: ['Button.1', 'Card.1', 'Card.2', 'Chip.1'] }),
    dir: ACME_CATALOG,
    examples: await parseExamples(fakeBundler(), loaded.kit),
    capture: capture.call,
    limit,
    progress: heard.progress,
  });
  return { result, seen: capture.seen, told: heard.told };
}

test('look: components captured side by side give the answer of one at a time', async () => {
  const one = await look(1);
  assert.equal(one.seen.most, 1);
  assert.deepEqual(named(one.result.issues), [
    ['kitIssue.lookNoReference', 'Icon'],
    ['kitIssue.lookFar', 'Card.1'],
    ['kitIssue.lookUnreadable', 'Card.2'],
    ['kitIssue.lookUnreadable', 'Chip.1'],
  ]);
  assert.deepEqual(
    one.result.look.map((entry) => entry.key),
    ['Button.1', 'Card.1'],
  );
  for (const limit of [2, 4]) {
    const many = await look(limit);
    assert.deepEqual(many.result, one.result);
    const { most } = many.seen;
    assert.ok(most > 1 && most <= limit, `${most} pages at once with a limit of ${limit}`);
    assert.notDeepEqual(many.seen.ended, many.seen.started);
  }
});

test('look: each component done is told, with the count of all', async () => {
  assert.deepEqual((await look(1)).told, rising(4));
  assert.deepEqual((await look(4)).told, rising(4));
});

// original

/** The button of `frameOf`, half faded: a value its original does not have. */
function faded(): LayerNode[] {
  const [first, ...rest] = buttonNodes();
  assert.ok(first);
  return [{ ...first, opacity: 0.5 }, ...rest];
}

/** The tiny `code` kit and three more components whose originals each end in their own way. */
function codeMany(): LoadedKit {
  const origin = (name: string) => ({
    files: [`src/${name}.html`],
    styles: [`src/${name}.css`],
  });
  const original = (key: string) => ({ original: `originals/${key}.html` });
  return codeLoaded((json) => {
    (json.components as unknown[]).push(
      component('Card', [original('Card.1'), original('Card.2')], origin('card')),
      component('Chip', [original('Chip.1')], origin('chip')),
      component('Badge', [original('Badge.1')], origin('badge')),
    );
  });
}

/** The example a measured page shows: an original by its file, a copy by its address. */
const keyOf = (input: Measure): string =>
  input.search === '' ? basename(input.page, '.html') : input.search.replace('?example=', '');

async function original(limit: number) {
  const loaded = codeMany();
  const fs = memoryFs();
  fs.writeText(join(loaded.dir, 'originals', 'Button.1.html'), ORIGINAL_MARKUP);
  for (const key of ['Card.1', 'Card.2', 'Chip.1', 'Badge.1']) {
    const name = key.slice(0, key.indexOf('.'));
    const markup = `<div class="x" data-kv-scope="${name}"><span>${key}</span></div>`;
    fs.writeText(join(loaded.dir, 'originals', `${key}.html`), markup);
  }
  // Card.1's copy is faded, Chip's styles do not compile, Badge's page cannot be measured.
  const measure = scrambled(async (input: Measure): Promise<MeasureReport> => {
    const key = keyOf(input);
    if (key === 'Badge.1') throw new Error('the page crashed');
    const copy = input.search !== '';
    return measured(key === 'Card.1' && copy ? { frames: [frameOf('rest', -1, faded())] } : {});
  });
  const detail = 'src/chip.css: no style block';
  const styles = fakeStyles({ 'src/chip.css': { ok: false, reason: 'unsupported', detail } });
  const heard = listener();
  const result = await originalStep({
    loaded,
    build: catalog({ shown: ['Button.1', 'Card.1', 'Card.2', 'Chip.1', 'Badge.1'] }),
    dir: ACME_CATALOG,
    examples: await parseExamples(fakeBundler(), loaded.kit),
    measure: measure.call,
    projectStyles: styles.styles,
    fs,
    limit,
    progress: heard.progress,
  });
  return { result, seen: measure.seen, told: heard.told };
}

test('original: components compared side by side give the answer of one at a time', async () => {
  const one = await original(1);
  assert.equal(one.seen.most, 1);
  assert.equal(one.result.state, 'failed');
  assert.deepEqual(named(one.result.issues), [
    ['kitIssue.originalDiffers', 'Card.1'],
    ['kitIssue.originalNotDrawn', 'Chip'],
    ['kitIssue.originalUnreadable', 'Badge.1'],
  ]);
  assert.deepEqual(
    one.result.originals.map((entry) => entry.key),
    ['Button.1', 'Card.1', 'Card.2'],
  );
  assert.deepEqual(one.result.drawn, [{ component: 'Chip', why: 'notDrawn' }]);
  for (const limit of [2, 4]) {
    const many = await original(limit);
    assert.deepEqual(many.result, one.result);
    const { most } = many.seen;
    assert.ok(most > 1 && most <= limit, `${most} pages at once with a limit of ${limit}`);
    assert.notDeepEqual(many.seen.ended, many.seen.started);
  }
});

test('original: each component done is told, with the count of all', async () => {
  assert.deepEqual((await original(1)).told, rising(5));
  assert.deepEqual((await original(4)).told, rising(5));
});
