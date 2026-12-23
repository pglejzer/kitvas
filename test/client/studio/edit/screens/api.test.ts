import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setRoute } from '../../../../../client/studio/edit/screens/api.ts';

test('a path that is no address is refused in words, and nothing is sent', async (t) => {
  const sent = t.mock.method(globalThis, 'fetch', async () => new Response('{}'));
  for (const path of ['orders', '/my orders', '']) {
    const answer = await setRoute('buy', { path, to: { draft: 'cart' } });
    // Outside a page a text shows as its key.
    assert.equal(!answer.ok && answer.detail, 'screens.badAddress', path);
  }
  assert.equal(sent.mock.callCount(), 0);
  assert.equal((await setRoute('buy', { path: '/orders/:id', to: null })).ok, true);
  assert.equal(sent.mock.callCount(), 1);
});
