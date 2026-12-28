// How a function of a package is called and what it gives (`ExportFacts.called`).

import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const TYPES = `
import type { FunctionComponent } from 'react';
export interface Notice { text: string }
export interface NoticeApi { show(notice: Notice): void; close: () => void; readonly count: number }
export interface Held<T> { value: T }
export declare function useNotice(place?: 'top' | 'bottom'): NoticeApi;
export declare function useHeld(): Held<number>;
export declare function useCount({ step, from }: { step: number; from: number }, ...marks: string[]): number | null;
declare function onHook<A extends unknown[], T>(own: (...args: A) => T): (...args: A) => T;
declare function goTo(to: string, options?: { slow: boolean }): Held<ANY>;
export declare const useGoTo: ReturnType<typeof onHook<Parameters<typeof goTo>, ReturnType<typeof goTo>>>;
export declare const useNow: ReturnType<typeof onHook<[], number>>;
export declare function useMany(): { a: 1; b: 1; c: 1; d: 1; e: 1; f: 1; g: 1; h: 1; i: 1; j: 1; k: 1; l: 1; m: 1 };
export declare const Badge: FunctionComponent<{ label: string }>;
export declare const sizes: number[];
export {};
`.replace('ANY', ['a', 'ny'].join(''));

test('a function says how it is called and names what the object it gives holds', async () => {
  const project = tempDir('kitvas-types-called-');
  const home = join(project, 'node_modules', 'called-ui');
  mkdirSync(home, { recursive: true });
  const pkg = { name: 'called-ui', version: '1.0.0', types: 'index.d.ts', main: 'index.js' };
  writeFileSync(join(home, 'package.json'), JSON.stringify(pkg));
  writeFileSync(join(home, 'index.d.ts'), TYPES);
  writeFileSync(join(home, 'index.js'), '');
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports } = await read({ kind: 'npm', modules: ['called-ui'] });
  assert.deepEqual(Object.fromEntries(exports.map(({ name, called }) => [name, called])), {
    useNotice: 'useNotice(place?: "bottom" | "top"): { show, close, count }',
    useHeld: 'useHeld(): Held<number>',
    useCount: 'useCount({ step: number; from: number; }, ...marks: string[]): number | null',
    // A list of parameters is written as they are, and what takes any value as `unknown`.
    useGoTo: 'useGoTo(to: string, options?: { slow: boolean; } | undefined): Held<unknown>',
    useNow: 'useNow(): number',
    useMany: 'useMany(): { a, b, c, d, e, f, g, h, i, j, k, l, … }',
    Badge: undefined,
    sizes: undefined,
  });
});
