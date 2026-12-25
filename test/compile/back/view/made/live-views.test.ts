// What a directive of the package draws where the template it stands on stands, in the copy: its own
// code decides between its template, with the context it gives, and what the copy's user gives for a
// template, a node or a function called with the context; and another template of the component. In
// a real page, what it is given changes from text to a node and back, and its context alone changes.
// Those tests need Chrome, Edge or Chromium and skip when none starts. The packages are invented
// (`fixtures/views.ts`).

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../../src/checks/ports/browser.ts';
import {
  type Compiled,
  type CompiledExample,
  describeIr,
} from '../../../../../src/compile/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../../checks/adapters/site.ts';
import { tempDir } from '../../../../helpers/tmp.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import { SAYS_IR, WHEN_IR } from '../../../fixtures/views.ts';
import { drawCopy, drawLive, stopDrawing } from '../../../helpers/parity.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

let session: BrowserSession | undefined;
after(async () => {
  await session?.close();
  await stopDrawing();
});

const SAYS = describeIr(SAYS_IR, noValues);
const WHEN = describeIr(WHEN_IR, noValues);

/** An example of `name` that draws `code`. */
function exampleOf(compiled: Compiled, name: string, code: string): CompiledExample {
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return { ...first, code, imports: [name] };
}

const copyOf = (compiled: Compiled, name: string, code: string): Promise<string> =>
  drawCopy(compiled, name, exampleOf(compiled, name, code));

/** `TinyTurns` drawn from `code` in a real page until its last turn; undefined with no browser. */
async function turnsOf(t: TestContext, code: string): Promise<string | undefined> {
  try {
    session ??= await browser.open();
  } catch (error) {
    if (!(error instanceof KitvasError && error.code === 'BROWSER_MISSING')) throw error;
    t.skip(NO_BROWSER);
    return undefined;
  }
  return drawLive(session, SAYS, 'TinyTurns', exampleOf(SAYS, 'TinyTurns', code));
}

test('a text given is drawn by the template the directive stands on, which reads it from the context', async () => {
  const copy = await copyOf(SAYS, 'TinyTag', '<TinyTag label="New" />');
  // Failed while the template was not read: the copy drew nothing there.
  assert.match(copy, /<span class="wd-tag__in"><b class="wd-tag__said">New<\/b><\/span>/, copy);
});

test("a node given is drawn in place of the directive's own template", async () => {
  const copy = await copyOf(SAYS, 'TinyTag', '<TinyTag label={<u>New</u>} />');
  // Failed while the template was not read, and while asking whether a node is a template threw.
  assert.match(copy, /<span class="wd-tag__in"><u>New<\/u><\/span>/, copy);
});

test('a function given is called with the context, and nothing given draws the template itself', async () => {
  const given = await copyOf(
    SAYS,
    'TinyCell',
    '<TinyCell value={7} render={({ $implicit }) => <u>{$implicit}</u>} />',
  );
  // Failed while the template was not read: the copy drew nothing there.
  assert.match(given, /<div class="wd-cell__in"><u>7<\/u><\/div>/, given);
  const own = await copyOf(SAYS, 'TinyCell', '<TinyCell value={7} />');
  assert.match(own, /<div class="wd-cell__in"><i class="wd-cell__own">7<\/i><\/div>/, own);
});

test("a function the directive's own template calls is called there, and never drawn as a template", async () => {
  const copy = await copyOf(
    SAYS,
    'TinyMeter',
    "<TinyMeter value={7} wording={(value) => value + ' of 9'} />",
  );
  // Failed while any function was a template: it was called with the context, and drew its object.
  assert.match(copy, /<div class="wd-meter__in">7 of 9<\/div>/, copy);
});

test('a directive that chooses between two templates draws its own with its context, or the other', async () => {
  const open = await copyOf(WHEN, 'TinyDoor', '<TinyDoor ready />');
  // Failed while the template was not read: neither was drawn.
  assert.match(open, /<p class="wd-door__in">Open now<\/p>/, open);
  assert.doesNotMatch(open, /Shut/, open);
  const shut = await copyOf(WHEN, 'TinyDoor', '<TinyDoor />');
  assert.match(shut, /<i class="wd-door__shut">Shut<\/i>/, shut);
  assert.doesNotMatch(shut, /Open/, shut);
});

test('a text that becomes a node is drawn as the node, and as the template once it is a text again', async (t) => {
  const node = await turnsOf(t, '<TinyTurns last={1} says={["one", <u>two</u>]} />');
  if (node === undefined) return;
  // Failed while the template was not read: the copy drew nothing there at any turn.
  assert.match(node, /<div class="wd-turns__in"><u>two<\/u><\/div>/, node);
  const text =
    (await turnsOf(t, '<TinyTurns last={2} says={["one", <u>two</u>, "three"]} />')) ?? '';
  assert.match(text, /<div class="wd-turns__in"><b class="wd-turns__said">three<\/b><\/div>/, text);
});

test('a context the directive writes on the view it holds is drawn, for a function given and for its own template', async (t) => {
  const given = await turnsOf(
    t,
    '<TinyTurns last={2} says={[({ $implicit }) => <u>{$implicit}</u>]} />',
  );
  if (given === undefined) return;
  // Failed while a view kept no context: its code had nothing to write on.
  assert.match(given, /<div class="wd-turns__in"><u>2<\/u><\/div>/, given);
  const own = (await turnsOf(t, '<TinyTurns last={1} says={["one", "two"]} />')) ?? '';
  assert.match(own, /<b class="wd-turns__said">two<\/b>/, own);
});
