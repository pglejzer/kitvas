// The editor's compiler keeps its last compiles: one request reads the same texts in several places
// (the edit, the structure, the inspect), and an unchanged text is never compiled again.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';

const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

const FILE = 'src/tsx/sections/Hero.tsx';
const TEXT = 'export function Hero() {\n  return <section><h1>Hi</h1></section>;\n}\n';

test('a text of a file is compiled once; another text or another file compiles again', async () => {
  const first = compiler.jsxDev(TEXT, FILE);
  assert.equal(compiler.jsxDev(TEXT, FILE), first);
  assert.notEqual(compiler.jsxDev(`${TEXT}\n`, FILE), first);
  assert.notEqual(compiler.jsxDev(TEXT, 'src/tsx/sections/Footer.tsx'), first);
  assert.match((await first) ?? '', /jsxDEV/);
});

test('a text that does not parse is null, also when asked again', async () => {
  assert.equal(await compiler.jsxDev('export function (', FILE), null);
  assert.equal(await compiler.jsxDev('export function (', FILE), null);
});

test('the last 64 texts are kept: the oldest is compiled again', async () => {
  const oldest = compiler.jsxDev('export const a0 = <p />;\n', FILE);
  for (let index = 1; index <= 64; index += 1) {
    await compiler.jsxDev(`export const a${index} = <p />;\n`, FILE);
  }
  assert.notEqual(compiler.jsxDev('export const a0 = <p />;\n', FILE), oldest);
  assert.equal(
    compiler.jsxDev('export const a64 = <p />;\n', FILE),
    compiler.jsxDev('export const a64 = <p />;\n', FILE),
  );
});
