// The package's own render as the kit module sees it: the installed package started in the check's
// offline browser while a kit is compiled, each example mounted, and what it drew handed back as data.

import type { CompiledMount } from '../../compile/index.ts';

/**
 * One example to mount, under its key (`<Name>.<n>`); `service` only for one a service draws,
 * `held` only for one that may be held, mounted so when alone it draws nothing.
 */
export type ReferenceExample = { key: string } & Pick<
  CompiledMount,
  'markup' | 'imports' | 'reads' | 'service' | 'held'
>;

export type ReferenceRequest = {
  /** Absolute. */
  project: string;
  package: string;
  technology: 'angular';
  entries: string[];
  /** `source.styles` of the kit, as kit.json has them: the page loads them before the package starts. */
  styles: string[];
  /** Every example of the kit, in the kit's order. */
  examples: ReferenceExample[];
};

/**
 * An example the package drew, with each value it could read, or the package's reason it did not.
 * `whole`: the part draws nothing where it stands, or has no element there, so `html` is the whole
 * stand, the parts the run stood it in with it.
 */
export type ReferenceDrawn =
  | {
      key: string;
      state: 'drawn';
      html: string;
      values: Record<string, unknown>;
      whole?: true | undefined;
    }
  | { key: string; state: 'refused'; why: string };

/** The answer of a run, or why the run did not happen. */
export type ReferenceRun =
  | { state: 'ran'; examples: ReferenceDrawn[]; css: string }
  | { state: 'not-run'; why: string };

export interface PackageReference {
  /** Never throws for an example or for a run that cannot happen: both are answers. */
  run(request: ReferenceRequest): Promise<ReferenceRun>;
}

/** What the starter is asked and answers, inside the page. */
export type StartInput = { examples: ReferenceExample[] };
export type StartOutput = { examples: ReferenceDrawn[]; css: string };
