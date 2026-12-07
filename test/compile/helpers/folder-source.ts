// A `PackageSource` over a folder on disk, read with node:fs the way kitvas's adapter reads an
// installed package, and the two fixture packages of the compiler's tests.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PackageSource } from '../../../src/compile/ports/source.ts';
import { isRecord, PLUGIN_ROOT } from '../../../src/shared/index.ts';

const FIXTURES = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile');

/** `ng-tiny`: one declaration for each reading rule of the Angular front end. */
export const TINY = join(FIXTURES, 'ng-tiny');
/** `ng-tiny-base`: the base class `TinyCard` extends and the outlet directive `TinyRow` draws. */
export const TINY_BASE = join(FIXTURES, 'ng-tiny-base');

function readText(path: string): string | undefined {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
}

export function folderSource(folder: string): PackageSource {
  const manifest: unknown = JSON.parse(readText(join(folder, 'package.json')) ?? '{}');
  const field = (key: string): string => {
    const value = isRecord(manifest) ? manifest[key] : undefined;
    return typeof value === 'string' ? value : '';
  };
  return {
    name: field('name'),
    version: field('version'),
    list: (path) => {
      try {
        return readdirSync(join(folder, path), { withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => entry.name)
          .sort();
      } catch {
        return [];
      }
    },
    read: (path) => readText(join(folder, path)),
  };
}

/** The fixture package and its base, as a front end is handed them. */
export function tinySources(): { source: PackageSource; bases: PackageSource[] } {
  return { source: folderSource(TINY), bases: [folderSource(TINY_BASE)] };
}
