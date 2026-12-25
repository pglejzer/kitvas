// The reference run of components only the package's own code opens, with the real bundler and a
// real browser. An example marked with a method has that method called on its component, as the
// package's own code calls it, and its original is what the call drew, the first element carrying
// the mark; a call that throws is refused with what it threw. A part with no root marked is found in
// what opening drew: its own element is its original, read on its own instance. An example a service
// draws is not mounted: the service's method is given the example's text, or a component holding
// it, and an empty object for each settings object it requires (one the root does not give is made
// beside it); the original is the component's own element in what the service drew, with the holder
// left out. A list whose items hold more than data keeps the fields the view reads of each item,
// also a list that iterates and is no array, a signal read by calling it. An input a template gives
// a component it draws is read on that component's instance. An example stands where its code needs
// it, as the compiler writes it: a directive that takes its template on a template its parent draws,
// found by the mark on what it holds and read through that template; a part in a parent whose input
// an attribute's text sets as the parent is made; a component holding the part it cannot start
// without, or given by a reference the component its input needs. A part its parent stands is
// held whole, whether it draws there or not, or has no element there: its original is that parent
// with it. One that draws nothing alone, given the stand in the part it may be held in, stands
// again there and is held whole; one that draws alone, even hidden by its own code, keeps standing
// alone. An example that stands at rest is walked as the judge walks a page, with a real pointer and
// a real key: each state its own code sets comes back as its markup there, the element that has
// focus marked; one that is opened, or that a service draws, is walked once it is open.
// Needs Chrome, Edge or Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { type ReferenceRunDeps, referenceRun } from '../../../src/checks/app/reference-run.ts';
import {
  FOCUS_MARK,
  POINT_MARK,
  SCOPE_MARK,
} from '../../../src/checks/domain/kit/original-page.ts';
import type { ReferenceDrawn, ReferenceExample, ReferenceRun } from '../../../src/kit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { NO_BROWSER } from '../adapters/site.ts';
import {
  FACE_SHEET,
  NO_CONTROL,
  NO_FIELD,
  NO_PANEL,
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

const EXAMPLES: ReferenceExample[] = [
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
  // The toaster is given the text.
  {
    key: 'TinyToastText.1',
    markup: 'Saved',
    imports: imported('TinyToastText'),
    reads: [asked('message')],
    service: { name: 'TinyToaster', from: FROM, method: 'show', gives: 'text' },
  },
  // The toaster is given a component that holds the text, and its settings: the toast before is gone.
  {
    key: 'TinyToastShell.1',
    markup: 'Saved',
    imports: imported('TinyToastShell'),
    reads: [asked('shown')],
    service: { name: 'TinyToaster', from: FROM, method: 'showFrom', gives: 'content', settings: 1 },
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
  // At rest: the steps are kept in a list that is no array, each step's kind in a signal.
  {
    key: 'TinySteps.1',
    markup: `<wd-steps ${SCOPE_MARK}="TinySteps"></wd-steps>`,
    imports: imported('TinySteps'),
    reads: [
      asked('_steps', [
        [EACH, 'label'],
        [EACH, 'kind'],
      ]),
    ],
  },
  // At rest: the cell the month gives the day it draws, read on the day; and an input of a
  // component the month does not draw, which nothing answers.
  {
    key: 'TinyMonth.1',
    markup: `<wd-month ${SCOPE_MARK}="TinyMonth"></wd-month>`,
    imports: imported('TinyMonth'),
    reads: [
      asked('first'),
      { ...asked('cell'), as: 'TinyDay.cell', on: { name: 'TinyDay', from: FROM } },
      {
        ...asked('label'),
        as: 'TinyPickerPanel.label',
        on: { name: 'TinyPickerPanel', from: FROM },
      },
    ],
  },
  // A label the tab draws where its own element stands: the mark is on what the label holds.
  {
    key: 'TinyTabLabel.1',
    markup: `<wd-tab><ng-template wdTabLabel><div ${SCOPE_MARK}="TinyTabLabel">First</div></ng-template></wd-tab>`,
    imports: imported('TinyTabLabel', 'TinyTab'),
    reads: [asked('kind')],
  },
  // A cell in a column its attribute's text names, and in one a binding names.
  {
    key: 'TinyCell.1',
    markup: `<div wdColumn="Tiny column"><wd-cell ${SCOPE_MARK}="TinyCell">Total</wd-cell></div>`,
    imports: imported('TinyCell', 'TinyColumn'),
    reads: [],
  },
  {
    key: 'TinyCell.2',
    markup: `<div [wdColumn]="'Tiny column'"><wd-cell ${SCOPE_MARK}="TinyCell">Total</wd-cell></div>`,
    imports: imported('TinyCell', 'TinyColumn'),
    reads: [],
  },
  // A field holding the control it cannot start without, given nothing, and one holding a text.
  {
    key: 'TinyField.1',
    markup: `<wd-field ${SCOPE_MARK}="TinyField"><input wdInput></wd-field>`,
    imports: imported('TinyField', 'TinyInput'),
    reads: [],
  },
  {
    key: 'TinyField.2',
    markup: `<wd-field ${SCOPE_MARK}="TinyField">Name</wd-field>`,
    imports: imported('TinyField'),
    reads: [],
  },
  // A nav given the panel that stands after it by a reference, and one given none.
  {
    key: 'TinyNav.1',
    markup: `<wd-nav [panel]="kvTinyNavPanel" ${SCOPE_MARK}="TinyNav">Links</wd-nav><wd-nav-panel #kvTinyNavPanel></wd-nav-panel>`,
    imports: imported('TinyNav', 'TinyNavPanel'),
    reads: [],
  },
  {
    key: 'TinyNav.2',
    markup: `<wd-nav ${SCOPE_MARK}="TinyNav">Links</wd-nav>`,
    imports: imported('TinyNav'),
    reads: [],
  },
  // A link that stands in the nav, which is given its panel after it all.
  {
    key: 'TinyNavLink.1',
    markup: `<wd-nav [panel]="kvTinyNavPanel"><wd-nav-link ${SCOPE_MARK}="TinyNavLink">Home</wd-nav-link></wd-nav><wd-nav-panel #kvTinyNavPanel></wd-nav-panel>`,
    imports: imported('TinyNavLink', 'TinyNav', 'TinyNavPanel'),
    reads: [],
  },
  // A part that draws nothing where it stands, in the book that draws its label.
  {
    key: 'TinyPage.1',
    markup: `<wd-book><wd-page label="First" ${SCOPE_MARK}="TinyPage">Body</wd-page></wd-book>`,
    imports: imported('TinyPage', 'TinyBook'),
    reads: [asked('label')],
  },
  // A part its parent never puts in the page: it has no element where it stands.
  {
    key: 'TinyStage.1',
    markup: `<wd-stages><wd-stage label="First" ${SCOPE_MARK}="TinyStage">Body</wd-stage></wd-stages>`,
    imports: imported('TinyStage', 'TinyStages'),
    reads: [asked('label')],
  },
  // A part whose parent shows nothing at rest: what it draws is hidden.
  {
    key: 'TinyVeil.1',
    markup: `<wd-veils><wd-veil label="First" ${SCOPE_MARK}="TinyVeil">Body</wd-veil></wd-veils>`,
    imports: imported('TinyVeil', 'TinyVeils'),
    reads: [asked('label')],
  },
  // A part that takes its deck's token as optional and draws nothing alone: it stands again in the
  // deck, which draws its label.
  {
    key: 'TinyCard.1',
    markup: `<wd-card label="First" ${SCOPE_MARK}="TinyCard">Body</wd-card>`,
    imports: imported('TinyCard'),
    reads: [asked('label')],
    held: {
      markup: `<wd-deck><wd-card label="First" ${SCOPE_MARK}="TinyCard">Body</wd-card></wd-deck>`,
      imports: imported('TinyCard', 'TinyDeck'),
    },
  },
  // One that takes the same token as optional and draws alone: it keeps standing alone.
  {
    key: 'TinyChip.1',
    markup: `<wd-chip label="Second" ${SCOPE_MARK}="TinyChip"></wd-chip>`,
    imports: imported('TinyChip'),
    reads: [asked('label')],
    held: {
      markup: `<wd-deck><wd-chip label="Second" ${SCOPE_MARK}="TinyChip"></wd-chip></wd-deck>`,
      imports: imported('TinyChip', 'TinyDeck'),
    },
  },
  // One that takes the same token as optional and draws alone, hidden by its own code there: it
  // keeps standing alone.
  {
    key: 'TinyShade.1',
    markup: `<wd-shade label="Fourth" ${SCOPE_MARK}="TinyShade"></wd-shade>`,
    imports: imported('TinyShade'),
    reads: [asked('label')],
    held: {
      markup: `<wd-deck><wd-shade label="Fourth" ${SCOPE_MARK}="TinyShade"></wd-shade></wd-deck>`,
      imports: imported('TinyShade', 'TinyDeck'),
    },
  },
  // One that draws nothing alone and draws once its rack places it.
  {
    key: 'TinyTile.1',
    markup: `<wd-tile label="Third" ${SCOPE_MARK}="TinyTile"></wd-tile>`,
    imports: imported('TinyTile'),
    reads: [asked('label')],
    held: {
      markup: `<wd-rack><wd-tile label="Third" ${SCOPE_MARK}="TinyTile"></wd-tile></wd-rack>`,
      imports: imported('TinyTile', 'TinyRack'),
    },
  },
  // One that draws nothing alone and that a blind's own template draws, given what it holds.
  {
    key: 'TinySlats.1',
    markup: `<div wdSlats ${SCOPE_MARK}="TinySlats"></div>`,
    imports: imported('TinySlats'),
    reads: [asked('marks')],
    held: { markup: '<wd-blind></wd-blind>', imports: imported('TinySlats', 'TinyBlind') },
  },
  // Parts whose own code answers a person: on focus, by moving focus, and on a press.
  {
    key: 'TinyLamp.1',
    markup: `<button wdLamp ${SCOPE_MARK}="TinyLamp">Light</button>`,
    imports: imported('TinyLamp'),
    reads: [],
  },
  {
    key: 'TinyRail.1',
    markup: `<wd-rail ${SCOPE_MARK}="TinyRail">Go</wd-rail>`,
    imports: imported('TinyRail'),
    reads: [],
  },
  {
    key: 'TinyKey.1',
    markup: `<button wdKey ${SCOPE_MARK}="TinyKey">Press</button>`,
    imports: imported('TinyKey'),
    reads: [],
  },
  {
    key: 'TinyBand.1',
    markup: `<wd-band ${SCOPE_MARK}="TinyBand">Band</wd-band>`,
    imports: imported('TinyBand'),
    reads: [],
  },
  {
    key: 'TinyFlip.1',
    markup: `<button wdFlip ${SCOPE_MARK}="TinyFlip">Flip</button>`,
    imports: imported('TinyFlip'),
    reads: [],
  },
  {
    key: 'TinyWake.1',
    markup: `<button wdWake ${SCOPE_MARK}="TinyWake">Wake</button>`,
    imports: imported('TinyWake'),
    reads: [],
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
        pages: 1,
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
        styles: [FACE_SHEET],
        providers: [],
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

// Failed while the sheets were read once the run ended: the framework had dropped the sheet of a
// toast the next one closed, and the toast's original lost its own style.
test('the sheet of a component that is gone by the end of the run is kept', async (t) => {
  const ran = await live(t);
  if (!ran) return;
  assert.match(ran.css, /letter-spacing: 1\.5px/);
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

test('a list that iterates and is no array keeps the fields the view reads of each item, a signal read by calling it', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.deepEqual(drawn(ran, 'TinySteps.1').values, {
    _steps: [
      { label: 'One', kind: 'number' },
      { label: 'Two', kind: 'number' },
    ],
  });
});

test('an input a template gives a component it draws is read on that component, and one of a component it does not draw is not', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.deepEqual(drawn(ran, 'TinyMonth.1').values, { first: 3, 'TinyDay.cell': 2 });
});

test('a directive that takes its template is found by the mark on what it holds where its parent drew it, and read through that template', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values } = drawn(ran, 'TinyTabLabel.1');
  assert.equal(unmarked(html, 'TinyTabLabel'), '<div>First</div>');
  assert.deepEqual(values, { kind: 'label' });
});

test("an attribute's text sets a parent's input as the parent is made, ahead of the part inside it; a binding sets it too late", async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.match(
    drawn(ran, 'TinyCell.1').html,
    /<wd-cell\b[^>]*\bclass="wd-column-Tiny-column"[^>]*>Total<\/wd-cell>/,
  );
  assert.equal(found(ran, 'TinyCell.2').state, 'refused');
});

test('a component holding the part it cannot start without is drawn; one without it is refused with what it threw', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.match(drawn(ran, 'TinyField.1').html, /^<wd-field\b[\s\S]*<input\b/);
  assert.deepEqual(found(ran, 'TinyField.2'), {
    key: 'TinyField.2',
    state: 'refused',
    why: NO_CONTROL,
  });
});

