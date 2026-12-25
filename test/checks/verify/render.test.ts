// The step `render` and the kit's fonts: the first family of each font token that no operating
// system ships is asked on the page of the first example (`Inspect.fonts`), and a family the page cannot draw is an issue of the
// token that names it. And the class each component takes (`Inspect.classes`).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseExamples } from '../../../src/checks/app/verify/example-parse.ts';
import { renderStep } from '../../../src/checks/app/verify/render.ts';
import type { InspectReport } from '../../../src/checks/index.ts';
import type { FlatToken } from '../../../src/kit/index.ts';
import { ACME_CATALOG, acmeLoaded, catalog, fakeBundler, fakeInspector } from './support.ts';

const PAGE = catalog().path;

const family = (name: string, value: string | string[]): FlatToken => ({
  path: ['font', name],
  type: 'fontFamily',
  value,
});

/** `render` over two shown examples with these tokens; the first page answers `fonts`. */
async function render(tokens: FlatToken[], fonts: InspectReport['fonts']) {
  const { kit } = acmeLoaded();
  const bundler = fakeBundler();
  const inspector = fakeInspector({ '?example=Button.1': { fonts } });
  const result = await renderStep({
    build: catalog({ shown: ['Button.1', 'Button.2'] }),
    dir: ACME_CATALOG,
    examples: await parseExamples(bundler, kit),
    reported: new Set(),
    heldWhole: new Set(),
    packageErrors: new Map(),
    inspect: inspector.inspect,
    bundler,
    forwards: [],
    compiled: false,
    components: [],
    tokens,
    limit: 1,
  });
  return { result, asked: inspector.asked };
}

// Failed the kit before: no agent may copy a font, and the package's own page draws without it too.
test('a font family the page cannot draw is told, and fails nothing', async () => {
  const { result, asked } = await render(
    [
      family('plain', ['Invented Sans']),
      family('brand', ['Invented Sans', 'serif']),
      family('body', ['Inter', 'sans-serif']),
      { path: ['font', 'weightBold'], type: 'fontWeight', value: 700 },
    ],
    { 'Invented Sans': false, Inter: true },
  );
  // Each family is asked once, on the first page only: the fonts are the page's, not an example's.
  assert.deepEqual(asked, [
    {
      page: PAGE,
      search: '?example=Button.1',
      width: 1280,
      height: 800,
      vars: [],
      fonts: ['Invented Sans', 'Inter'],
      classes: [],
    },
    {
      page: PAGE,
      search: '?example=Button.2',
      width: 1280,
      height: 800,
      vars: [],
      fonts: [],
      classes: [],
    },
  ]);
  // One issue for each token whose family does not draw.
  assert.deepEqual(result, {
    state: 'passed',
    issues: [
      {
        step: 'render',
        path: 'tokens.font.plain',
        key: 'kitIssue.fontMissing',
        params: { family: 'Invented Sans', token: 'font.plain' },
      },
      {
        step: 'render',
        path: 'tokens.font.brand',
        key: 'kitIssue.fontMissing',
        params: { family: 'Invented Sans', token: 'font.brand' },
      },
    ],
  });
});

// Failed while every first family was asked for: a stack that opens with a font of another system
// failed the kit on this one.
test('a font stack that opens with a system’s font is not judged', async () => {
  const stacks = [
    family('body', ['Invented Sans', 'Helvetica Neue', 'sans-serif']),
    family('code', ['SFMono-Regular', 'Menlo', 'monospace']),
    family('ui', 'system-ui'),
    family('brand', ['-apple-system', 'BlinkMacSystemFont', 'Roboto', 'sans-serif']),
  ];
  const missing = await render(stacks, { 'Invented Sans': false });
  assert.deepEqual(missing.asked[0]?.fonts, ['Invented Sans']);
  assert.deepEqual(
    missing.result.issues.map((issue) => [issue.path, issue.params.family]),
    [['tokens.font.body', 'Invented Sans']],
  );
});

/** `render` over the four shown examples, measuring the class of `components`. */
async function classes(
  components: { name: string; path: string; listed: boolean }[],
  answers: Record<string, Partial<InspectReport>>,
  forwards: { name: string; path: string }[] = [],
  heldWhole: ReadonlySet<string> = new Set(),
  compiled = false,
) {
  const { kit } = acmeLoaded();
  const bundler = fakeBundler();
  const inspector = fakeInspector(answers);
  const result = await renderStep({
    build: catalog({ shown: ['Button.1', 'Button.2', 'TextField.1', 'Badge.1'] }),
    dir: ACME_CATALOG,
    examples: await parseExamples(bundler, kit),
    reported: new Set(),
    heldWhole,
    packageErrors: new Map(),
    inspect: inspector.inspect,
    bundler,
    forwards,
    compiled,
    components,
    tokens: [],
    limit: 1,
  });
  return { result, asked: inspector.asked };
}

