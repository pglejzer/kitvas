import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catchLinked, linkedPress, type PressTarget } from '../../../../client/frame/page/press.ts';
import { standing } from '../fake-page.ts';

/** An element stand-in: `id` is its `data-ks` (`null`: unmarked); it has a parent. */
class Stand implements PressTarget {
  id: string | null;
  parentElement: Stand | null;
  detail = 0;
  stopped = false;
  prevented = false;

  constructor(id: string | null, parentElement: Stand | null = null) {
    this.id = id;
    this.parentElement = parentElement;
  }

  closest(selector: string): Stand | null {
    if (selector !== '[data-ks]') return null;
    return this.id === null ? (this.parentElement?.closest(selector) ?? null) : this;
  }

  getAttribute(name: string): string | null {
    return name === 'data-ks' ? this.id : null;
  }
}

const linked = new Set(['index:button']);

test('linkedPress finds the linked ancestor of a pressed child', () => {
  const button = new Stand('index:button', new Stand('index:main'));
  const icon = new Stand('index:button/svg', button);
  const label = new Stand(null, new Stand(null, button));
  assert.equal(linkedPress(button, linked), 'index:button');
  assert.equal(linkedPress(icon, linked), 'index:button');
  assert.equal(linkedPress(label, linked), 'index:button');
});

test('linkedPress answers null outside a linked element', () => {
  const other = new Stand('index:main');
  assert.equal(linkedPress(other, linked), null);
  assert.equal(linkedPress(new Stand(null, other), linked), null);
  assert.equal(linkedPress(new Stand(null), linked), null);
  assert.equal(linkedPress(null, linked), null);
});

test("the catch stops a keyboard click and a link's own navigation", () => {
  class FakeElement {}
  const listeners: ((event: unknown) => void)[] = [];
  const captured: boolean[] = [];
  const window = {
    addEventListener: (type: string, listener: (event: unknown) => void, capture: boolean) => {
      if (type === 'click') {
        listeners.push(listener);
        captured.push(capture);
      }
    },
  };
  // A stand-in that `instanceof Element` accepts.
  class Link extends FakeElement implements PressTarget {
    inner: Stand;
    constructor(id: string | null) {
      super();
      this.inner = new Stand(id);
    }
    closest(selector: string): PressTarget | null {
      return this.inner.closest(selector);
    }
    getAttribute(name: string): string | null {
      return this.inner.getAttribute(name);
    }
    parentElement = null;
  }
  standing({ window, Element: FakeElement }, () => {
    const posted: string[] = [];
    const catcher = catchLinked((id) => posted.push(id));
    catcher.set(['index:link']);
    assert.deepEqual(captured, [true]);
    const click = (target: Link) => {
      const event = {
        target,
        detail: 0,
        prevented: false,
        stopped: false,
        preventDefault() {
          this.prevented = true;
        },
        stopPropagation() {
          this.stopped = true;
        },
      };
      listeners[0]?.(event);
      return event;
    };
    const linkedEvent = click(new Link('index:link'));
    assert.equal(linkedEvent.prevented, true);
    assert.equal(linkedEvent.stopped, true);
    assert.deepEqual(posted, ['index:link']);
    const plain = click(new Link('index:other'));
    assert.equal(plain.prevented, false);
    assert.equal(plain.stopped, false);
    assert.deepEqual(posted, ['index:link']);
  });
});