test('a component given the component its input needs by a reference to one beside it is drawn; one given none is refused', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.equal(
    unmarked(drawn(ran, 'TinyNav.1').html, 'TinyNav'),
    '<wd-nav><div class="wd-nav__links">Links</div></wd-nav>',
  );
  assert.deepEqual(found(ran, 'TinyNav.2'), { key: 'TinyNav.2', state: 'refused', why: NO_PANEL });
});

test('a part that draws nothing where it stands is held whole: its original is its parent with it, read on its own instance', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values, whole } = drawn(ran, 'TinyPage.1');
  assert.equal(whole, true);
  assert.match(html, /^<wd-book\b[\s\S]*<\/wd-book>$/);
  assert.match(html, /<span class="wd-book__label">First<\/span>/);
  assert.match(html, /<wd-page\b[^>]*data-kv-scope="TinyPage"[^>]*>Body<\/wd-page>/);
  assert.deepEqual(values, { label: 'First' });
});

test('a part with no element where it stands is no longer refused: its original is its parent as drawn', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values, whole } = drawn(ran, 'TinyStage.1');
  assert.equal(whole, true);
  assert.match(
    html,
    /^<wd-stages\b[\s\S]*<span class="wd-stages__label">First<\/span>[\s\S]*<\/wd-stages>$/,
  );
  assert.doesNotMatch(html, /<wd-stage[\s>]/);
  // No element of its own holds its instance: nothing is read.
  assert.deepEqual(values, {});
});