test('a component takes a class when one of its shown examples shows it on the page', async () => {
  const { result, asked } = await classes(
    [
      { name: 'Button', path: 'components.0', listed: false },
      { name: 'TextField', path: 'components.1', listed: false },
      // Its entry lists className already: nothing to add.
      { name: 'Badge', path: 'components.2', listed: true },
    ],
    {
      // Button's class reaches the page in its second example only: enough.
      '?example=Button.1': { classes: [] },
      '?example=Button.2': { marks: ['Button.2:Button'] },
      // TextField's class never does, and its entry does not claim it.
      '?example=TextField.1': { classes: [] },
    },
  );
  // Each page is asked about the class of each measured component its example writes.
  assert.deepEqual(
    asked.map((one) => [one.search, one.classes]),
    [
      ['?example=Button.1', ['Button.1:Button']],
      ['?example=Button.2', ['Button.2:Button']],
      ['?example=TextField.1', ['TextField.1:TextField']],
      ['?example=Badge.1', ['Badge.1:Badge']],
    ],
  );
  assert.deepEqual(result, { state: 'passed', issues: [], takesClass: ['Button'] });
});

test('a component whose entry lists className and whose class reaches no page is reported', async () => {
  const { result } = await classes(
    [
      { name: 'Button', path: 'components.0', listed: true },
      { name: 'TextField', path: 'components.1', listed: true },
      // Its one example did not render: no word on its class.
      { name: 'Badge', path: 'components.2', listed: true },
      // Written in no example: nothing to say.
      { name: 'Bad', path: 'components.3', listed: true },
    ],
    {
      '?example=Button.1': { classes: [], marks: ['Button.1:Button'] },
      '?example=Button.2': { classes: [], marks: ['Button.2:Button'] },
      '?example=Badge.1': { example: 'failed', classes: [] },
    },
  );
  assert.deepEqual(
    result.issues.filter((issue) => issue.key === 'kitIssue.classNotTaken'),
    [
      {
        step: 'render',
        path: 'components.0',
        key: 'kitIssue.classNotTaken',
        params: { name: 'Button' },
      },
    ],
  );
  assert.equal(result.state, 'failed');
  assert.equal(result.takesClass, undefined);
});

test('a part the package drew only whole, with the parts that hold it, says nothing of its id or class in any example that writes it', async () => {
  const { result } = await classes(
    [{ name: 'Button', path: 'components.0', listed: true }],
    {
      // Neither page shows Button's id or class: a parent draws what it holds, as the package's does.
      '?example=Button.1': { classes: [], marks: [] },
      '?example=Button.2': { classes: [], marks: [] },
    },
    [{ name: 'Button', path: 'components.0' }],
    new Set(['Button']),
  );
  assert.deepEqual(
    result.issues.filter((issue) => issue.params?.name === 'Button'),
    [],
  );
});

const BUTTON = [{ name: 'Button', path: 'components.0', listed: true }];
const classNotTaken = (issues: { key: string }[]) =>
  issues.filter((issue) => issue.key === 'kitIssue.classNotTaken');

test('a component none of whose examples leaves its element id on the page drew nothing to judge', async () => {
  const { result } = await classes(BUTTON, {
    '?example=Button.1': { marks: [], classes: [] },
    '?example=Button.2': { marks: [], classes: [] },
  });
  assert.deepEqual(classNotTaken(result.issues), []);
});

test('a component whose example leaves its mark and not its class is reported', async () => {
  const { result } = await classes(BUTTON, {
    '?example=Button.1': { marks: ['Button.1:Button'], classes: [] },
    // Button is written in two shown examples; the fake's default page shows every class asked.
    '?example=Button.2': { marks: ['Button.2:Button'], classes: [] },
  });
  assert.equal(classNotTaken(result.issues).length, 1);
});

test('one example with no mark and one with the mark but no class is still reported', async () => {
  const { result } = await classes(BUTTON, {
    '?example=Button.1': { marks: [], classes: [] },
    '?example=Button.2': { marks: ['Button.2:Button'], classes: [] },
  });
  assert.equal(classNotTaken(result.issues).length, 1);
});

test('an element id the page holds but does not draw has no class to judge', async () => {
  const { result } = await classes(BUTTON, {
    '?example=Button.1': { marks: ['Button.1:Button'], drawn: [], classes: [] },
    '?example=Button.2': { marks: ['Button.2:Button'], drawn: [], classes: [] },
  });
  assert.deepEqual(classNotTaken(result.issues), []);
});

