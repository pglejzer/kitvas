// The kept model and effort (`client/studio/edit/ai/talk/model-pick.ts`): read with care, and a
// storage that refuses changes nothing for the person.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AI_PICK_KEY,
  onAiPick,
  pickAi,
  pickedAi,
  readAiPick,
} from '../../../../../../client/studio/edit/ai/talk/model-pick.ts';
import { DEFAULT_AI } from '../../../../../../src/studio/api/requests/request-limits.ts';

const kept = (value: string | null) => () => ({
  getItem: (key: string) => (key === AI_PICK_KEY ? value : null),
});

test('a kept pick is read back; with none it is the default', () => {
  assert.deepEqual(readAiPick(kept('opus xhigh')), { model: 'opus', effort: 'xhigh' });
  assert.deepEqual(readAiPick(kept(null)), DEFAULT_AI);
});

test('a part that is not in the lists is the default one; the good part stays', () => {
  assert.deepEqual(readAiPick(kept('giant high')), { model: DEFAULT_AI.model, effort: 'high' });
  assert.deepEqual(readAiPick(kept('opus')), { model: 'opus', effort: DEFAULT_AI.effort });
  assert.deepEqual(readAiPick(kept('{"model":1}')), DEFAULT_AI);
});

test('a storage that refuses reads as the default', () => {
  const refused = () => {
    throw new Error('The storage is blocked');
  };
  assert.deepEqual(readAiPick(refused), DEFAULT_AI);
});

test('a pick holds for the page and is told, also where nothing can be kept', () => {
  // There is no window in this test, as with a storage that refuses.
  let told = 0;
  onAiPick(() => {
    told += 1;
  });
  pickAi({ model: 'haiku', effort: 'low' });
  assert.deepEqual(pickedAi(), { model: 'haiku', effort: 'low' });
  assert.equal(told, 1);
});
