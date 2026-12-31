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
    href: string | null = null;
    matches(): boolean {
      return this.href !== null;
    }
    closest(selector: string): PressTarget | null {
      return this.inner.closest(selector);
    }
    getAttribute(name: string): string | null {
      return name === 'href' ? this.href : this.inner.getAttribute(name);
    }
    parentElement = null;
  }
  standing({ window, Element: FakeElement }, () => {
    const posted: unknown[] = [];
    const catcher = catchLinked((press) => posted.push(press));
    catcher.set(['index:link']);
    assert.deepEqual(captured, [true]);
    const click = (target: Link, keys: Record<string, unknown> = {}) => {
      const event = {
        target,
        composedPath: () => [target, window],
        detail: 0,
        button: 0,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        ...keys,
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
    assert.deepEqual(posted, [{ id: 'index:link' }]);
    const plain = click(new Link('index:other'));
    assert.equal(plain.prevented, false);
    assert.equal(plain.stopped, false);
    assert.deepEqual(posted, [{ id: 'index:link' }]);

    // A link to an address is told by its `href`; the page's own handlers still hear the press.
    const to = (href: string) => Object.assign(new Link('index:other'), { href });
    const address = click(to('/orders/7'));
    assert.equal(address.prevented, true);
    assert.equal(address.stopped, false);
    assert.deepEqual(posted.at(-1), { href: '/orders/7' });
    for (const event of [
      click(to('//elsewhere.example')),
      click(to('https://elsewhere.example/')),
      click(to('mailto:a@elsewhere.example')),
      click(to('#top')),
      click(to('/a'), { ctrlKey: true }),
      click(to('/a'), { metaKey: true }),
      click(to('/a'), { shiftKey: true }),
      click(to('/a'), { button: 1 }),
    ]) {
      assert.equal(event.prevented, false);
    }
    assert.equal(posted.length, 2);

    // Of a link inside an open shadow root the window sees the host; the event's path holds it.
    const host = new Link('index:card');
    const inside = click(host, { composedPath: () => [to('/orders/8'), {}, host, window] });
    assert.equal(inside.prevented, true);
    assert.deepEqual(posted.at(-1), { href: '/orders/8' });

    // A linked element wins over the address of a link around it.
    click(Object.assign(new Link('index:link'), { href: '/a' }));
    assert.deepEqual(posted.at(-1), { id: 'index:link' });
  });
});

test('an address is not caught before the studio named the links, as in the editor', () => {
  const listeners: ((event: unknown) => void)[] = [];
  const window = {
    addEventListener: (_type: string, listener: (event: unknown) => void) =>
      listeners.push(listener),
  };
  class FakeElement {
    closest(selector: string) {
      return selector === '[data-ks]' ? null : { getAttribute: () => '/a' };
    }
  }
  standing({ window, Element: FakeElement }, () => {
    const posted: unknown[] = [];
    catchLinked((press) => posted.push(press));
    listeners[0]?.({ target: new FakeElement(), button: 0 });
    assert.deepEqual(posted, []);
  });
});
