import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createNodeHandoffFiles } from '../../../src/handoff/adapters/node-handoff-files.ts';
import { collectAssets } from '../../../src/handoff/app/figma/assets.ts';
import { pageAddress } from '../../../src/shared/index.ts';
import { PNG } from '../../helpers/handoff/handoff-fixtures.ts';
import { tempDir } from '../../helpers/tmp.ts';

// Failed while the layer walk's page stood at a page address: its images were taken for the network's.
test('an image at its page address is copied, and a missing one is listed by its name', () => {
  const root = tempDir();
  const img = join(root, 'v1', 'build', 'img');
  mkdirSync(img, { recursive: true });
  writeFileSync(join(img, 'logo.png'), PNG);
  const kept = pageAddress(join(img, 'logo.png'));
  const gone = pageAddress(join(img, 'gone.png'));
  const plan = collectAssets(
    { files: createNodeHandoffFiles() },
    { root, pageDir: join(root, 'v1', 'build', 'html'), srcs: [kept, gone] },
  );
  assert.equal(plan.files.length, 1);
  assert.match(plan.names.get(kept) ?? '', /^[0-9a-f]{24}\.png$/);
  assert.deepEqual(plan.leftOut, [{ what: 'gone.png', reason: 'missing' }]);
});
