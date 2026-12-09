import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groundOf, groundUnder } from '../../../../client/frame/page/ground.ts';

/** A page whose root and body compute these backgrounds. */
function page(root: string, body: string | null): Document {
  const html = { name: 'html' };
  const element = body === null ? null : { name: 'body' };
  const colours = new Map<object, string>([[html, root]]);
  if (element && body !== null) colours.set(element, body);
  return {
    documentElement: html,
    body: element,
    defaultView: {
      getComputedStyle: (one: object) => ({ backgroundColor: colours.get(one) ?? '' }),
    },
  } as unknown as Document;
}

test('the ground is the root background, else the body one the canvas takes', () => {
  assert.equal(groundOf(page('rgb(1, 2, 3)', 'rgb(4, 5, 6)')), 'rgb(1, 2, 3)');
  assert.equal(groundOf(page('rgba(0, 0, 0, 0)', 'rgb(15, 16, 19)')), 'rgb(15, 16, 19)');
  assert.equal(groundOf(page('transparent', 'oklch(0.2 0.01 260)')), 'oklch(0.2 0.01 260)');
});

test('a page that paints no ground has none, so the frame keeps the white of a page', () => {
  assert.equal(groundOf(page('rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)')), undefined);
  assert.equal(groundOf(page('rgba(0, 0, 0, 0)', null)), undefined);
});

type Painted = { backgroundColor?: string; backgroundImage?: string; borderRadius?: string };

/** An element in a chain of elements around it, each computing `paints` (the element's first). */
function inChain(...paints: Painted[]): Element {
  const styles = new Map<object, Painted>();
  const defaultView = {
    getComputedStyle: (one: object) => ({
      backgroundColor: 'rgba(0, 0, 0, 0)',
      backgroundImage: 'none',
      borderRadius: '0px',
      ...styles.get(one),
    }),
  };
  let parentElement: object | null = null;
  for (const style of [...paints].reverse()) {
    const element: object = { parentElement, ownerDocument: { defaultView } };
    styles.set(element, style);
    parentElement = element;
  }
  return parentElement as Element;
}

test('an element that paints no background stands on the nearest colour around it, in its own corners', () => {
  const tab = inChain({ borderRadius: '4px' }, {}, { backgroundColor: 'rgb(250, 250, 250)' });
  assert.deepEqual(groundUnder(tab), { colour: 'rgb(250, 250, 250)', radius: '4px' });
  // Nothing around it paints: the page's own white, which the board's frames keep.
  assert.deepEqual(groundUnder(inChain({}, {})), { colour: 'rgb(255, 255, 255)', radius: '0px' });
  const dark = inChain(
    {},
    { backgroundColor: 'oklch(0.2 0.01 260)' },
    { backgroundColor: 'white' },
  );
  assert.deepEqual(groundUnder(dark), { colour: 'oklch(0.2 0.01 260)', radius: '0px' });
});

test('an element that paints a background of its own, a colour or a picture, gets no ground', () => {
  const around = { backgroundColor: 'rgb(250, 250, 250)' };
  const avatar = inChain({ backgroundColor: 'rgb(200, 220, 255)', borderRadius: '50%' }, around);
  assert.equal(groundUnder(avatar), null);
  assert.equal(groundUnder(inChain({ backgroundImage: 'url("a.png")' }, around)), null);
});
