// The picture the little screens of the Share window show: the version's own, else an older one's.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addVersion } from '../../../../src/drafts/index.ts';
import { lastPicture } from '../../../../src/studio/pages/library/picture.ts';
import { NOW, shopDraft } from '../../../helpers/draft/drafts.ts';

test('a version shows its own picture, else the nearest one before it, else none', () => {
  const { store } = shopDraft();
  addVersion(store, 'shop', NOW);
  addVersion(store, 'shop', NOW);
  const deps = { drafts: store, frame: { port: 5001, key: 'k3y' } };
  const shown = (): string | undefined =>
    lastPicture(deps, '127.0.0.1:5000', 'shop', 3)?.src.replace(/^.*\/shop\/|\?.*$/g, '');
  const picture = (version: number): void =>
    store.writeText('shop', `v${version}/build/shots/card.webp`, 'RIFF');

  assert.equal(lastPicture(deps, '127.0.0.1:5000', 'shop', 3), null);
  picture(1);
  assert.equal(shown(), 'v1/shots/card.webp');
  picture(2);
  assert.equal(shown(), 'v2/shots/card.webp');
  picture(3);
  assert.equal(shown(), 'v3/shots/card.webp');
});
