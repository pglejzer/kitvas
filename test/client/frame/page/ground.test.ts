import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groundOf } from '../../../../client/frame/page/ground.ts';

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
