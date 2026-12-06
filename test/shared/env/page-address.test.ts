import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { PAGE_ORIGIN, pageAddress, pageFile } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

// Failed while a check's page stood at a file address: no such address existed.
test("a file's page address stands at the made-up origin and names that file again", () => {
  const file = join(tempDir(), 'a b ł', 'page #1%.html');
  const address = pageAddress(file);
  assert.ok(address.startsWith(`${PAGE_ORIGIN}/`), address);
  assert.equal(pageFile(address), file);
  // What follows the path is the page's, never part of the file.
  assert.equal(pageFile(`${address}?state=open#top`), file);
});

// Failed while a check's page stood at a file address: no such address existed.
test('an address that names no file of the disk gives none', () => {
  assert.equal(pageFile(`${PAGE_ORIGIN}/a%2Fb`), undefined);
});
