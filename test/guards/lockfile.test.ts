// package-lock.json as Claude Code reads it when it installs the plugin: it takes the platforms of a
// package only as lists. npm copies what each package publishes, and some publish one word.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

type Entry = { os?: unknown; cpu?: unknown; libc?: unknown };

test('every platform in package-lock.json is a list ("libc": ["glibc"]), also after npm writes it again', () => {
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as {
    packages: Record<string, Entry>;
  };
  const words = Object.entries(lock.packages).flatMap(([path, { os, cpu, libc }]) =>
    Object.entries({ os, cpu, libc })
      .filter(([, value]) => value !== undefined && !Array.isArray(value))
      .map(([key, value]) => `${path}: "${key}": ${JSON.stringify(value)}`),
  );
  assert.deepEqual(words, []);
});
