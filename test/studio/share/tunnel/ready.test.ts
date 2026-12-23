// When a new tunnel's name counts as working. Node's own functions stand in for the name servers,
// the pause between two requests and Cloudflare's edge.

import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import { EventEmitter } from 'node:events';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { type TestContext, test } from 'node:test';
import timers, { setImmediate as nextTurn } from 'node:timers/promises';
import { tunnelReady } from '../../../../src/studio/share/tunnel/ready.ts';

type Answer = number | 'error' | 'hangs';
type Head = { statusCode: number; resume(): void };

/**
 * Waits for a name against an edge that gives `answers` in turn and errors after them. Gives the
 * count of the requests and the time limits set for them.
 */
async function askEdge(
  context: TestContext,
  ...answers: Answer[]
): Promise<{ requests: number; limits: number[] }> {
  let requests = 0;
  const limits: number[] = [];
  context.after(() => {
    context.mock.restoreAll();
    syncBuiltinESMExports();
  });
  // Name servers that cannot be asked: the zone's step is skipped and the edge decides.
  context.mock.method(dns, 'resolveNs', () => Promise.reject(new Error('closed')));
  // No pause, only a turn of the loop, so that the test's own time limit still runs.
  context.mock.method(
    timers,
    'setTimeout',
    (_ms: number, value: unknown, options: { signal: AbortSignal }) => nextTurn(value, options),
  );
  context.mock.method(AbortSignal, 'timeout', (ms: number) => {
    limits.push(ms);
    const limit = new AbortController();
    setImmediate(() => limit.abort());
    return limit.signal;
  });
  context.mock.method(
    https,
    'request',
    (options: { signal: AbortSignal }, answered: (head: Head) => void) => {
      const asked = new EventEmitter();
      const fail = (): void => {
        asked.emit('error', new Error('no answer'));
      };
      const end = (): void => {
        const answer = answers[requests] ?? 'error';
        requests += 1;
        if (answer === 'error') fail();
        else if (answer === 'hangs') options.signal.addEventListener('abort', fail);
        else answered({ statusCode: answer, resume: () => undefined });
      };
      return Object.assign(asked, { end });
    },
  );
  syncBuiltinESMExports();
  // The test's signal, so that a wait that never ends stops with its test.
  await tunnelReady('quiet-lake-1234.trycloudflare.com', context.signal);
  return { requests, limits };
}

test('an address works once the edge has passed five requests in a row', {
  timeout: 10_000,
}, async (context) => {
  const { requests } = await askEdge(context, 530, 200, 200, 530, 200, 200, 200, 200, 200);
  assert.equal(requests, 9);
});

test('a request that hangs is given up after five seconds, and the next one is made', {
  timeout: 10_000,
}, async (context) => {
  const { requests, limits } = await askEdge(context, 'hangs', 200, 200, 200, 200, 200);
  assert.equal(requests, 6);
  assert.deepEqual(limits, Array(6).fill(5_000));
});

test('a network that lets no request through does not keep the host waiting', {
  timeout: 10_000,
}, async (context) => {
  // One answer of any status, a 530 too, starts the count of the silent requests again.
  const { requests } = await askEdge(context, ...Array<Answer>(59).fill('error'), 530);
  assert.equal(requests, 120);
});
