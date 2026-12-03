// The reference run of components only the package's own code opens, with the real bundler and a
// real browser. An example marked with a method has that method called on its component, as the
// package's own code calls it, and its original is what the call drew, the first element carrying
// the mark; a call that throws is refused with what it threw. A part with no root marked is found in
// what opening drew: its own element is its original, read on its own instance. An example a service
// draws is not mounted: the service's method is given the example's text, or a component holding
// it, and the original is the component's own element in what the service drew, with the holder
// left out. A list whose items hold more than data keeps the fields the view reads of each item.
// Needs Chrome, Edge or Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { type ReferenceRunDeps, referenceRun } from '../../../src/checks/app/reference-run.ts';
import { SCOPE_MARK } from '../../../src/checks/domain/kit/original-page.ts';
import type { ReferenceDrawn, ReferenceExample, ReferenceRun } from '../../../src/kit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { NO_BROWSER } from '../adapters/site.ts';
import {
  NO_FIELD,
  OPENERS,
  OPENERS_ENTRIES,
  openersProject,
} from './helpers/tiny-opened-by-code.ts';
import { removeProject } from './helpers/tiny-package.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

/** The attribute that names the method the run calls on the component that carries it. */
const OPEN_MARK = 'data-kv-open';
/** The segment of a field's path that stands for each item of a list. */
const EACH = '[]';

/** An example as the compiler hands it, with the service that draws it when one does. */
type Opened = ReferenceExample & {
  service?: { name: string; from: string; method: string; gives: 'text' | 'content' };
};

const FROM = OPENERS_ENTRIES[0] ?? '';
const imported = (...names: string[]): ReferenceExample['imports'] =>
  names.map((name) => ({ name, from: FROM }));
const asked = (member: string, fields: string[][] = []): ReferenceExample['reads'][number] => ({
  member,
  fields,
  args: null,
  as: member,
});

/**
 * The field that registers the picker, given it by a reference. The binding alone stands for the
 * selector's attribute: a static one would give the input an empty text first.
 */
const FIELD = '<input [wdPickerFor]="kvOpened">';
/** The picker, given to the field and marked with the method that opens it. */
const PICKER = `<wd-picker #kvOpened ${OPEN_MARK}="open"></wd-picker>`;
const rooted = (html: string, name: string): string =>
  html.replace('>', ` ${SCOPE_MARK}="${name}">`);

const EXAMPLES: Opened[] = [
  // Opened by its own method, once its field has registered it.
  {
    key: 'TinyPicker.1',
    markup: `${FIELD}${rooted(PICKER, 'TinyPicker')}`,
    imports: imported('TinyPicker', 'TinyPickerField'),
    reads: [asked('opened')],
  },
  // No field registers it: the method throws.
  {
    key: 'TinyPicker.2',
    markup: rooted(PICKER, 'TinyPicker'),
    imports: imported('TinyPicker'),
    reads: [asked('opened')],
  },
  // A part only the picker's code draws: no root is marked, the part is imported first.
  {
    key: 'TinyPickerPanel.1',
    markup: `${FIELD}${PICKER}`,
    imports: imported('TinyPickerPanel', 'TinyPicker', 'TinyPickerField'),
    reads: [asked('picker', [['label']])],
  },
  // The toaster is given a component that holds the text.
  {
    key: 'TinyToastShell.1',
    markup: 'Saved',
    imports: imported('TinyToastShell'),
    reads: [asked('shown')],
    service: { name: 'TinyToaster', from: FROM, method: 'showFrom', gives: 'content' },
  },
  // The toaster is given the text.
  {
    key: 'TinyToastText.1',
    markup: 'Saved',
    imports: imported('TinyToastText'),
    reads: [asked('message')],
    service: { name: 'TinyToaster', from: FROM, method: 'show', gives: 'text' },
  },
  // At rest: each choice holds a date beside its label.
  {
    key: 'TinyChoices.1',
    markup: `<wd-choices ${SCOPE_MARK}="TinyChoices"></wd-choices>`,
    imports: imported('TinyChoices'),
    reads: [
      asked('_choices', [
        [EACH, 'value'],
        [EACH, 'label'],
      ]),
    ],
  },
];

let shared: Promise<ReferenceRun> | undefined;

