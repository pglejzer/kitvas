// What a frame tells of the person in front of it: nothing until asked, the pointer's place in the
// page's own pixels, and what a click picked while the page's own handlers hear nothing.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PeopleFrameBody } from '../../../../client/channel/people-protocol.ts';
import { createTelling, type Telling } from '../../../../client/frame/people/tell.ts';
import { standing } from '../fake-page.ts';

type Listener = (event: unknown) => void;

/** An element of the draft: `id` is its `data-ks`; `null` for one beside every marked element. */
class Target {
  id: string | null;
  box = { left: 0, top: 0, width: 100, height: 40 };
  constructor(id: string | null) {
    this.id = id;
  }
  getBoundingClientRect(): Target['box'] {
    return this.box;
  }
  closest(): Target | null {
    return this.id === null ? null : this;
  }
  getAttribute(): string | null {
    return this.id;
  }
}

type Run = {
  telling: Telling;
  posted: PeopleFrameBody[];
  listening(): number;
  fire(type: string, event?: Record<string, unknown>): { stopped: boolean; prevented: boolean };
};

function on(marked: Target[], run: (page: Run) => void): void {
  let listeners: [string, Listener][] = [];
  const window = {
    addEventListener: (type: string, listener: Listener, options?: { capture: boolean }) => {
      // The right click comes after whoever may take it; the rest before the page's handlers.
      assert.equal(options?.capture, type === 'contextmenu' ? undefined : true);
      listeners.push([type, listener]);
    },
    removeEventListener: (type: string, listener: Listener) => {
      listeners = listeners.filter(([at, one]) => at !== type || one !== listener);
    },
  };
  const document = { querySelectorAll: () => marked };
  standing({ window, document, Element: Target, scrollX: 10, scrollY: 500 }, () => {
    const posted: PeopleFrameBody[] = [];
    run({
      telling: createTelling((body) => posted.push(body)),
      posted,
      listening: () => listeners.length,
      fire(type, event = {}) {
        const sent = {
          type,
          stopped: false,
          prevented: false,
          stopPropagation() {
            this.stopped = true;
          },
          preventDefault() {
            this.prevented = true;
          },
          ...event,
        };
        for (const [at, listener] of listeners) if (at === type) listener(sent);
        return sent;
      },
    });
  });
}

const mouse = { pointerType: 'mouse', clientX: 3.4, clientY: 7.6 };
const finger = { ...mouse, pointerType: 'touch' };

test('nothing listens without a watch, and a watch of neither takes the listeners off', () => {
  on([], (page) => {
    assert.equal(page.listening(), 0);
    page.telling.watch(true, true);
    assert.ok(page.listening() > 0);
    page.telling.watch(false, false);
    assert.equal(page.listening(), 0);
  });
});

test('a place is told with the scroll counted in and rounded, and leaving tells none', () => {
  on([], (page) => {
    page.telling.watch(true, false);
    page.fire('pointermove', mouse);
    page.fire('pointerout', { ...mouse, relatedTarget: {} });
    page.fire('pointerout', { ...mouse, relatedTarget: null });
    assert.deepEqual(page.posted, [
      { type: 'point', at: { x: 13, y: 508 }, over: null, tap: false },
      { type: 'point', at: null, over: null, tap: false },
    ]);
  });
});

test('a pointer over an element says where in it, as shares of its box cut to 0 to 1', () => {
  const copies = [new Target('index:li'), new Target('index:li')];
  const second = copies[1] as Target;
  second.box = { left: 1, top: 2, width: 7, height: 4 };
  on(copies, (page) => {
    page.telling.watch(true, false);
    page.fire('pointermove', { ...mouse, target: second });
    assert.deepEqual(page.posted[0], {
      type: 'point',
      at: { x: 13, y: 508 },
      over: { id: 'index:li', item: 1, x: 0.343, y: 1 },
      tap: false,
    });
  });
});

test('an element without a size and a place beside every element have none', () => {
  const flat = new Target('index:li');
  flat.box = { left: 0, top: 0, width: 0, height: 40 };
  on([flat], (page) => {
    page.telling.watch(true, false);
    page.fire('pointermove', { ...mouse, target: flat });
    page.fire('pointermove', { ...mouse, target: new Target(null) });
    assert.deepEqual(
      page.posted.map((body) => body.type === 'point' && body.over),
      [null, null],
    );
  });
});

test("a finger's move tells nothing, and its click tells a tap", () => {
  on([], (page) => {
    page.telling.watch(true, false);
    page.fire('pointerdown', finger);
    page.fire('pointermove', finger);
    page.fire('pointerout', { ...finger, relatedTarget: null });
    assert.deepEqual(page.posted, []);
    const click = page.fire('click', { ...finger, detail: 1 });
    assert.deepEqual(page.posted, [
      { type: 'point', at: { x: 13, y: 508 }, over: null, tap: true },
    ]);
    assert.equal(click.prevented, false);
  });
});

test('a click by a key after a touch tells no tap', () => {
  on([], (page) => {
    page.telling.watch(true, false);
    page.fire('pointerdown', finger);
    page.fire('click', { clientX: 0, clientY: 0, detail: 0 });
    assert.deepEqual(page.posted, []);
  });
});

test("a press on a button of the draft picks it and runs nothing of the page's", () => {
  const copies = [1, 2, 3].map(() => new Target('index:li/button'));
  on(copies, (page) => {
    page.telling.watch(false, true);
    const down = page.fire('pointerdown', { target: copies[2] });
    assert.deepEqual([down.stopped, down.prevented], [true, false]);
    const press = page.fire('mousedown', { target: copies[2] });
    const click = page.fire('click', { target: copies[2] });
    assert.deepEqual([press.stopped, press.prevented], [true, true]);
    assert.deepEqual([click.stopped, click.prevented], [true, true]);
    assert.deepEqual(page.posted, [{ type: 'taken', element: { id: 'index:li/button', item: 2 } }]);
  });
});

test('a right click on a copy asks about that copy and keeps the browser menu away', () => {
  const copies = [1, 2, 3].map(() => new Target('index:li/button'));
  on(copies, (page) => {
    page.telling.watch(true, false);
    const click = page.fire('contextmenu', { ...mouse, target: copies[2] });
    assert.equal(click.prevented, true);
    assert.deepEqual(page.posted, [
      { type: 'asked', element: { id: 'index:li/button', item: 2 }, at: { x: 3, y: 8 } },
    ]);
  });
});

test('a right click already taken, or beside every element, asks nothing', () => {
  const copies = [new Target('index:li')];
  on(copies, (page) => {
    page.telling.watch(true, false);
    page.fire('contextmenu', { ...mouse, target: copies[0], defaultPrevented: true });
    const beside = page.fire('contextmenu', { ...mouse, target: new Target(null) });
    assert.equal(beside.prevented, false);
    assert.deepEqual(page.posted, []);
    page.telling.watch(false, false);
    page.fire('contextmenu', { ...mouse, target: copies[0] });
    assert.deepEqual(page.posted, []);
  });
});

test('a click beside every element picks nothing', () => {
  on([], (page) => {
    page.telling.watch(false, true);
    page.fire('click', { target: new Target(null) });
    assert.deepEqual(page.posted, [{ type: 'taken', element: null }]);
  });
});
