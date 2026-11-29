import assert from 'node:assert/strict';
import { test } from 'node:test';
import { refreshRender } from '../../../../client/frame/refresh/refresh.ts';

/** A page whose vendor part hands on `performReactRefresh`. */
const pageWith = (performReactRefresh: () => unknown) => ({
  __KITVAS_VENDOR__: { refresh: { performReactRefresh } },
});

const UPDATE = { updatedFamilies: new Set(), staleFamilies: new Set() };

test('a refresh that React draws in place passes', () => {
  const root = { firstChild: {} };
  let calls = 0;
  refreshRender(
    root,
    pageWith(() => {
      calls += 1;
      return UPDATE;
    }),
  );
  assert.equal(calls, 1);
  // A render that drew nothing before may draw nothing after.
  refreshRender(
    { firstChild: null },
    pageWith(() => UPDATE),
  );
});

test('a vendor part without React Refresh fails the refresh', () => {
  assert.throws(() => refreshRender({ firstChild: {} }, {}), /no React Refresh/);
  assert.throws(
    () => refreshRender({ firstChild: {} }, { __KITVAS_VENDOR__: { refresh: {} } }),
    /no React Refresh/,
  );
});

test('a script that registered no component fails the refresh', () => {
  assert.throws(
    () =>
      refreshRender(
        { firstChild: {} },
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
  assert.throws(() => refreshRender(root, page), /empty/);
});

test('what React throws while it draws fails the refresh', () => {
  const page = pageWith(() => {
    throw new Error('a render threw');
  });
  assert.throws(() => refreshRender({ firstChild: {} }, page), /a render threw/);
});
