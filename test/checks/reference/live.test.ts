// The reference run with the real bundler, the real style compiler and a real browser, over an
// invented published package: the starter starts the framework in one offline page and hands back
// what the package itself drew. Needs Chrome, Edge or Chromium; the tests skip when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { type ReferenceRunDeps, referenceRun } from '../../../src/checks/app/reference-run.ts';
import { SCOPE_MARK } from '../../../src/checks/domain/kit/original-page.ts';
import type {
  ReferenceDrawn,
  ReferenceExample,
  ReferenceRequest,
  ReferenceRun,
} from '../../../src/kit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { NO_BROWSER, serveSite } from '../adapters/site.ts';
import {
  CRUMB_WORDS,
  removeProject,
  TINY,
  TINY_ENTRIES,
  TINY_GAP,
  TINY_SHEET,
  tinyProject,
} from './helpers/tiny-package.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

type Read = ReferenceExample['reads'][number];
const read = (
  member: string,
  fields: string[][] = [],
  args: Read['args'] = null,
  as = member,
): Read => ({ member, fields, args, as });

/** Where the answer of each of `floats`'s two calls stands. */
const FLOATS_LABEL = 'floats("label")';
const FLOATS_HINT = 'floats("hint")';

/** One example of `name`, the first class of `names`, each from the entry point `entry`. */
function example(
  key: string,
  entry: string,
  names: string[],
  markup: (mark: string) => string,
  reads: Read[] = [],
): ReferenceExample {
  return {
    key,
    markup: markup(`${SCOPE_MARK}="${names[0] ?? ''}"`),
    imports: names.map((name) => ({ name, from: `${TINY}/${entry}` })),
    reads,
  };
}

/** Every example of the invented kit, in the kit's order; `address` is what `TinyPing` asks. */
const examplesOf = (address: string): ReferenceExample[] => [
  example(
    'TinyButton.1',
    'button',
    ['TinyButton'],
    (mark) => `<button wd-button ${mark}>Save</button>`,
  ),
  example(
    'TinyButton.2',
    'button',
    ['TinyButton'],
    (mark) => `<button wd-button ${mark} [tone]="'quiet'">Save</button>`,
  ),
  example('TinyBadge.1', 'button', ['TinyBadge'], (mark) => `<wd-badge ${mark}>New</wd-badge>`),
  example('TinyChoice.1', 'button', ['TinyChoice'], (mark) => `<wd-choice ${mark}></wd-choice>`),
  // A part stands in its parent; the mark is on the part.
  example(
    'TinyListItem.1',
    'list',
    ['TinyListItem', 'TinyList'],
    (mark) => `<wd-list><wd-list-item ${mark}>One</wd-list-item></wd-list>`,
  ),
  example('TinyCrumb.1', 'list', ['TinyCrumb'], (mark) => `<wd-crumb ${mark}>Home</wd-crumb>`),
  // A directive a view writes on a template may be held in that view.
  {
    ...example(
      'TinyPeg.1',
      'list',
      ['TinyPeg'],
      (mark) => `<div [wdPeg]="undefined" ${mark}>Peg</div>`,
    ),
    held: {
      markup: '<wd-rail></wd-rail>',
      imports: ['TinyPeg', 'TinyRail'].map((name) => ({ name, from: `${TINY}/list` })),
    },
  },
  // The prop it leaves is read as an open member is.
  example('TinyHint.1', 'hint', ['TinyHint'], (mark) => `<wd-hint ${mark}>Hint</wd-hint>`, [
    read('size'),
  ]),
  example('TinyGauge.1', 'gauge', ['TinyGauge'], (mark) => `<wd-gauge ${mark}></wd-gauge>`, [
    read('label'),
    read('level'),
    read('marks'),
    read('state', [['open'], ['size', 'width'], ['note']]),
    read('gap'),
    read('pending'),
    read('range'),
    read('format'),
    read('scale'),
    read('loop'),
    read('ratio'),
    read('floats', [], ['label'], FLOATS_LABEL),
    read('floats', [], ['hint'], FLOATS_HINT),
  ]),
  example(
    'TinyPing.1',
    'gauge',
    ['TinyPing'],
    (mark) => `<wd-ping ${mark} [address]="'${address}'"></wd-ping>`,
    [read('answer')],
  ),
];

