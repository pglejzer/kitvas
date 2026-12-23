// The cloud over a fake page: when it opens and closes, what holds it, where it stands, and that a
// guest's words reach it as text.

import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { createCloud } from '../../../../client/studio/comments/cloud.ts';
import type { Menu } from '../../../../client/studio/comments/menu.ts';
import type { Frame } from '../../../../client/studio/frames.ts';
import type { CommentAct } from '../../../../src/shared/values/share.ts';
import { HOSTILE } from '../../../helpers/hostile-texts.ts';
import { byClass, comment, Fake } from '../../../helpers/studio/fake-comments-page.ts';
import { card, cloudPage, reads } from './on-page-fake.ts';

const element = { id: 'index:li', item: 2 };
const box = { x: 400, y: 400, width: 40, height: 20 };
const one = comment('c1', { element });

type Setup = {
  cloud: ReturnType<typeof createCloud>;
  root: Fake;
  frame: Frame;
  acts: CommentAct[];
  menu: { open: boolean };
  page: ReturnType<typeof cloudPage>;
};

function setup(run: (given: Setup) => void): void {
  const page = cloudPage();
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const menu = { open: false };
    const acts: CommentAct[] = [];
    const cloud = createCloud({
      host: false,
      act(act) {
        acts.push(act);
        return Promise.resolve(true);
      },
      menu: {
        root: new Fake('div', { activeElement: null }),
        open() {},
        close() {},
        opened: () => menu.open,
      } as unknown as Menu,
    });
    const root = cloud.root as unknown as Fake;
    Object.assign(root, { offsetWidth: 316, offsetHeight: 200 });
    page.body.append(root);
    cloud.show([one]);
    run({ cloud, root, frame: card(page, 'a1').frame, acts, menu, page });
  } finally {
    mock.timers.reset();
    page.restore();
  }
}

const at = (root: Fake) => [root.properties.get('left'), root.properties.get('top')];

const field = (root: Fake): Fake => {
  const found = byClass(root, 'comments-field').at(-1);
  assert.ok(found);
  return found;
};

function type(root: Fake, words: string): void {
  field(root).value = words;
  field(root).fire('input');
}

test('the cloud opens after the pointer rested on the numbers and survives crossing the gap', () => {
  setup(({ cloud, root, frame }) => {
    cloud.over(element, box, false, frame);
    mock.timers.tick(99);
    assert.equal(root.open, false);
    mock.timers.tick(1);
    assert.equal(root.open, true);
    cloud.off();
    mock.timers.tick(200);
    root.fire('pointerenter');
    mock.timers.tick(1000);
    assert.equal(root.open, true);
    root.fire('pointerleave');
    mock.timers.tick(250);
    assert.equal(root.open, false);
  });
});

test('a press opens at once and leaving keeps it, a press elsewhere closes it', () => {
  setup(({ cloud, root, frame, page }) => {
    cloud.over(element, box, true, frame);
    assert.equal(root.open, true);
    cloud.off();
    mock.timers.tick(1000);
    assert.equal(root.open, true);
    page.document.fire('pointerdown', { target: page.body });
    assert.equal(root.open, false);
  });
});

test('an element without open comments opens nothing', () => {
  setup(({ cloud, root, frame }) => {
    cloud.over({ id: 'index:li' }, box, true, frame);
    assert.equal(root.open, false);
  });
});

test('words in the form keep the cloud through leaving and a press elsewhere, not Esc', () => {
  setup(({ cloud, root, frame, page }) => {
    cloud.over(element, box, false, frame);
    mock.timers.tick(100);
    type(root, 'Half a thought');
    cloud.off();
    mock.timers.tick(1000);
    page.document.fire('pointerdown', { target: page.body });
    page.window.fire('blur');
    page.window.fire('resize');
    cloud.dismiss();
    assert.equal(root.open, true);
    page.window.fire('keydown', { key: 'Escape', target: page.body });
    assert.equal(root.open, false);
  });
});

test('an open menu keeps the cloud', () => {
  setup(({ cloud, root, frame, menu, page }) => {
    cloud.over(element, box, true, frame);
    menu.open = true;
    page.document.fire('pointerdown', { target: page.body });
    assert.equal(root.open, true);
  });
});

test('it stands above the numbers, or under them, and always inside the window', () => {
  setup(({ cloud, root, frame }) => {
    cloud.over(element, box, true, frame);
    assert.deepEqual(at(root), ['390px', '194px']);
    cloud.close();
    cloud.over(element, { ...box, x: 1270, y: 100 }, true, frame);
    assert.deepEqual(at(root), ['956px', '126px']);
  });
});

test('a cloud that grows leaves the edge next to the numbers where it was', () => {
  setup(({ cloud, root, frame, page }) => {
    cloud.over(element, box, true, frame);
    root.offsetHeight = 260;
    page.resized();
    assert.deepEqual(at(root), ['390px', '134px']);
  });
});

test('a cloud that outgrew the room above the numbers stands where it was once it shrinks', () => {
  setup(({ cloud, root, frame, page }) => {
    root.offsetHeight = 150;
    cloud.over(element, { ...box, y: 200 }, true, frame);
    assert.deepEqual(at(root), ['390px', '44px']);
    root.offsetHeight = 260;
    page.resized();
    assert.deepEqual(at(root), ['390px', '0px']);
    root.offsetHeight = 150;
    page.resized();
    assert.deepEqual(at(root), ['390px', '44px']);
  });
});

test('a sent comment brings the end of the list into view', () => {
  setup(({ cloud, root, frame }) => {
    cloud.over(element, box, true, frame);
    const list = byClass(root, 'comments-list')[0];
    assert.ok(list);
    Object.assign(list, { scrollHeight: 500 });
    type(root, 'Bigger');
    byClass(root, 'comments-form').at(-1)?.fire('submit');
    cloud.show([comment('c2', { element, mine: true, text: 'Bigger' }), one]);
    assert.equal(list.scrollTop, 500);
  });
});

test('the last comment marked as done closes the cloud', () => {
  setup(({ cloud, root, frame }) => {
    cloud.over(element, box, true, frame);
    cloud.show([comment('c1', { element, done: true })]);
    assert.equal(root.open, false);
  });
});

test('a cloud opened to write stands with no comment and sends one about its copy', () => {
  setup(({ cloud, root, acts }) => {
    cloud.write({ id: 'index:h1' }, { x: 50, y: 60 });
    cloud.show([]);
    assert.equal(root.open, true);
    assert.deepEqual(at(root), ['50px', '60px']);
    type(root, 'Bigger');
    byClass(root, 'comments-form').at(-1)?.fire('submit');
    assert.deepEqual(acts, [{ act: 'add', text: 'Bigger', element: { id: 'index:h1' } }]);
  });
});

test("a guest's hostile words reach the cloud as text alone", () => {
  setup(({ cloud, root, frame }) => {
    const list = Object.values(HOSTILE).map((text, index) =>
      comment(`h${index}`, { element, text, by: text }),
    );
    cloud.show(list);
    cloud.over(element, box, true, frame);
    for (const { text } of list) assert.ok(reads(root, text), text);
  });
});