test('a part whose parent shows nothing at rest is not held whole: it is refused as before', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.equal(found(ran, 'TinyVeil.1').state, 'refused');
});

test('a part that draws where it stands in its parent is held whole too: its original is that parent with it', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  // The cell stands in its column (the test above holds the cell's own markup).
  const cell = drawn(ran, 'TinyCell.1');
  assert.equal(cell.whole, true);
  assert.match(cell.html, /^<div\b[^>]*>[\s\S]*<wd-cell\b[\s\S]*<\/div>$/);
  // The tab draws its label beside its own element, out of it: the label stands alone there.
  assert.equal(drawn(ran, 'TinyTabLabel.1').whole, undefined);
});

test('a part held whole in a parent given a component beside it holds that component too, as its class reads it through the parent', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, whole } = drawn(ran, 'TinyNavLink.1');
  assert.equal(whole, true);
  assert.match(html, /^<wd-nav\b[\s\S]*<\/wd-nav><wd-nav-panel\b[\s\S]*<\/wd-nav-panel>$/);
  assert.match(html, /<wd-nav-link\b[^>]*\brole="tab"[^>]*>Home<\/wd-nav-link>/);
});

test('a part that draws nothing alone stands again in the part it may be held in, and is held whole there', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values, whole } = drawn(ran, 'TinyCard.1');
  assert.equal(whole, true);
  assert.match(html, /^<wd-deck\b[\s\S]*<\/wd-deck>$/);
  assert.match(html, /<span class="wd-deck__label">First<\/span>/);
  // The card's own element draws nothing: only the place its template stands in.
  assert.match(html, /<wd-card\b[^>]*data-kv-scope="TinyCard"[^>]*><!--container--><\/wd-card>/);
  assert.deepEqual(values, { label: 'First' });
});

