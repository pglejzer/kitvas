import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pool } from '../../../src/shared/index.ts';

/** One turn of the event loop: every promise that can settle has. */
const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

/** A promise per item that the test settles, in the order it chooses. */
const gates = (size: number) => Array.from({ length: size }, () => Promise.withResolvers<void>());

test('the results come in the order of the list, whatever order the work ends in', async () => {
  const open = gates(5);
  const ended: number[] = [];
  const work = pool([1, 2, 3, 4, 5], 5, async (item, index) => {
    await open[index]?.promise;
    ended.push(item);
    return item * 10;
  });
  for (const gate of [...open].reverse()) {
    gate.resolve();
    await turn();
  }
  assert.deepEqual(await work, [10, 20, 30, 40, 50]);
  assert.deepEqual(ended, [5, 4, 3, 2, 1]);
});

test('never more than the limit runs at once, and one that ends lets one more start', async () => {
  const open = gates(7);
  const started: number[] = [];
  let running = 0;
  let most = 0;
  const work = pool(open, 3, async (gate, index) => {
    started.push(index);
    running += 1;
    most = Math.max(most, running);
    await gate.promise;
    running -= 1;
    return index;
  });
  await turn();
  assert.deepEqual(started, [0, 1, 2]);
  open[1]?.resolve();
  await turn();
  assert.deepEqual(started, [0, 1, 2, 3]);
  for (const gate of open) gate.resolve();
  assert.deepEqual(await work, [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(most, 3);
});

test('a limit of 1 runs one item at a time, in the order of the list', async () => {
  const log: string[] = [];
  const result = await pool(['a', 'b', 'c'], 1, async (item) => {
    log.push(`start ${item}`);
    await turn();
    log.push(`end ${item}`);
    return item.toUpperCase();
  });
  assert.deepEqual(result, ['A', 'B', 'C']);
  assert.deepEqual(log, ['start a', 'end a', 'start b', 'end b', 'start c', 'end c']);
});

test('an error rejects the whole run, and no item starts after it', async () => {
  const open = gates(5);
  const started: number[] = [];
  const work = pool([0, 1, 2, 3, 4], 2, async (item) => {
    started.push(item);
    await open[item]?.promise;
    if (item === 0) throw new Error('the page crashed');
    return item;
  });
  open[0]?.resolve();
  await assert.rejects(work, /the page crashed/);
  // The item still running when the error came ends; nothing takes its place.
  open[1]?.resolve();
  await turn();
  assert.deepEqual(started, [0, 1]);
});

test('an empty list gives an empty answer and runs nothing', async () => {
  let called = false;
  const result = await pool([], 4, async () => {
    called = true;
  });
  assert.deepEqual(result, []);
  assert.equal(called, false);
});