type Live = {
  asked: ReferenceRequest;
  first: ReferenceRun;
  second: ReferenceRun;
  /** How many times the page reached the site `TinyPing` asks. */
  pings: number;
};

let shared: Promise<Live> | undefined;

/** The same request run twice in one project, once for every test of this file. */
function runTwice(): Promise<Live> {
  shared ??= (async () => {
    const site = await serveSite();
    const project = tinyProject();
    const tools = renderTools();
    try {
      const deps: ReferenceRunDeps = {
        browser,
        bundler: tools.bundler,
        projectStyles: projectStylesOf(tools),
        pages: 1,
        starter: () => STARTER,
        // The project starts with no folder of kitvas: the run asks for the one it bundles in.
        makeDir: (path) => {
          mkdirSync(path, { recursive: true });
        },
      };
      const asked: ReferenceRequest = {
        project,
        package: TINY,
        technology: 'angular',
        entries: TINY_ENTRIES,
        styles: [TINY_SHEET],
        providers: [],
        examples: examplesOf(`${site.origin}/ping`),
      };
      const first = await referenceRun(deps, asked);
      const second = await referenceRun(deps, asked);
      return { asked, first, second, pings: site.hits('/ping') };
    } finally {
      // The site and the project first: a tool that fails to close must not keep them.
      await site.close();
      removeProject(project);
      await closeRenderTools(tools);
    }
  })();
  return shared;
}

type Ran = Extract<ReferenceRun, { state: 'ran' }>;

/** The first run's answer; skips the test on a machine with no browser. */
async function live(t: TestContext): Promise<{ ran: Ran; all: Live } | undefined> {
  const all = await runTwice();
  if (all.first.state === 'ran') return { ran: all.first, all };
  if (all.first.why === 'no browser') {
    t.skip(NO_BROWSER);
    return undefined;
  }
  assert.fail(`the run did not happen: ${all.first.why}`);
}

function drawn(ran: Ran, key: string): Extract<ReferenceDrawn, { state: 'drawn' }> {
  const found = ran.examples.find((each) => each.key === key);
  assert.ok(found, `${key} came back`);
  if (found.state !== 'drawn') assert.fail(`${key} was refused: ${found.why}`);
  return found;
}

/** The opening tag of an element's markup. */
const rootTag = (html: string): string => html.slice(0, html.indexOf('>') + 1);

