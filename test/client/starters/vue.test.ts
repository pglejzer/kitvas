// Which elements of the page are an example's, as the starter of a Vue package reads them. Node has
// no page, so each element here is only what the rule asks of one.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { besideOf, movedIn } from '../../../client/starters/vue-markup.ts';

type Shape = { tag?: string; size?: number; children?: Element[]; gone?: true };

const element = ({ tag = 'DIV', size = 0, children = [], gone }: Shape = {}): Element =>
  ({
    tagName: tag,
    children,
    isConnected: gone === undefined,
    querySelectorAll: () => children,
    getBoundingClientRect: () => ({ width: size, height: size }),
  }) as unknown as Element;

test('what stands beside the host is all a package put in the body, but no script or sheet', () => {
  const host = element();
  const dialog = element();
  const body = element({
    children: [element({ tag: 'STYLE' }), host, element({ tag: 'SCRIPT' }), dialog],
  });
  assert.deepEqual(besideOf(body, host), [dialog]);
});

test('what an example moved out is its markup only when nothing in its place has a box', () => {
  const dialog = element({ size: 40 });
  // A dialog leaves nothing, or an element with no box, where it stands.
  assert.deepEqual(movedIn(element(), [dialog]), [dialog]);
  assert.deepEqual(movedIn(element({ children: [element()] }), [dialog]), [dialog]);
  // A menu leaves its opener there, however deep: the judge reads that alone.
  const opener = element({ children: [element({ size: 20 })] });
  assert.deepEqual(movedIn(element({ children: [opener] }), [dialog]), []);
});

test('a part its component took off the page is no longer in the markup', () => {
  assert.deepEqual(movedIn(element(), [element({ size: 40, gone: true })]), []);
});
