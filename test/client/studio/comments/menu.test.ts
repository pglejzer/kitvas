// The comments' menu: its groups and icons, where it opens, the keys and what closes it.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { createMenu } from '../../../../client/studio/comments/menu.ts';
import { all, byClass, Fake, fakePage } from '../../../helpers/studio/fake-comments-page.ts';

let page = fakePage();
page.restore();
beforeEach(() => {
  page = fakePage();
});
afterEach(() => page.restore());

function setup() {
  const menu = createMenu();
  const root = menu.root as unknown as Fake;
  root.offsetWidth = 200;
  root.offsetHeight = 100;
  const items = () => byClass(root, 'k-menu-item');
  const words = () => items().map((item) => all(item).at(-1)?.textContent);
  const place = () => [root.properties.get('left'), root.properties.get('top')];
  return { menu, root, items, words, place };
}

const nothing = (): void => {};

test('a line stands between two groups, an empty group is left out and the first item is focused', () => {
  const { menu, root, items, words } = setup();
  menu.open(
    { x: 10, y: 10 },
    [{ label: 'one', run: nothing }],
    [],
    [{ label: 'two', run: nothing }],
  );
  assert.deepEqual(words(), ['one', 'two']);
  assert.equal(byClass(root, 'k-menu-sep').length, 1);
  assert.equal(page.document.activeElement, items()[0]);
  assert.equal(menu.opened(), true);
});

test('with an icon on one item the others keep its room', () => {
  const { menu, root } = setup();
  menu.open(
    { x: 0, y: 0 },
    [{ label: 'one', icon: 'close', run: nothing }],
    [{ label: 'two', run: nothing }],
  );
  assert.equal(byClass(root, 'comments-menu-gap').length, 1);
  menu.open({ x: 0, y: 0 }, [{ label: 'two', run: nothing }]);
  assert.equal(byClass(root, 'comments-menu-gap').length, 0);
});

test('at a place its corner is there, kept on the screen', () => {
  const { menu, place } = setup();
  const one = [{ label: 'one', run: nothing }];
  menu.open({ x: 30, y: 40 }, one);
  assert.deepEqual(place(), ['30px', '40px']);
  menu.open({ x: 1270, y: 790 }, one);
  assert.deepEqual(place(), ['1080px', '700px']);
});

test('by a button it opens under it, and above it where there is no room below', () => {
  const { menu, place } = setup();
  const button = new Fake('button', page.document);
  const by = button as unknown as HTMLElement;
  const one = [{ label: 'one', run: nothing }];
  button.at = { top: 100, bottom: 124, right: 500 };
  menu.open(by, one);
  assert.deepEqual(place(), ['300px', '128px']);
  button.at = { top: 750, bottom: 774, right: 500 };
  menu.open(by, one);
  assert.deepEqual(place(), ['300px', '646px']);
});

test('the arrows, Home and End move among the items', () => {
  const { menu, root, items } = setup();
  menu.open(
    { x: 0, y: 0 },
    ['a', 'b', 'c'].map((label) => ({ label, run: nothing })),
  );
  const press = (key: string) => root.fire('keydown', { key });
  const at = () => items().indexOf(page.document.activeElement as Fake);
  press('ArrowUp');
  assert.equal(at(), 2);
  press('ArrowDown');
  assert.equal(at(), 0);
  press('End');
  assert.equal(at(), 2);
  press('Home');
  assert.equal(at(), 0);
});

test('a chosen item closes the menu and runs, and the window losing the focus closes it', () => {
  const { menu, items } = setup();
  let ran = 0;
  const one = [{ label: 'one', run: () => void ran++ }];
  menu.open({ x: 0, y: 0 }, one);
  items()[0]?.fire('click');
  assert.equal(ran, 1);
  assert.equal(menu.opened(), false);
  menu.open({ x: 0, y: 0 }, one);
  page.window.fire('blur');
  assert.equal(menu.opened(), false);
});