/** The attributes of an opening tag by name, as a page writes them out. */
const attributesOf = (tag: string): Map<string, string> =>
  new Map(
    Array.from(tag.matchAll(/\s([^\s=>"]+)="([^"]*)"/g), (match): [string, string] => [
      match[1] ?? '',
      match[2] ?? '',
    ]),
  );

const namesOf = (tag: string): string[] => [...attributesOf(tag).keys()].sort();

const classesOf = (tag: string): string[] =>
  (attributesOf(tag).get('class') ?? '').split(/\s+/).filter(Boolean).sort();

test("the package's own render of a button is its root with the classes its code sets", async (t) => {
  const got = await live(t);
  if (!got) return;

  const quiet = drawn(got.ran, 'TinyButton.2').html;
  assert.match(quiet, /^<button\b/);
  assert.equal(attributesOf(rootTag(quiet)).get(SCOPE_MARK), 'TinyButton');
  // Its host's class, the class its input gives, and the class only its running code sets.
  assert.deepEqual(classesOf(rootTag(quiet)), [
    'wd-button',
    'wd-button--quiet',
    'wd-button--ready',
  ]);
  assert.ok(quiet.endsWith('<span class="wd-button__label">Save</span></button>'), quiet);

  const rest = drawn(got.ran, 'TinyButton.1').html;
  assert.deepEqual(classesOf(rootTag(rest)), ['wd-button', 'wd-button--ready']);
});

test('a part mounted in its parent is held whole: its original is the parent with it', async (t) => {
  const got = await live(t);
  if (!got) return;

  const { html, whole } = drawn(got.ran, 'TinyListItem.1');
  assert.equal(whole, true);
  assert.match(html, /^<wd-list\b[\s\S]*<\/wd-list>$/);
  const item = /<wd-list-item\b[^>]*>/.exec(html)?.[0] ?? '';
  assert.equal(attributesOf(item).get(SCOPE_MARK), 'TinyListItem', html);
  assert.match(html, /<span class="wd-list-item__text">One<\/span><\/wd-list-item>/);
  // What it read on the parent it stood in is in its own markup.
  assert.equal(attributesOf(item).get('data-tone'), 'calm');
});

test('a directive that throws alone is held whole in the view that writes it on a template', async (t) => {
  const got = await live(t);
  if (!got) return;

  // Failed while only the elements of that view were asked for the directive: it stands on the
  // comment the framework leaves for the template, and the run kept the words it threw alone.
  const { html, whole, held } = drawn(got.ran, 'TinyPeg.1');
  assert.equal(whole, true);
  assert.equal(held, true);
  assert.match(html, /^<wd-rail\b[^>]*><b>Rail<\/b>/);
});

test("a component that throws alone is refused with the package's own words", async (t) => {
  const got = await live(t);
  if (!got) return;

  // The first line of what the package threw, cut at 200 characters.
  const words = (CRUMB_WORDS.split('\n')[0] ?? '').slice(0, 200);
  assert.equal(words.length, 200);
  assert.deepEqual(
    got.ran.examples.find((each) => each.key === 'TinyCrumb.1'),
    { key: 'TinyCrumb.1', state: 'refused', why: words },
  );
});

test('the others are drawn after one is refused', async (t) => {
  const got = await live(t);
  if (!got) return;

  const keys = got.all.asked.examples.map((each) => each.key);
  assert.deepEqual(
    got.ran.examples.map((each) => each.key),
    keys,
  );
  const after = got.ran.examples.slice(keys.indexOf('TinyCrumb.1') + 1);
  assert.ok(after.length > 0);
  assert.deepEqual(
    got.ran.examples.filter((each) => each.state !== 'drawn').map((each) => each.key),
    ['TinyCrumb.1'],
  );
  for (const each of after) assert.match(drawn(got.ran, each.key).html, /^<wd-/);
});

test('a provider function with no argument is given at the start', async (t) => {
  const got = await live(t);
  if (!got) return;

  // `wd-hint--small` comes from what `provideTinyWidgets()` gives. `wd-hint--toned` would come
  // from `provideTinyTone(tone)`, which takes an argument and so is not called.
  const { html } = drawn(got.ran, 'TinyHint.1');
  assert.deepEqual(classesOf(rootTag(html)), ['wd-hint', 'wd-hint--small']);
});

test('a radio and an option a property binding checks and selects hold it in their markup', async (t) => {
  const got = await live(t);
  if (!got) return;

  // `[checked]` and `[selected]` set the element's property, never its attribute: the markup holds
  // the state the page shows, as a sheet's `:checked` reads it.
  const { html } = drawn(got.ran, 'TinyChoice.1');
  const radio = /<input\b[^>]*>/.exec(html)?.[0] ?? '';
  assert.equal(attributesOf(radio).has('checked'), true, html);
  const options = Array.from(html.matchAll(/<option\b[^>]*>/g), ([tag]) =>
    attributesOf(tag).has('selected'),
  );
  assert.deepEqual(options, [false, true], html);
});

test('a field and a text area hold in their markup the value a property binding gives them', async (t) => {
  const got = await live(t);
  if (!got) return;

  // Both failed while the markup held them empty, as `[value]` sets no attribute and no text.
  const { html } = drawn(got.ran, 'TinyChoice.1');
  const field = /<input class="wd-choice__name"[^>]*>/.exec(html)?.[0] ?? '';
  assert.equal(attributesOf(field).get('value'), 'Ada', html);
  assert.match(html, /<textarea[^>]*>Ada<\/textarea>/);
});

test('the style text of a scoped sheet comes back with the attribute the markup carries', async (t) => {
  const got = await live(t);
  if (!got) return;
  const { css } = got.ran;

  const { html } = drawn(got.ran, 'TinyBadge.1');
  const dot = /<span\b[^>]*>/.exec(html)?.[0] ?? '';
  assert.deepEqual(classesOf(dot), ['wd-badge__dot']);
  // Beside its class the part's element has one attribute: the one its sheet is scoped with.
  const inner = namesOf(dot).filter((name) => name !== 'class');
  assert.equal(inner.length, 1, dot);
  assert.ok(css.includes(`.wd-badge__dot[${inner[0]}]`), css);
  // The root carries the attribute the sheet's rule for the component itself is scoped with.
  const host = namesOf(rootTag(html)).filter((name) => name !== 'class' && name !== SCOPE_MARK);
  assert.equal(host.length, 1, html);
  assert.ok(css.includes(`[${host[0]}]`), css);
  assert.match(css, /inline-flex/);
  // Only what the framework put in the page: the kit's own sheet is no part of it.
  assert.ok(!css.includes('--wd-gap'), css);
});

test('no attribute written only for debugging is in the markup', async (t) => {
  const got = await live(t);
  if (!got) return;

  // The package's `provideTinyDebug()` makes the framework write each bound value as an attribute
  // of the element it is bound on: both roots below have a bound input.
  const button = rootTag(drawn(got.ran, 'TinyButton.2').html);
  assert.deepEqual(namesOf(button), ['class', SCOPE_MARK, 'wd-button']);
  const ping = rootTag(drawn(got.ran, 'TinyPing.1').html);
  assert.deepEqual(namesOf(ping), [SCOPE_MARK]);
});

test('a text, a number, a list and an asked field are read as data; a function, an object of a class, a cycle and a number JSON lacks are left out, as is an undefined field; an undefined member is null', async (t) => {
  const got = await live(t);
  if (!got) return;

  const {
    [FLOATS_LABEL]: _label,
    [FLOATS_HINT]: _hint,
    ...values
  } = drawn(got.ran, 'TinyGauge.1').values;
  assert.deepEqual(values, {
    // A text held in a signal, a number and a list.
    label: 'Speed',
    level: 3,
    marks: [0, 50, 100],
    // An object of a class, of which three fields were asked: only they come back, and the one that
    // is undefined does not. Failed while it came back as null, which a view may tell apart.
    state: { open: false, size: { width: 4 } },
    range: { low: 1, step: null },
    // A text the component measured in the page, which the kit's own sheet gives.
    gap: TINY_GAP,
    pending: null,
    // `format`, `scale`, `loop` and `ratio` are no data: they have no entry.
  });
});

test('a method the view calls with two sets of arguments answers each set under its call', async (t) => {
  const got = await live(t);
  if (!got) return;

  // `floats('label')` is true and `floats('hint')` false: each answer stands under its own call.
  const { values } = drawn(got.ran, 'TinyGauge.1');
  assert.equal(values[FLOATS_LABEL], true);
  assert.equal(values[FLOATS_HINT], false);
  assert.equal(Object.hasOwn(values, 'floats'), false, 'no answer under the bare name');
});

test('an input its constructor sets from the options the package provides is read at rest', async (t) => {
  const got = await live(t);
  if (!got) return;

  // No example sets `size`: its value is what the running code gave it.
  assert.deepEqual(drawn(got.ran, 'TinyHint.1').values, { size: 'small' });
});

test('two runs of the same request give the same bytes', async (t) => {
  const got = await live(t);
  if (!got) return;

  assert.equal(got.all.second.state, 'ran');
  assert.equal(JSON.stringify(got.all.second), JSON.stringify(got.all.first));
});

test('the page cannot reach the network', async (t) => {
  const got = await live(t);
  if (!got) return;

  // `TinyPing` asks a site that answers on this machine, and the framework waits for the answer.
  assert.deepEqual(drawn(got.ran, 'TinyPing.1').values, { answer: 'refused' });
  assert.equal(got.all.pings, 0);
});
