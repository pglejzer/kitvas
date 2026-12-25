// A template a directive hands on to be shown somewhere else in the page, in the copy, in a real page:
// nothing of it is drawn at rest; a press shows it in the pane the base's code puts it in, outside
// the copy, and the next press takes it off; what is pressed in it reaches the component and its
// callback, and what changes meanwhile is drawn there. Needs Chrome, Edge or Chromium and skips when
// none starts. The packages are invented (`fixtures/elsewhere.ts`).

import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { PICKS_IR } from '../../../fixtures/elsewhere.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { pressed as pressedIn } from '../../../helpers/pressed.ts';

const PICKS = describeIr(PICKS_IR, noValues);

const PICK = '<TinyPick items={["One", "Two"]} />';
const BUTTON = '.wd-pick__button';
const SECOND = '.wd-pick__item:last-child';

const pressed = (t: TestContext, name: string, code: string, presses: string[]) =>
  pressedIn(t, PICKS, name, code, presses);

test('a list shown elsewhere is not drawn at rest, shows in its pane on a press, and leaves on the next', async (t) => {
  const rest = await pressed(t, 'TinyPick', PICK, []);
  if (rest === undefined) return;
  assert.match(rest, /<button[^>]*>Pick<\/button><\/wd-pick>/, rest);
  assert.doesNotMatch(rest, /wd-pane|wd-pick__list/, rest);
  const open = (await pressed(t, 'TinyPick', PICK, [BUTTON])) ?? '';
  // Failed while the template was read as nothing: a press showed nothing. The list stands in the
  // pane, outside the copy, with the class the directive beside gave the pane.
  assert.match(
    open,
    /<\/wd-pick><div class="wd-pane wd-pane--placed"><!----><ul class="wd-pick__list"/,
    open,
  );
  assert.match(
    open,
    /<li class="wd-pick__item">One<\/li><li class="wd-pick__item">Two<\/li>/,
    open,
  );
  // Failed while a view query's `read` was not kept: it gave the directive, which is no element.
  assert.match(open, /data-by="wd-pick__button"/, open);
  const shut = (await pressed(t, 'TinyPick', PICK, [BUTTON, BUTTON])) ?? '';
  assert.doesNotMatch(shut, /wd-pane|wd-pick__list/, shut);
});

test('an item pressed in it reaches the component and its callback, and the open list draws the change', async (t) => {
  const code =
    '<TinyPick items={["One", "Two"]} onPicked={(one) => document.body.setAttribute("data-picked", one)} />';
  const heard =
    '<i className="wd-heard" onClick={(event) => { event.currentTarget.textContent = document.body.getAttribute("data-picked"); }} />';
  const open = await pressed(t, 'TinyPick', `${heard}${code}`, [BUTTON, SECOND, '.wd-heard']);
  if (open === undefined) return;
  // Failed while a press showed no list: there was no item to press.
  assert.match(open, /<i class="wd-heard">Two<\/i>/, open);
  assert.match(open, /<li class="wd-pick__chosen">Two<\/li>/, open);
});

test('a component whose whole template is shown elsewhere shows it once opened, and a press in it is no press on the component', async (t) => {
  const code = '<TinyBubble title="Hello" />';
  const rest = await pressed(t, 'TinyBubble', code, []);
  if (rest === undefined) return;
  // Failed while the component was not compiled.
  assert.match(rest, /<wd-bubble[^>]*><\/wd-bubble>/, rest);
  assert.doesNotMatch(rest, /Hello/, rest);
  const shown = /<div class="wd-pane wd-pane--bubble"><!----><b class="wd-bubble__text">Hello<\/b>/;
  const open = (await pressed(t, 'TinyBubble', code, ['wd-bubble'])) ?? '';
  // Failed while its class found nothing by the name the template gives the directive.
  assert.match(open, shown, open);
  // Failed while a press bubbled from there to the component as React draws it: the press shut it.
  const kept = (await pressed(t, 'TinyBubble', code, ['wd-bubble', '.wd-bubble__text'])) ?? '';
  assert.match(kept, shown, kept);
});
