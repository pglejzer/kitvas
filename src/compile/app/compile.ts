// The compile use case: the first front end that reads a package turns it into the IR, and the
// back end describes it. A front end's parser is loaded only when that front end reads the package.

import { type Compiled, describeIr } from '../domain/back/describe.ts';
import type { Drawn } from '../domain/back/measured.ts';
import { angularPackage } from '../domain/front/angular/front.ts';
import type { PackageSource, Parsers } from '../ports/source.ts';

export type CompileInput = {
  source: PackageSource;
  bases: PackageSource[];
  parsers: Parsers;
  /** The text of `components/<name>.values.json`, when the kit has one. */
  values(name: string): string | undefined;
  /** What the package drew of each example (its index from 0); none before a run. */
  drawn?: ((component: string, index: number) => Drawn | undefined) | undefined;
};

const FRONT_ENDS = [angularPackage];

/** The first front end that reads the package compiles it; undefined when none does. */
export async function compilePackage(input: CompileInput): Promise<Compiled | undefined> {
  const front = FRONT_ENDS.find((one) => one.reads(input.source));
  if (front === undefined) return undefined;
  return describeIr(front.ir(input, await input.parsers.angular()), input.values, input.drawn);
}
