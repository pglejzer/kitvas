// Which message an AI tool has at work: what holds the editor still.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { messageAtWork } from '../../../../../../client/studio/edit/ai/talk/at-work.ts';
import { heard, message, nobody } from './message-setup.ts';

test('a message a tool took is at work, whether the tool is heard or not', () => {
  const taken = message();
  assert.equal(messageAtWork({ requests: [taken], listening: heard }), taken);
  assert.equal(messageAtWork({ requests: [taken], listening: nobody }), taken);
});

test('a message that waits is at work only while a tool listens', () => {
  const requests = [message({ status: 'waiting', by: null })];
  assert.equal(messageAtWork({ requests, listening: heard }), requests[0]);
  assert.equal(messageAtWork({ requests, listening: { ...heard, state: 'working' } }), requests[0]);
  assert.equal(messageAtWork({ requests, listening: nobody }), null);
});

test('a message that is over, and a request that is no message of the talk, are not at work', () => {
  const requests = [
    message({ status: 'answered' }),
    message({ status: 'failed' }),
    message({ status: 'dropped' }),
    message({ ai: null }),
    message({ ai: null, kind: 'why', status: 'waiting' }),
  ];
  assert.equal(messageAtWork({ requests, listening: heard }), null);
});