test('a part that draws only once the part it may be held in places it is held whole there', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values, whole } = drawn(ran, 'TinyTile.1');
  assert.equal(whole, true);
  assert.match(html, /^<wd-rack\b[\s\S]*<\/wd-rack>$/);
  assert.match(html, /<span class="wd-tile__label"[^>]*>Third<\/span>/);
  assert.deepEqual(values, { label: 'Third' });
});

// Failed while a part found in the component that draws it was read alone there: its original was
// its own element with what that component gave it, which no copy standing alone is given.
test('a part that draws nothing alone stands again in the component whose template draws it, held whole there with nothing read on it', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values, whole } = drawn(ran, 'TinySlats.1');
  assert.equal(whole, true);
  assert.match(html, /^<wd-blind\b[\s\S]*<\/wd-blind>$/);
  assert.match(html, /<span class="wd-slats__mark">One<\/span>/);
  // What it holds there is what the blind gave it: none of it is its own at rest.
  assert.deepEqual(values, {});
});

test('a part that draws alone keeps standing alone: its own element is its original', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values, whole } = drawn(ran, 'TinyChip.1');
  assert.equal(whole, undefined);
  assert.equal(
    unmarked(html, 'TinyChip'),
    '<wd-chip label="Second"><span class="wd-chip__label">Second</span></wd-chip>',
  );
  assert.deepEqual(values, { label: 'Second' });
});

