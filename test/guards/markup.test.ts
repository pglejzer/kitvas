import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { PLUGIN_ROOT } from '../../src/shared/env/paths.ts';
import { listFiles } from '../helpers/architecture.ts';

/** The one file whose text may become markup: a page of the studio itself. */
const HOME = 'client/studio/own-page.ts';
/** Runs in a draft beside the Vue package it draws, whose own code sets markup too. */
const PACKAGE = 'client/vue/';
/** What turns a string into markup or code: an assignment or a call, never a read of `outerHTML`. */
const SINK =
  /\.(?:innerHTML|outerHTML|srcdoc)\s*=(?!=)|insertAdjacentHTML|createContextualFragment|document\.write|DOMParser|setHTMLUnsafe|parseHTMLUnsafe|\beval\(|new Function\(/;

test('the browser code turns text into markup in one file', () => {
  const found = listFiles(PLUGIN_ROOT, 'client').filter(
    (path) => !path.startsWith(PACKAGE) && SINK.test(readFileSync(join(PLUGIN_ROOT, path), 'utf8')),
  );
  assert.deepEqual(found, [HOME]);
});
