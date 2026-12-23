// What a front end reads: one installed package as text, and the parser it is handed. The domain
// keeps these shapes; `ports/source.ts` offers them to whoever hands the compiler a package.

import type * as Angular from '@angular/compiler';

/** One installed package, read as text. Paths are relative to its folder, with forward slashes. */
export type PackageSource = {
  name: string;
  version: string;
  /** Names of the files and folders directly in a folder of the package, sorted; [] when there is none. */
  list(folder: string): string[];
  read(path: string): string | undefined;
};

/** The Angular parser, handed to the Angular front end: its node classes and `parseTemplate`. */
export type AngularParser = typeof Angular;