test('a part its own code hides alone still draws there: it keeps standing alone, hidden, as its original', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, values, whole } = drawn(ran, 'TinyShade.1');
  assert.equal(whole, undefined);
  assert.match(html, /^<wd-shade\b[^>]*\bstyle="visibility: hidden;"/);
  assert.match(html, /<span class="wd-shade__label">Fourth<\/span><\/wd-shade>$/);
  assert.deepEqual(values, { label: 'Fourth' });
});

/** The states the walk kept of an example in the wide window, by state and control. */
const visited = (ran: Ran, key: string): [string, number][] | undefined =>
  drawn(ran, key)
    .states?.filter(({ width }) => width === 1280)
    .map(({ state, control }): [string, number] => [state, control]);

/** An opening tag that carries `name="value"`, whatever stands beside it. */
const carries = (name: string, value: string): string => `(?=[^>]*\\s${name}="${value}")`;

test('a class the package sets while its control has focus is kept for the press and for the focus, the control marked', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, states = [] } = drawn(ran, 'TinyLamp.1');
  // At rest neither the class nor the mark stands.
  assert.doesNotMatch(html, /wd-lamp--lit|data-kv-focus/);
  // A press gives the button focus as a key does: each state is its own code's work.
  assert.deepEqual(visited(ran, 'TinyLamp.1'), [
    ['active', 0],
    ['focus', 0],
    ['click', 0],
  ]);
  const lit = new RegExp(
    `^<button\\b${carries('class', 'wd-lamp wd-lamp--lit')}${carries(FOCUS_MARK, '')}[^>]*>Light</button>$`,
  );
  for (const each of states) assert.match(each.html, lit);
});

test('focus the package moves off its control is kept with the element it lands on marked', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  // The rail's own element is the first control and its action the second: only focus given to the
  // rail is moved by its code. A press reaches the action itself, as in a page with no script.
  assert.deepEqual(visited(ran, 'TinyRail.1'), [['focus', 0]]);
  const [moved] = drawn(ran, 'TinyRail.1').states ?? [];
  assert.match(
    moved?.html ?? '',
    /<span (?=[^>]*\bclass="wd-rail__action")[^>]*\bdata-kv-focus=""[^>]*>Go<\/span>/,
  );
  assert.doesNotMatch(rootTag(moved?.html ?? ''), /data-kv-focus/);
});

