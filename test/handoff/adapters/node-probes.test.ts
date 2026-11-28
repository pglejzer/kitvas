import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createNodeProbes } from '../../../src/handoff/adapters/node-probes.ts';
import { tempDir } from '../../helpers/tmp.ts';

const windows = process.platform === 'win32';

/** A program that prints `text` and ends with `code`, in a folder whose name has a space. */
function program(folder: string, name: string, text: string, code: number): void {
  if (windows) {
    writeFileSync(join(folder, `${name}.cmd`), `@echo off\r\necho ${text}\r\nexit /b ${code}\r\n`);
  } else {
    const file = join(folder, name);
    writeFileSync(file, `#!/bin/sh\necho "${text}"\nexit ${code}\n`);
    chmodSync(file, 0o755);
  }
}

function setup() {
  const folder = join(tempDir(), 'with space');
  mkdirSync(folder);
  program(folder, 'fake', 'fake 1.2.3', 0);
  program(folder, 'broken', 'not here', windows ? 9009 : 3);
  const env = { PATH: folder, PATHEXT: '.COM;.EXE;.BAT;.CMD', ComSpec: process.env.ComSpec };
  return { folder, probes: createNodeProbes(env) };
}

test('a program in a folder with a space runs', async () => {
  const { probes } = setup();
  const path = probes.find('fake');
  assert.ok(path?.includes('with space'));
  const result = await probes.run(path ?? '', ['--version']);
  assert.equal(result.code, 0);
  assert.match(result.output, /fake 1\.2\.3/);
});

test('a program that ends with an error gives its code and a missing one is not found', async () => {
  const { probes } = setup();
  const path = probes.find('broken');
  assert.notEqual(path, undefined);
  const result = await probes.run(path ?? '', ['--version']);
  assert.equal(result.code, windows ? 9009 : 3);
  assert.equal(probes.find('nothing-like-this'), undefined);
  assert.equal(probes.find('../fake'), undefined);
});

test('a file that cannot be started gives code null', async () => {
  const { probes, folder } = setup();
  const result = await probes.run(join(folder, 'missing.exe'), ['--version']);
  assert.equal(result.code, null);
});
