import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { parseExamples } from '../../../src/checks/app/verify/example-parse.ts';
import { originalStep } from '../../../src/checks/app/verify/original.ts';
import type { Measure, MeasuredFrame, PlacedRead } from '../../../src/checks/index.ts';
import { RUN_LINE } from '../../../src/kit/index.ts';
import {
  ACME_CATALOG,
  catalog,
  codeLoaded,
  type FakeMeasure,
  fakeBundler,
  fakeMeasure,
  fakeStyles,
  frameOf,
  measured,
  memoryFs,
  ORIGINAL_MARKUP,
} from './support.ts';

const KIT_SHEET = 'src/app.css';
const COMPONENT_SHEET = 'src/button.css';
const PAGE = join(ACME_CATALOG, 'originals', 'Button.1.html');

/** The record of a package's render, as a run of `kit compile` leaves it beside `origins.json`. */
const record = (by: 'package' | 'compiler', sheets?: number[]) =>
  JSON.stringify({
    source: { package: '@tiny/widgets', version: '1.0.0' },
    examples: {
      'Button.1':
        by === 'package'
          ? { by, markup: ORIGINAL_MARKUP, values: {}, sheets }
          : { by, why: 'the example did not settle' },
    },
  });

type States = NonNullable<Measure['states']>;

/**
 * The step over one example whose original `by` drew; `states` is what the run's walk kept of it
 * (none when the run did not walk it), `measure` what the pages answer, `sheets` the numbers of its
 * page's own sheets in the package's `css`.
 */
async function run(
  by: 'package' | 'compiler',
  {
    states,
    measure = fakeMeasure(),
    css = '.marker-package { color: blue; }',
    sheets,
  }: { states?: States; measure?: FakeMeasure; css?: string; sheets?: number[] } = {},
) {
  const loaded = codeLoaded();
  const fs = memoryFs();
  fs.writeText(join(loaded.dir, 'originals', 'Button.1.html'), ORIGINAL_MARKUP);
  fs.writeText(join(loaded.dir, 'originals', 'package.css'), css);
  fs.writeText(join(loaded.dir, 'reference.json'), record(by, sheets));
  if (states !== undefined) {
    fs.writeText(join(loaded.dir, 'originals', 'Button.1.states.json'), JSON.stringify(states));
  }
  const examples = await parseExamples(fakeBundler(), loaded.kit);
  const styles = fakeStyles({
    [KIT_SHEET]: { ok: true, css: '.marker-kit { color: red; }' },
    [COMPONENT_SHEET]: { ok: true, css: '.marker-component { color: green; }' },
  });
  const result = await originalStep({
    loaded,
    build: catalog({ shown: ['Button.1'] }),
    dir: ACME_CATALOG,
    examples,
    measure: measure.measure,
    projectStyles: styles.styles,
    fs,
    limit: 1,
  });
  return { result, styles, measure, page: fs.files.get(PAGE) };
}

test("an original the package drew is styled by the kit's sheets and the package's sheet, and by no compiled sheet", async () => {
  const { result, styles, page } = await run('package');
  assert.equal(result.state, 'passed');
  assert.deepEqual(
    styles.asked.map((input) => input.file),
    [KIT_SHEET],
  );
  assert.ok(page !== undefined);
  const kit = page.indexOf('.marker-kit');
  const pack = page.indexOf('.marker-package');
  assert.ok(kit >= 0, 'the kit sheet is in the page');
  assert.ok(pack > kit, "the package's sheet follows the kit's");
  assert.equal(page.includes('.marker-component'), false);
});

test("an original wears the css the package's modules import and its own page's sheets, in that page's order", async () => {
  const put = ['one', 'other', 'three'].map((name) => `${RUN_LINE}\n.put-${name} { top: 0; }\n`);
  const css = `.marker-package { color: blue; }\n${put.join('')}`;
  const worn = async (sheets?: number[]): Promise<string[]> => {
    const { page = '' } = await run('package', sheets ? { css, sheets } : { css });
    return page.match(/\.marker-package|\.put-\w+/g) ?? [];
  };
  // Failed while each wore the whole text: also what a component of another example had written.
  assert.deepEqual(await worn([2, 0]), ['.marker-package', '.put-three', '.put-one']);
  assert.deepEqual(await worn([]), ['.marker-package']);
  // A record that names none is of a page that drew every example.
  const all = ['.marker-package', '.put-one', '.put-other', '.put-three'];
  assert.deepEqual(await worn(), all);
});

