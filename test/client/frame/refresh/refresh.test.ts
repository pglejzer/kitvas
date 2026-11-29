import assert from 'node:assert/strict';
import { test } from 'node:test';
import { refreshRender } from '../../../../client/frame/refresh/refresh.ts';

/** A page whose vendor part hands on `performReactRefresh`. */
const pageWith = (performReactRefresh: () => unknown) => ({
  __KITVAS_VENDOR__: { refresh: { performReactRefresh } },
});

const UPDATE = { updatedFamilies: new Set(), staleFamilies: new Set() };

/** A card's page: `<html>` has no `data-thing`. */
const CARD = undefined;

test('a refresh that React draws in place passes', () => {
  const root = { firstChild: {} };
  let calls = 0;
  refreshRender(
    root,
    CARD,
    pageWith(() => {
      calls += 1;
      return UPDATE;
    }),
  );
  assert.equal(calls, 1);
  // A render that drew nothing before may draw nothing after.
  refreshRender(
    { firstChild: null },
    CARD,
    pageWith(() => UPDATE),
  );
  // A thing's page that shows its thing is refreshed like a card's.
  refreshRender(
    root,
    'shown',
    pageWith(() => UPDATE),
  );
});

test("a thing's page that does not show its thing fails the refresh, so the bundle is taken whole", () => {
  // Its entry looked the thing up once, when its script ran, and only a mount writes the mark: a
  // refresh would draw nothing again (`missing`), or leave the mark of the error (`threw`).
  for (const mark of ['missing', 'threw']) {
    let calls = 0;
    const page = pageWith(() => {
      calls += 1;
      return UPDATE;
    });
    assert.throws(() => refreshRender({ firstChild: null }, mark, page), /does not show its thing/);
    assert.equal(calls, 0, 'React is not asked to draw');
  }
});

test('a vendor part without React Refresh fails the refresh', () => {
  assert.throws(() => refreshRender({ firstChild: {} }, CARD, {}), /no React Refresh/);
  assert.throws(
    () => refreshRender({ firstChild: {} }, CARD, { __KITVAS_VENDOR__: { refresh: {} } }),
    /no React Refresh/,
  );
});

test('a script that registered no component fails the refresh', () => {
  assert.throws(
    () =>
      refreshRender(
        { firstChild: {} },
        CARD,
        pageWith(() => null),
      ),
    /no component/,
  );
});

test('new code that leaves the render empty fails the refresh, so the bundle is taken whole', () => {
  // React takes out a root whose render threw, and throws nothing itself.
  const root: { firstChild: object | null } = { firstChild: {} };
  const page = pageWith(() => {
    root.firstChild = null;
    return UPDATE;
  });
  assert.throws(() => refreshRender(root, CARD, page), /empty/);
});

test('what React throws while it draws fails the refresh', () => {
  const page = pageWith(() => {
    throw new Error('a render threw');
  });
  assert.throws(() => refreshRender({ firstChild: {} }, CARD, page), /a render threw/);
});
