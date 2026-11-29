import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createBuildMemory } from '../../../src/studio/index.ts';
import { call, pageCookie, shopStudio } from '../../helpers/studio/studio.ts';

test('the frame origin serves the kept bytes of a build file, and the disk once it changed', async () => {
  const memory = createBuildMemory();
  const { studio, store } = await shopStudio({}, { buildMemory: memory });
  try {
    const cookie = await pageCookie(studio);
    const page = await call(studio.port, { path: '/drafts/shop', headers: { cookie } });
    const key = /\/f\/([^/]+)\/shop\/v1\/html\/index\.html/.exec(page.text)?.[1];
    assert.ok(key);
    const path = `/f/${key}/shop/v1/js/index.js`;
    const file = join(store.dir('shop'), 'v1', 'build', 'js', 'index.js');

    // The disk holds "AAAA"; memory kept "BBBB" for a file of the same size and time.
    writeFileSync(file, 'AAAA');
    memory.remember(file, 'BBBB');
    assert.equal((await call(studio.framePort, { path })).text, 'BBBB');

    writeFileSync(file, 'CCCCCC');
    assert.equal((await call(studio.framePort, { path })).text, 'CCCCCC');
  } finally {
    await studio.close();
  }
});
