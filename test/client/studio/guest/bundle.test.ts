// What the guest page's script is made of: it goes to strangers' browsers, so nothing that writes a
// draft may come into it by an import of an import.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { loadDep, PLUGIN_ROOT, resolveDep } from '../../../../src/shared/index.ts';
import { guestTexts } from '../../../../src/studio/share/pages/guest-page.ts';

const roots = [PLUGIN_ROOT];

/** The editor's files the canvas and the figures need: the texts of the page's block. */
const FROM_EDITOR = ['client/studio/edit/texts.ts'];

function esbuildMissing(): string | false {
  try {
    resolveDep('esbuild', roots);
    return false;
  } catch {
    return 'esbuild cannot be loaded here';
  }
}

/** The files of `/assets/guest.js`, each from the plugin's root. */
async function scriptFiles(): Promise<string[]> {
  const { build } = await loadDep<typeof import('esbuild')>('esbuild', roots);
  // As `createEsbuildAssets` bundles it, with the list of its files besides.
  const { metafile } = await build({
    entryPoints: [join(PLUGIN_ROOT, 'client', 'studio', 'guest.ts')],
    absWorkingDir: PLUGIN_ROOT,
    bundle: true,
    write: false,
    metafile: true,
    format: 'esm',
    target: 'es2022',
    platform: 'browser',
    logLevel: 'silent',
  });
  return Object.keys(metafile.inputs);
}

test("the guest page's script holds nothing that writes a draft or makes markup of a text", async (context) => {
  const skip = esbuildMissing();
  if (skip) return context.skip(skip);
  const files = await scriptFiles();
  assert.ok(files.includes('client/studio/guest/page.ts'));
  assert.deepEqual(
    files.filter((file) => file.startsWith('client/studio/edit/')),
    FROM_EDITOR,
  );
  assert.ok(!files.includes('client/studio/own-page.ts'));
});

test('every word the guest script asks for by name is one its page hands over', async (context) => {
  const skip = esbuildMissing();
  if (skip) return context.skip(skip);
  const handed = new Set(Object.keys(guestTexts((key) => key)));
  const asked: string[] = [];
  for (const file of await scriptFiles()) {
    const code = readFileSync(join(PLUGIN_ROOT, file), 'utf8');
    const names = [/\bwords\(\s*'([A-Za-z0-9_.-]+)'/g];
    // `text` of the editor's block; another folder's `texts.ts` is another block.
    if (/from '[./]+edit\/texts\.ts'/.test(code)) names.push(/\btext\(\s*'([A-Za-z0-9_.-]+)'/g);
    for (const name of names) {
      for (const [, key = ''] of code.matchAll(name)) asked.push(key);
    }
  }
  assert.ok(asked.includes('zoom.fit') && asked.includes('guest.back'));
  assert.deepEqual(
    asked.filter((key) => !handed.has(key)),
    [],
  );
});