test('an original the compiler drew is styled as today', async () => {
  const { styles, page } = await run('compiler');
  assert.deepEqual(
    styles.asked.map((input) => input.file),
    [KIT_SHEET, COMPONENT_SHEET],
  );
  assert.ok(page !== undefined);
  assert.ok(page.includes('.marker-component'));
  assert.equal(page.includes('.marker-package'), false);
});

/** The button with focus as the package's own code leaves it: a class, and focus on its label. */
const KEPT: States = [
  {
    state: 'focus',
    control: 0,
    html: '<button type="button" class="btn btn-lit" data-kv-scope="Button"><span data-kv-focus="">Save</span></button>',
    width: 1280,
  },
];
const RING: PlacedRead = {
  place: '/0',
  element: 'button',
  value: '2px solid rgb(176, 48, 48), offset 0px',
};
const AT_BUTTON = { place: '/0', element: 'button' };
const AT_LABEL = { place: '/0/0', element: 'button > span' };

/** The focus frame of the first control as a page whose script set it is read: ringed, focus at `focus`. */
const lit = (focus: MeasuredFrame['focus']): MeasuredFrame => ({
  ...frameOf('focus', 0, undefined, [RING]),
  focus,
  scripted: true,
});
/** The same frame on a page no script touches: no ring, focus on the control. */
const plain = (): MeasuredFrame => ({ ...frameOf('focus', 0), focus: AT_BUTTON });

/** Answers the original's page (no search) with `original` after rest, the copy's with `copy`. */
const pages = (original: MeasuredFrame, copy: MeasuredFrame): FakeMeasure =>
  fakeMeasure((input: Measure) =>
    measured({ frames: [frameOf('rest', -1), input.search === '' ? original : copy] }),
  );

const SCRIPTED = {
  step: 'original',
  path: 'components.0.examples.0',
  key: 'kitIssue.originalScripted',
  params: { key: 'Button.1', count: 1, states: 'focus 1' },
};

test("the states the run kept reach the original's measure alone, and a copy that does what the package does passes", async () => {
  const { result, measure } = await run('package', {
    states: KEPT,
    measure: pages(lit(AT_LABEL), lit(AT_LABEL)),
  });
  assert.deepEqual(result.issues, []);
  assert.equal(result.state, 'passed');
  const [theirs, mine] = measure.asked;
  assert.deepEqual(theirs?.states, KEPT);
  assert.equal(mine?.states, undefined);
});

test("a state that draws nothing reaches the original's measure with the others", async () => {
  const closed = KEPT.map((one) => ({ ...one, html: '' }));
  const { measure } = await run('package', { states: closed });
  assert.deepEqual(measure.asked[0]?.states, closed);
});

test('a copy that does less than the package fails: the state is compared, and where focus is with it', async () => {
  // The copy sets no class and keeps focus on the button.
  const { result } = await run('package', { states: KEPT, measure: pages(lit(AT_LABEL), plain()) });
  assert.equal(result.state, 'failed');
  assert.deepEqual(
    result.issues.map((issue) => [issue.key, issue.params.property, issue.params.copy]),
    [
      ['kitIssue.originalDiffers', 'outline', 'none'],
      ['kitIssue.originalDiffers', 'focus', 'button'],
    ],
  );
  assert.equal(result.issues[1]?.params.original, 'button > span');
  assert.equal(result.issues[1]?.params.where, '1280 px: focus 1');
});

test('a copy whose script sets a state the walked package leaves alone is compared, not advised', async () => {
  // The run walked the example and kept nothing: the package's code does nothing on focus.
  const { result } = await run('package', { states: [], measure: pages(plain(), lit(AT_LABEL)) });
  assert.equal(result.state, 'failed');
  assert.deepEqual(
    result.issues.map((issue) => [issue.key, issue.params.property]),
    [
      ['kitIssue.originalDiffers', 'outline'],
      ['kitIssue.originalDiffers', 'focus'],
    ],
  );
});

test('an original the run did not walk keeps the advice: a static page cannot say what its script does', async () => {
  const unwalked = await run('package', { measure: pages(plain(), lit(AT_LABEL)) });
  assert.deepEqual(unwalked.result.issues, [SCRIPTED]);
  assert.equal(unwalked.result.state, 'passed');
  // States left beside an original the compiler drew are no record of it.
  const drawn = await run('compiler', { states: KEPT, measure: pages(plain(), lit(AT_LABEL)) });
  assert.deepEqual(drawn.result.issues, [SCRIPTED]);
  assert.equal(drawn.measure.asked[0]?.states, undefined);
});

test('where no script set the state on either page, the place of focus is the structure and is not held again', async () => {
  const other = { ...plain(), focus: AT_LABEL };
  const { result } = await run('package', { states: [], measure: pages(plain(), other) });
  assert.deepEqual(result.issues, []);
});