test('what the package does on a press is kept for the press and for the click, never for the focus', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  // The press is kept in each window the judge reads an original in, the click in the wide one.
  assert.deepEqual(
    drawn(ran, 'TinyKey.1').states?.map(({ state, width }) => `${state} ${width}`),
    ['active 1280', 'click 1280', 'active 390'],
  );
  const [pressed] = drawn(ran, 'TinyKey.1').states ?? [];
  assert.match(
    pressed?.html ?? '',
    new RegExp(`^<button\\b${carries('class', 'wd-key wd-key--down')}${carries(FOCUS_MARK, '')}`),
  );
  assert.match(pressed?.html ?? '', new RegExp(`^<button[^>]* ${POINT_MARK}="[\\d.]+ [\\d.]+"`));
});

test('an example its code draws otherwise in a narrow window keeps that as its rest there, and only there', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, states = [] } = drawn(ran, 'TinyBand.1');
  assert.doesNotMatch(html, /wd-band--narrow/);
  assert.deepEqual(
    states.map(({ state, control, width }) => [state, control, width]),
    [['rest', -1, 390]],
  );
  assert.match(states[0]?.html ?? '', /^<wd-band\b[^>]*\bclass="wd-band wd-band--narrow"/);
});

// Failed before a rest was held to the original: the first window's rest was held to itself, so
// the judge read the wide window on the markup of the start, focus marks and all.
test('an example whose code marks the focus it gives at its start keeps its rest with nothing focused in every window', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, states = [] } = drawn(ran, 'TinyWake.1');
  assert.match(html, /\bclass="wd-wake wd-wake--lit"/);
  const rests = states.filter(({ state }) => state === 'rest');
  assert.deepEqual(
    rests.map(({ control, width }) => [control, width]),
    [
      [-1, 1280],
      [-1, 390],
    ],
  );
  for (const rest of rests) assert.match(rest.html, /^<button\b[^>]*\bclass="wd-wake"/);
});

// Failed while the windows were walked one after another on the same example: the narrow window
// began from what the presses of the wide one had left, where the judge's page of each begins anew.
test('each window walks the example as it stood at rest: what a press left in one is gone in the next', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const states = drawn(ran, 'TinyFlip.1').states ?? [];
  const at = (width: number): [string, number, string][] =>
    states
      // A click is made in the wide window alone.
      .filter((one) => one.width === width && one.state !== 'click')
      .map(({ state, control, html }): [string, number, string] => [state, control, html]);
  assert.notDeepEqual(at(1280), []);
  assert.deepEqual(at(390), at(1280));
});

test("an example is walked alone on a page with the judge's frame that loads the face its sheet names from a file", async (t) => {
  const ran = await live(t);
  if (!ran) return;

  // What the package draws on a press by the page and by where the example lies is drawn as on the
  // judge's page, which holds the example alone at the top.
  const [pressed] = drawn(ran, 'TinyKey.1').states ?? [];
  assert.match(pressed?.html ?? '', /data-wd-page="16px true 16"/);
});

test('an example walked whose code sets no state has none, one that is opened or served too, and one refused is not walked', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  // A field with a control, and a chip with none: walked, nothing kept.
  assert.deepEqual(drawn(ran, 'TinyField.1').states, []);
  assert.deepEqual(drawn(ran, 'TinyChip.1').states, []);
  // Opened by its method, a part of what opening drew, and drawn by a service given a text or a
  // component: each walked once open, with no control in what it drew.
  for (const key of ['TinyPicker.1', 'TinyPickerPanel.1', 'TinyToastText.1', 'TinyToastShell.1']) {
    assert.deepEqual(drawn(ran, key).states, [], key);
  }
  // Its method threw: nothing stands to walk.
  assert.equal('states' in found(ran, 'TinyPicker.2'), false);
  // The walk reads with motion off; the rule it adds for that is gone before the sheets are read.
  assert.doesNotMatch(ran.css, /transition:\s*none/);
});
