import assert from 'node:assert/strict';
import { test } from 'node:test';
import { studioOrigin } from '../../../client/channel/studio-origin.ts';

test("the page's origin has the frame's scheme and host, and no port that is the scheme's own", () => {
  const origins = [
    ['http:', 'kitvas.localhost', 4310],
    ['http:', 'localhost', 80],
    ['https:', 'quiet-lake.trycloudflare.com', 443],
  ] as const;
  assert.deepEqual(
    origins.map(([protocol, hostname, port]) => studioOrigin({ protocol, hostname }, port)),
    ['http://kitvas.localhost:4310', 'http://localhost', 'https://quiet-lake.trycloudflare.com'],
  );
});