test('an element id the page draws and no class with it is reported, whatever the other examples hold', async () => {
  const { result } = await classes(BUTTON, {
    '?example=Button.1': { marks: ['Button.1:Button'], drawn: [], classes: [] },
    '?example=Button.2': { marks: ['Button.2:Button'], drawn: ['Button.2:Button'], classes: [] },
  });
  assert.equal(classNotTaken(result.issues).length, 1);
});

const SHOWN_NO_CLASS = {
  '?example=Button.1': { marks: ['Button.1:Button'], classes: [] },
  '?example=Button.2': { marks: ['Button.2:Button'], classes: [] },
};

test('a compiled kit: a listed className that a drawn element never shows is named to be dropped, with no issue', async () => {
  const { result } = await classes(BUTTON, SHOWN_NO_CLASS, [], new Set(), true);
  assert.deepEqual(classNotTaken(result.issues), []);
  assert.equal(result.state, 'passed');
  assert.deepEqual(result.dropsClass, ['Button']);
});

test('a compiled kit: an element id the page does not draw names nothing to drop', async () => {
  const { result } = await classes(
    BUTTON,
    {
      '?example=Button.1': { marks: ['Button.1:Button'], drawn: [], classes: [] },
      '?example=Button.2': { marks: ['Button.2:Button'], drawn: [], classes: [] },
    },
    [],
    new Set(),
    true,
  );
  assert.equal(result.dropsClass, undefined);
});

test("a written kit's listed className that a drawn element never shows stays an issue, and drops nothing", async () => {
  const forwards = [{ name: 'Button', path: 'components.0' }];
  const { result } = await classes(BUTTON, SHOWN_NO_CLASS, forwards);
  assert.equal(classNotTaken(result.issues).length, 1);
  assert.equal(result.dropsClass, undefined);
});

test('a class on the page counts as taken though the element id is not there', async () => {
  const { result } = await classes([{ name: 'Button', path: 'components.0', listed: false }], {
    '?example=Button.1': { marks: [] },
  });
  assert.deepEqual(result.takesClass, ['Button']);
});

test('a component whose example leaves its mark and its class takes the class', async () => {
  const { result } = await classes([{ name: 'Button', path: 'components.0', listed: false }], {
    '?example=Button.1': { marks: ['Button.1:Button'] },
  });
  assert.deepEqual(classNotTaken(result.issues), []);
  assert.deepEqual(result.takesClass, ['Button']);
});

test("a written kit's component whose class reaches no page is reported though its entry lists none", async () => {
  const { result } = await classes(
    [
      { name: 'Button', path: 'components.0', listed: false },
      { name: 'TextField', path: 'components.1', listed: false },
    ],
    {
      // Button writes its own class over the one it is given.
      '?example=Button.1': { classes: [], marks: ['Button.1:Button'] },
      '?example=Button.2': { classes: [], marks: ['Button.2:Button'] },
      '?example=TextField.1': { marks: ['TextField.1:TextField'] },
    },
    [
      { name: 'Button', path: 'components.0' },
      { name: 'TextField', path: 'components.1' },
    ],
  );
  assert.deepEqual(
    result.issues.filter((issue) => issue.key === 'kitIssue.classNotTaken'),
    [
      {
        step: 'render',
        path: 'components.0',
        key: 'kitIssue.classNotTaken',
        params: { name: 'Button' },
      },
    ],
  );
  assert.deepEqual(result.takesClass, ['TextField']);
});

// Failed while every error was the copy's: a package that loads a file of its own the project does
// not serve reports the same on its own page.
test('an error the package reports on its own page is none of the copy', async () => {
  const { kit } = acmeLoaded();
  const bundler = fakeBundler();
  const missing = `${PAGE}/../assets/editor.js (Not Found)`;
  const page = { errors: ['cannot load the editor', 'theme is undefined'], failed: [missing] };
  const result = await renderStep({
    build: catalog({ shown: ['Button.1', 'Button.2'] }),
    dir: ACME_CATALOG,
    examples: await parseExamples(bundler, kit),
    reported: new Set(),
    heldWhole: new Set(),
    packageErrors: new Map([
      ['Button.1', ['cannot load the editor', 'assets/editor.js (Not Found)']],
    ]),
    inspect: fakeInspector({ '?example=Button.1': page, '?example=Button.2': page }).inspect,
    bundler,
    forwards: [],
    compiled: true,
    components: [],
    tokens: [],
    limit: 1,
  });
  assert.deepEqual(
    result.issues.map(({ params }) => [params.key, params.detail]),
    [
      ['Button.1', 'theme is undefined'],
      ['Button.2', 'cannot load the editor'],
      ['Button.2', 'theme is undefined'],
      ['Button.2', missing],
    ],
  );
});