/** The one run of every test of this file. */
function runOnce(): Promise<ReferenceRun> {
  shared ??= (async () => {
    const project = openersProject();
    const tools = renderTools();
    try {
      const deps: ReferenceRunDeps = {
        browser,
        bundler: tools.bundler,
        projectStyles: projectStylesOf(tools),
        starter: () => STARTER,
        makeDir: (path) => {
          mkdirSync(path, { recursive: true });
        },
      };
      return await referenceRun(deps, {
        project,
        package: OPENERS,
        technology: 'angular',
        entries: OPENERS_ENTRIES,
        styles: [],
        examples: EXAMPLES,
      });
    } finally {
      removeProject(project);
      await closeRenderTools(tools);
    }
  })();
  return shared;
}

type Ran = Extract<ReferenceRun, { state: 'ran' }>;

/** The run's answer; skips the test on a machine with no browser. */
async function live(t: TestContext): Promise<Ran | undefined> {
  const run = await runOnce();
  if (run.state === 'ran') return run;
  if (run.why === 'no browser') {
    t.skip(NO_BROWSER);
    return undefined;
  }
  assert.fail(`the run did not happen: ${run.why}`);
}

function found(ran: Ran, key: string): ReferenceDrawn {
  const one = ran.examples.find((each) => each.key === key);
  assert.ok(one, `${key} came back`);
  return one;
}

function drawn(ran: Ran, key: string): Extract<ReferenceDrawn, { state: 'drawn' }> {
  const one = found(ran, key);
  if (one.state !== 'drawn') assert.fail(`${key} was refused: ${one.why}`);
  return one;
}

/** The opening tag of an element's markup. */
const rootTag = (html: string): string => html.slice(0, html.indexOf('>') + 1);

/** The markup with the mark of `name` taken out of its root, which must carry it. */
function unmarked(html: string, name: string): string {
  const mark = ` ${SCOPE_MARK}="${name}"`;
  assert.ok(rootTag(html).includes(mark), `the root carries the mark: ${html}`);
  return html.replace(mark, '');
}

/**
 * The panel the picker draws, with the label it reads of the picker and the mark its code puts on
 * the grid in a timer once drawn, and without the one it holds while it moves in: the page has
 * settled only once the timer has run and the panel's animation has ended.
 */
const PANEL =
  '<wd-picker-panel><div class="wd-picker-panel__grid wd-lit">May</div></wd-picker-panel>';

test('a component marked with a method is opened by calling it, and its original is what the call drew', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values } = drawn(ran, 'TinyPicker.1');
  assert.equal(unmarked(html, 'TinyPicker'), PANEL);
  // Neither the picker's own element, the pane, the field nor the mark is part of it.
  assert.doesNotMatch(html, /<wd-picker[\s>]|wd-overlay|wdPickerFor|data-kv-open/);
  // What the instance holds is read after the call.
  assert.deepEqual(values, { opened: true });
});

test('a call that throws is refused with the first line of what it threw', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.deepEqual(found(ran, 'TinyPicker.2'), {
    key: 'TinyPicker.2',
    state: 'refused',
    why: NO_FIELD,
  });
});

test('a part with no root marked is its own element in what opening drew, read on its own instance', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values } = drawn(ran, 'TinyPickerPanel.1');
  assert.equal(unmarked(html, 'TinyPickerPanel'), PANEL);
  // The picker it holds is no data: only the field the view reads is kept.
  assert.deepEqual(values, { picker: { label: 'May' } });
});

test('a service given a component holds what the example gives, with the component the run made left out', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values } = drawn(ran, 'TinyToastShell.1');
  assert.equal(
    unmarked(html, 'TinyToastShell'),
    '<wd-toast-shell class="wd-toast-shell wd-toast-shell--shown"><div class="wd-toast-shell__surface">Saved</div></wd-toast-shell>',
  );
  assert.doesNotMatch(html, /wd-overlay/);
  assert.deepEqual(values, { shown: true });
});

test('a service given a text draws the component its method answers, which is the original', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values } = drawn(ran, 'TinyToastText.1');
  assert.equal(
    unmarked(html, 'TinyToastText'),
    '<wd-toast-text><span class="wd-toast-text__label">Saved</span></wd-toast-text>',
  );
  assert.deepEqual(values, { message: 'Saved' });
});

test('a list whose items hold more than data keeps the fields the view reads of each item that are data', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  // Each date is left out: the labels the view draws stay.
  assert.deepEqual(drawn(ran, 'TinyChoices.1').values, {
    _choices: [{ label: '9:00' }, { label: '10:00' }],
  });
});
