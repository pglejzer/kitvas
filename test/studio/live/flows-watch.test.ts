import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flowsChangeOf, watchFlows } from '../../../src/studio/live/flows-watch.ts';
import type { WatchPort } from '../../../src/studio/live/watcher.ts';

test('flowsChangeOf names the draft of a links file and none for the flows file', () => {
  assert.deepEqual(flowsChangeOf('drafts/shop/links.json'), { slug: 'shop' });
  assert.deepEqual(flowsChangeOf('drafts\\shop\\links.json'), { slug: 'shop' });
  assert.deepEqual(flowsChangeOf('flows.json'), { slug: null });
});

test('flowsChangeOf ignores everything else, a version file included', () => {
  assert.equal(flowsChangeOf('drafts/shop/v1/links.json'), undefined);
  assert.equal(flowsChangeOf('drafts/shop/notes.json'), undefined);
  assert.equal(flowsChangeOf('drafts/shop/links.json.kitvas-tmp'), undefined);
  assert.equal(flowsChangeOf('drafts/Bad Slug/links.json'), undefined);
  assert.equal(flowsChangeOf('config.json'), undefined);
});

test('watchFlows publishes each change it means and closes the watch', () => {
  let report: (path: string) => void = () => undefined;
  let closed = false;
  const port: WatchPort = (onChange) => {
    report = onChange;
    return {
      close: () => {
        closed = true;
      },
    };
  };
  const seen: unknown[] = [];
  const watching = watchFlows(port, (data) => seen.push(data));
  report('drafts/shop/links.json');
  report('drafts/shop/v1/src/tsx/index.tsx');
  report('flows.json');
  assert.deepEqual(seen, [{ slug: 'shop' }, { slug: null }]);
  watching.close();
  assert.equal(closed, true);
});
