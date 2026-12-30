import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keepPage, leadsOut, type Pressed } from '../../../../client/frame/page/links.ts';
import { standing } from '../fake-page.ts';

const PAGE =
  'http://kitvas.localhost:5174/f/key/shop/v1/html/index.html?state=filled&live=2#kitvas=abc&studio=5173';

/** An element: a link with this `href`, or no link (`null`). */
class Part implements Pressed {
  href: string | null;

  constructor(href: string | null) {
    this.href = href;
  }

  matches(): boolean {
    return this.href !== null;
  }

  getAttribute(): string | null {
    return this.href;
  }
}

/** The path of a press on an element inside a link with `href`, or inside no link (`null`). */
const inLink = (href: string | null): Pressed[] => [new Part(null), new Part(href)];

test('a link to another page leads out of the prototype', () => {
  for (const href of [
    '/customers',
    'plans',
    '../reports/index.html',
    '?tab=2',
    'https://example.com/',
    'mailto:maya@example.com',
  ]) {
    assert.equal(leadsOut(inLink(href), PAGE), true, href);
  }
});

test('a link to a place on the same page does not', () => {
  for (const href of ['#accounts', '#', '', PAGE, PAGE.replace(/#.*$/, '#top')]) {
    assert.equal(leadsOut(inLink(href), PAGE), false, href);
  }
});

test('a press outside a link, or on an address that cannot be read, leads nowhere', () => {
  assert.equal(leadsOut(inLink(null), PAGE), false);
  assert.equal(leadsOut(inLink('http://['), PAGE), false);
});

test('the nearest link on the path of the press counts', () => {
  assert.equal(leadsOut([...inLink('#accounts'), ...inLink('/customers')], PAGE), false);
  assert.equal(leadsOut([...inLink('/customers'), ...inLink('#accounts')], PAGE), true);
});

test('the frame keeps its page on a press on a link inside an open shadow root', () => {
  const listeners: ((event: unknown) => void)[] = [];
  const captured: boolean[] = [];
  const document = {
    addEventListener: (_type: string, listener: (event: unknown) => void, capture: boolean) => {
      listeners.push(listener);
      captured.push(capture);
    },
  };
  standing({ document, Element: Part, location: { href: PAGE } }, () => {
    keepPage();
    assert.deepEqual(captured, [true]);
    // Outside the shadow root the pressed element is its host; the root itself is no element.
    const isPrevented = (href: string): boolean => {
      const host = new Part(null);
      let prevented = false;
      listeners[0]?.({
        target: host,
        composedPath: () => [new Part(href), {}, host, document],
        preventDefault: () => {
          prevented = true;
        },
      });
      return prevented;
    };
    assert.equal(isPrevented('/customers'), true);
    assert.equal(isPrevented('#accounts'), false);
  });
});
