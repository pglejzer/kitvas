// What a class on an element opens from code, in the copy, in a real page: a trigger given a menu by
// its element makes a view of the template the menu's class keeps, and the menu's panel shows in the
// pane the base's code puts it in; an item pressed there tells the menu it stands in, the trigger
// closes it, and the person's page hears what was chosen. The same with both in a copy's own view.
// Nothing of it is drawn at rest. Needs Chrome, Edge or Chromium and skips when none starts. The
// packages are invented (`fixtures/opened-by-class.ts`).

import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { Compiled } from '../../../../../src/compile/domain/back/describe.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { MENUS_IR } from '../../../fixtures/opened-by-class.ts';
import { type Press, pressed as pressedIn } from '../../../helpers/pressed.ts';

/** A person's page: the menu's element is kept as it is drawn, and given to the trigger. */
const PAGE = `import { useState } from 'react';
import { TinyMenu } from './TinyMenu';
import { TinyMenuItem } from './TinyMenuItem';
import { TinyMenuTrigger } from './TinyMenuTrigger';

export function MenuPage() {
  const [menu, setMenu] = useState(null);
  const [picked, setPicked] = useState('None');
  return (
    <>
      <TinyMenuTrigger tag="button" menu={menu} onPicked={(label) => setPicked(label)}>Menu</TinyMenuTrigger>
      <TinyMenu ref={setMenu}>
        <TinyMenuItem label="One">One</TinyMenuItem>
        <TinyMenuItem label="Two">Two</TinyMenuItem>
      </TinyMenu>
      <output>{picked}</output>
    </>
  );
}
`;

const compiled = describeIr(MENUS_IR, noValues);
const MENUS: Compiled = {
  ...compiled,
  files: [...compiled.files, { path: 'components/MenuPage.tsx', text: PAGE }],
};

const pressed = (t: TestContext, name: string, presses: Press[]) =>
  pressedIn(t, MENUS, name, `<${name} />`, presses);

test('a menu given to its trigger by its element shows its panel in the pane on a press, and leaves on the next', async (t) => {
  const rest = await pressed(t, 'MenuPage', []);
  if (rest === undefined) return;
  assert.match(rest, /<wd-menu[^>]*><\/wd-menu><output>None<\/output><\/div>$/, rest);
  assert.doesNotMatch(rest, /wd-pane|wd-menu__panel|One/, rest);
  const open = (await pressed(t, 'MenuPage', ['button'])) ?? '';
  // Failed while a view made in the place of a class on an element had no node: the press threw.
  assert.match(open, /<\/output><div class="wd-pane"><!----><ul [^>]*class="wd-menu__panel"/, open);
  assert.match(open, /<wd-menu-item[^>]*>One<\/wd-menu-item><wd-menu-item[^>]*>Two<\/w/, open);
  // Failed while the menu's list kept the items drawn off the page beside those in the panel: 4.
  assert.match(open, /<ul [^>]*data-count="2"/, open);
  assert.match(open, /<button[^>]*data-open="true"/, open);
  const shut = (await pressed(t, 'MenuPage', ['button', 'button'])) ?? '';
  assert.doesNotMatch(shut, /wd-pane|wd-menu__panel|One/, shut);
  const again = (await pressed(t, 'MenuPage', ['button', 'button', 'button'])) ?? '';
  assert.match(again, /<ul [^>]*data-count="2"/, again);
});

test('an item pressed in the open menu reaches its menu, the trigger and the page, and the menu closes', async (t) => {
  const picked = await pressed(t, 'MenuPage', ['button', 'wd-menu-item:last-child']);
  if (picked === undefined) return;
  // Failed while a press opened no menu: there was no item to press.
  assert.match(picked, /<output>Two<\/output>/, picked);
  assert.doesNotMatch(picked, /wd-pane|wd-menu__panel/, picked);
});

test('a trigger and its menu in a copy of their own open and close the same way', async (t) => {
  const rest = await pressed(t, 'TinyBar', []);
  if (rest === undefined) return;
  assert.doesNotMatch(rest, /wd-pane|Three/, rest);
  const open = (await pressed(t, 'TinyBar', ['.wd-bar__button'])) ?? '';
  // Failed while nothing drew the views of a directive the copy's view makes on an element.
  assert.match(open, /<div class="wd-pane"><!----><ul [^>]*class="wd-menu__panel"/, open);
  assert.match(open, /<wd-menu-item[^>]*>Three<\/wd-menu-item>/, open);
  const picked = (await pressed(t, 'TinyBar', ['.wd-bar__button', 'wd-menu-item'])) ?? '';
  assert.match(picked, /<b class="wd-bar__title">Three<\/b>/, picked);
  assert.doesNotMatch(picked, /wd-pane/, picked);
});

test('the view of a part its trigger opens draws its panel by one function, opened or by its template', () => {
  const view = compiled.files.find((file) => file.path === 'components/TinyMenu.tsx')?.text ?? '';
  assert.match(
    view,
    /^ {2}const \$panel = \(rest: HTMLAttributes<HTMLElement>, className\?: string\) => el\("ul", /m,
  );
  assert.match(view, /^ {2}if \(open\) return asOpened\(\$made, \$panel\(rest, className\)\);$/m);
  assert.match(view, /, false, \(\) => \$panel\(\{\}\)\);$/m);
  // A component nothing opens keeps the view it had.
  const item = compiled.files.find((file) => file.path === 'components/TinyMenuItem.tsx')?.text;
  assert.doesNotMatch(item ?? '', /\$panel/);
});
