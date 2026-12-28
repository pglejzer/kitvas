// A property bound to a value that holds nothing, in a real page: the source still sets it, and the
// element keeps what it turns that into. A text property shows "undefined", a tab order of nothing
// is 0 (the element takes focus), and a switch of nothing stays off. Needs Chrome, Edge or Chromium; skips when none starts. The component is invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../checks/adapters/site.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import {
  component,
  componentOf,
  element,
  input,
  irOf,
  noValues,
  prop,
  property,
} from '../../fixtures/ir.ts';
import { drawLive, stopDrawing } from '../../helpers/parity.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

let session: BrowserSession | undefined;
after(async () => {
  await session?.close();
  await stopDrawing();
});

/** The browser, once; undefined (the test skipped) when this machine has none. */
async function opened(t: TestContext): Promise<BrowserSession | undefined> {
  try {
    session ??= await browser.open();
    return session;
  } catch (error) {
    if (error instanceof KitvasError && error.code === 'BROWSER_MISSING') {
      t.skip(NO_BROWSER);
      return undefined;
    }
    throw error;
  }
}

const FIELD = component('Field', {
  host: { classes: ['wd-field'], bound: [property('tabindex', prop('order'))] },
  props: [
    input('hint', 'unknown'),
    input('order', 'unknown'),
    input('aim', 'unknown'),
    input('off', 'unknown'),
  ],
  template: [
    element('input', 'wd-field-box', [], {
      attributes: { type: 'text' },
      bound: [property('placeholder', prop('hint')), property('disabled', prop('off'))],
    }),
    element('a', 'wd-field-link', [], { bound: [property('target', prop('aim'))] }),
  ],
});

test('a property bound to nothing holds what the element turns it into, as the source sets it', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOf([FIELD]), noValues);
  const [first] = componentOf(compiled, 'Field').examples;
  assert.ok(first, 'Field has an example');
  const markup = await drawLive(page, compiled, 'Field', { ...first, code: '<Field />' });
  // Failed while a bound value that holds nothing was left out: the field showed no placeholder
  // where the package's shows "undefined", the link had no target, and the host took no focus where
  // the package's has a tab order of 0.
  assert.match(markup, /<input[^>]*\splaceholder="undefined"/, markup);
  assert.match(markup, /<a[^>]*\starget="undefined"/, markup);
  assert.match(markup, /<div[^>]*\stabindex="0"/, markup);
  // A switch of nothing stays off.
  assert.doesNotMatch(markup, /\sdisabled/, markup);
});

const PICK = component('Pick', {
  props: [input('on', 'unknown')],
  template: [
    element('input', 'wd-pick-box', [], {
      attributes: { type: 'radio' },
      bound: [property('checked', prop('on'))],
    }),
  ],
});

// Failed while a checked state that holds nothing was left out: React left the field to the page
// (a press ticked it), and reported an error once its class gave it a state.
test('a checked state bound to nothing is off, and the view keeps holding it', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOf([PICK]), noValues);
  const [first] = componentOf(compiled, 'Pick').examples;
  assert.ok(first, 'Pick has an example');
  const press =
    '(box) => { setTimeout(() => { const field = box.querySelector("input"); field.click(); box.title = String(field.checked); }, 100); }';
  const code = `<div ref={${press}}><Pick /></div>`;
  const markup = await drawLive(page, compiled, 'Pick', { ...first, code });
  assert.match(markup, /^<div title="false">/, markup);
});

const CELL = component('Cell', {
  props: [input('span', 'unknown')],
  template: [element('td', 'wd-cell-in', [], { bound: [property('colSpan', prop('span'))] })],
});

// Failed while a number that is not one was written as it came: React refused NaN for the tab
// order, where the page's property turns it into 0, and the copy drew nothing.
test('a numeric property bound to NaN holds the property default, as the element turns it', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const field = describeIr(irOf([FIELD]), noValues);
  const [first] = componentOf(field, 'Field').examples;
  assert.ok(first, 'Field has an example');
  const order = await drawLive(page, field, 'Field', { ...first, code: '<Field order={NaN} />' });
  assert.match(order, /<div[^>]*\stabindex="0"/, order);
  const cell = describeIr(irOf([CELL]), noValues);
  const [second] = componentOf(cell, 'Cell').examples;
  assert.ok(second, 'Cell has an example');
  const span = await drawLive(page, cell, 'Cell', { ...second, code: '<Cell span={NaN} />' });
  assert.match(span, /<td[^>]*\scolspan="\d+"/, span);
});

const SIZED = component('Sized', {
  props: [input('wide', 'unknown')],
  template: [element('input', 'wd-sized-in', [], { bound: [property('size', prop('wide'))] })],
});

// Failed while the element's refusal was thrown on: a field takes no size of 0, which nothing is
// turned into, and the copy drew nothing.
test('a property whose element refuses nothing leaves the attribute out', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOf([SIZED]), noValues);
  const [first] = componentOf(compiled, 'Sized').examples;
  assert.ok(first, 'Sized has an example');
  const bare = await drawLive(page, compiled, 'Sized', { ...first, code: '<Sized />' });
  assert.match(bare, /<input/, bare);
  assert.doesNotMatch(bare, /\ssize=/, bare);
  const given = await drawLive(page, compiled, 'Sized', { ...first, code: '<Sized wide={12} />' });
  assert.match(given, /<input[^>]*\ssize="12"/, given);
});

const STYLED = component('Styled', {
  template: [
    element('p', 'wd-styled-in', [], {
      attributes: { style: 'padding: 0; border-top-width: 3px;' },
    }),
  ],
});

// Failed while the text reached React as it was: React takes no text for a style and drew nothing.
test('a style the template writes as text is drawn as its declarations', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOf([STYLED]), noValues);
  const [first] = componentOf(compiled, 'Styled').examples;
  assert.ok(first, 'Styled has an example');
  const markup = await drawLive(page, compiled, 'Styled', { ...first, code: '<Styled />' });
  assert.match(markup, /<p[^>]*\sstyle="padding: 0(px)?; border-top-width: 3px;"/, markup);
});
