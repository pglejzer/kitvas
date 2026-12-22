// What a new request sends (`client/studio/edit/ai/api.ts`): every kind but `why` is a message of
// the talk, with the picked model and effort and the page's tab.

import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { postRequest } from '../../../../../client/studio/edit/ai/api.ts';
import { pickAi } from '../../../../../client/studio/edit/ai/talk/model-pick.ts';
import { TAB } from '../../../../../client/studio/edit/sync/tab.ts';
import {
  type NewRequest,
  NewRequestSchema,
} from '../../../../../src/studio/api/requests/request-schemas.ts';

const SAY: NewRequest = {
  kind: 'say',
  elements: ['sections/Hero:section/Card'],
  context: { width: null, state: null, option: null },
  text: 'Make it calmer',
};

afterEach(() => mock.restoreAll());

/** The body of the one request `send` makes. */
async function bodyOf(request: NewRequest): Promise<unknown> {
  const bodies: unknown[] = [];
  mock.method(globalThis, 'fetch', async (_path: unknown, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)));
    return new Response('{}', { status: 201 });
  });
  assert.equal(await postRequest('shop', request), true);
  assert.equal(bodies.length, 1);
  return bodies[0];
}

test('a message carries the picked model and effort and the tab, as the server takes them', async () => {
  pickAi({ model: 'opus', effort: 'high' });
  const body = await bodyOf(SAY);
  assert.deepEqual(body, { ...SAY, ai: { model: 'opus', effort: 'high' }, tab: TAB });
  assert.equal(NewRequestSchema.safeParse(body).success, true);
});

test('a `why` is no message: it goes as it is', async () => {
  const why: NewRequest = { ...SAY, kind: 'why' };
  assert.deepEqual(await bodyOf(why), why);
});
