import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOWS } from '../../../../../../client/studio/edit/props/panel/arrange-row.ts';
import { BOARD_TEXT_KEYS } from '../../../../../../src/studio/pages/editor/edit-texts-board.ts';

test('every button of the arranging row has its text', () => {
  const keys: readonly string[] = BOARD_TEXT_KEYS;
  assert.equal(HOWS.length, 9);
  for (const how of HOWS) assert.ok(keys.includes(`board.arrange.${how}`), how);
});
