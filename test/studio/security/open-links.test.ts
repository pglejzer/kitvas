import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOpenLinks, pagePathAllowed } from '../../../src/studio/security/open-links.ts';

test('a code works once, with no time limit', () => {
  const links = createOpenLinks();
  const first = links.issue();
  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(links.redeem(first), true);
  assert.equal(links.redeem(first), false);
  assert.equal(links.redeem(null), false);
  assert.equal(links.redeem('x'.repeat(101)), false);
  assert.equal(links.redeem('not-a-code'), false);
});

test('at most 20 codes are kept; the oldest goes first', () => {
  const links = createOpenLinks();
  const codes = Array.from({ length: 21 }, () => links.issue());
  assert.equal(links.redeem(codes[0] ?? ''), false);
  assert.equal(links.redeem(codes[1] ?? ''), true);
  assert.equal(links.redeem(codes[20] ?? ''), true);
});

test("links lead only to the drafts, one draft or one kit's page", () => {
  for (const path of [
    '/',
    '/drafts/shop',
    '/drafts/a-1',
    '/kit/acme-sfc',
    '/drafts/shop?width=390',
    '/drafts/shop?width=768',
    '/drafts/shop?width=1280',
  ])
    assert.equal(pagePathAllowed(path), true, path);
  for (const path of [
    '/drafts/shop?width=1000',
    '/drafts/shop?width=1280&x=1',
    '/drafts/shop?x=1',
    '/drafts/shop?width=1280#a',
    '/drafts/shop?width=1280//evil.example',
    '/kit/acme?width=1280',
    '/?width=1280',
    '',
    '//evil.example',
    '/drafts/',
    '/drafts/Shop',
    '/kit/',
    '/kit/acme/x',
    '/api/v1/status',
    '/open',
  ]) {
    assert.equal(pagePathAllowed(path), false, path);
  }
});
