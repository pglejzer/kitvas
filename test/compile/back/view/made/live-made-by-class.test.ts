// What a class makes of the package's own components from code, in the copy, in a real page: a tip
// made in the place of an element while the pointer is over it, with what the code writes on its
// instance and the input it sets; and a box a service of the root makes in no place, with the data
// its injector gives, written in by the code that made it at once. Nothing of either is drawn at
// rest. Needs Chrome, Edge or Chromium and skips when none starts. The packages are invented
// (`fixtures/made-by-class.ts`).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Compiled } from '../../../../../src/compile/domain/back/describe.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { MADE_IR } from '../../../fixtures/made-by-class.ts';
import { type Press, pressed } from '../../../helpers/pressed.ts';

/** A person's page: a button opens the dialog, and shuts it. */
const PAGE = `import { useState } from 'react';
import { TinyDialog } from './TinyDialog';

export function DialogPage() {
  const [shown, setShown] = useState(false);
  return (
    <>
      <button onClick={() => setShown(!shown)}>Delete</button>
      <TinyDialog shown={shown} title="Delete it" />
    </>
  );
}
`;

const compiled = describeIr(MADE_IR, noValues);
const MADE: Compiled = {
  ...compiled,
  files: [...compiled.files, { path: 'components/DialogPage.tsx', text: PAGE }],
};

test('a tip a directive makes from code shows over its element with its input, and leaves with the pointer', async (t) => {
  const code = '<TinyTipFor tag="button" tip="Saved">Save</TinyTipFor>';
  const tip = (presses: Press[]) => pressed(t, MADE, 'TinyTipFor', code, presses);
  const rest = await tip([]);
  if (rest === undefined) return;
  assert.doesNotMatch(rest, /wd-pane|wd-tip__text/, rest);
  const over = (await tip([['button', 'mouseenter']])) ?? '';
  // Failed while a place made no component: the pane stayed empty and the listener threw.
  assert.match(over, /<div class="wd-pane"><wd-tip[^>]*><span [^>]*>below Saved<\/span>/, over);
  const left = await tip([
    ['button', 'mouseenter'],
    ['button', 'mouseleave'],
  ]);
  assert.doesNotMatch(left ?? '', /wd-pane|wd-tip__text/);
});

test('a tip that shows as its element leaves the page leaves with it', async (t) => {
  const over: Press[] = [['button', 'mouseenter']];
  const notice = (presses: Press[]) => pressed(t, MADE, 'TinyNotice', '<TinyNotice />', presses);
  const shown = await notice(over);
  if (shown === undefined) return;
  assert.match(shown, /wd-tip__text[^>]*>below Read</, shown);
  // Failed while only the directive's own hooks ran: no pointer leaves a button that is gone, so
  // the tip stood on the page for good.
  assert.doesNotMatch((await notice([...over, 'button'])) ?? '', /wd-tip__text|<button/);
});

test('a box a service makes from code has the data of the injector it is handed, and what the code writes in it at once', async (t) => {
  const page = (presses: Press[]) => pressed(t, MADE, 'DialogPage', '<DialogPage />', presses);
  const rest = await page([]);
  if (rest === undefined) return;
  assert.doesNotMatch(rest, /wd-pane|wd-box/, rest);
  const open = (await page(['button'])) ?? '';
  // Failed while the framework's own maker gave an empty object: the dialog's hook threw.
  assert.match(open, /<div class="wd-pane"><wd-box[^>]*><b [^>]*>Delete it<\/b>/, open);
  assert.match(open, /<div [^>]*class="wd-box__body"[^>]*>Sure\?<\/div>/, open);
  const shut = await page(['button', 'button']);
  assert.doesNotMatch(shut ?? '', /wd-pane|wd-box/);
});

test('a copy hands the runtime only the copies its own code can make', () => {
  const text = (name: string) =>
    compiled.files.find((file) => file.path === `components/${name}.tsx`)?.text ?? '';
  assert.match(text('TinyTipFor'), /^makes\(\(\) => \[\[TinyTip, "wd-tip"\]\]\);$/m);
  assert.match(text('TinyDialog'), /^makes\(\(\) => \[\[TinyBox, "wd-box"\]\]\);$/m);
  assert.doesNotMatch(text('TinyTip') + text('TinyBox'), /\bmakes\b/);
});

// Failed while its one example stood on a plain element: no person opens a tip there, so a judge
// that goes over the controls never saw it open.
test('a directive that names no tag and whose class makes a component is shown on a button too, one that names its tag on that alone', () => {
  const shown = (name: string) =>
    compiled.components
      .find((one) => one.name === name)
      ?.examples.map(({ title, code, mount }) => [title, code, mount.markup]);
  assert.deepEqual(shown('TinyTipFor')?.[1], [
    'tag: button',
    '<TinyTipFor tag="button">Tiny tip for</TinyTipFor>',
    '<button wdTipFor data-kv-scope="TinyTipFor">Tiny tip for</button>',
  ]);
  assert.deepEqual(
    shown('TinyNotice')?.map(([title]) => title),
    ['At rest'],
  );
});
