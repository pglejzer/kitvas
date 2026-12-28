// What carrying the package's code (`carry.ts`) finds behind a name, and what it keeps of a module.

import type { Module } from './module.ts';

/** A module of a pack (the package, then its bases), read. */
export type Read = { pack: number; file: string; module: Module };

/** What a name a module's code reads stands for. */
export type Found =
  | { kind: 'declared'; key: string; name: string }
  | { kind: 'framework'; name: string }
  | { kind: 'installed'; from: string; name: string }
  | { kind: 'absent' }
  | { kind: 'global' };

/** What a module's carried file keeps: its names, and what it takes for each name it reads. */
export type Kept = {
  names: Set<string>;
  imports: Map<string, { key: string; name: string }>;
  framework: Map<string, string>;
  /** What it takes from a package installed beside the package, as its own code takes it. */
  installed: Map<string, { from: string; name: string }>;
  absent: Set<string>;
  dev: boolean;
};
