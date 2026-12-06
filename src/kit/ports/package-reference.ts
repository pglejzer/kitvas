// The package's own render as the kit module sees it: the installed package started in the check's
// offline browser while a kit is compiled, each example mounted, and what it drew handed back as data.

import type { CompiledMount } from '../../compile/index.ts';

/**
 * One example to mount, under its key (`<Name>.<n>`); `service` only for one a service draws,
 * `held` only for one that may be held, mounted so when alone it draws nothing, `provides` only for
 * one whose classes take a service an application gives.
 */
export type ReferenceExample = { key: string } & Pick<
  CompiledMount,
  'markup' | 'imports' | 'reads' | 'service' | 'held' | 'provides'
>;

/**
 * A call of a provider function of the package that the project's own code makes, as a script can
 * make it again: `name` is the name the package exports the function under, `imports` the import
 * statements the call uses (a file of the project by its absolute path), `consts` the constants of
 * its file it uses, in the file's order, and `call` the call's own text.
 */
export type ProviderCall = { name: string; imports: string[]; consts: string[]; call: string };

export type ReferenceRequest = {
  /** Absolute. */
  project: string;
  package: string;
  technology: 'angular';
  entries: string[];
  /** `source.styles` of the kit, as kit.json has them: the page loads them before the package starts. */
  styles: string[];
  /** The project's own calls of the package's provider functions: the run makes each as it stands. */
  providers: ProviderCall[];
  /** Every example of the kit, in the kit's order. */
  examples: ReferenceExample[];
};

/**
 * A state the judge of a kit visits (a control of the example under the pointer, pressed or given
 * focus; `control` is its number in document order, from 0) in which the package's own code changed
 * the example (ADR 0129): its markup there, the element that has focus marked, and the width of the
 * window it was set in. Rest (`control` -1) is kept only in a window where the code draws the
 * example otherwise than in the first.
 */
export type ReferenceState = {
  state: 'rest' | 'hover' | 'active' | 'focus';
  control: number;
  html: string;
  width: number;
};

/**
 * An example the package drew, with each value it could read, or the package's reason it did not.
 * `whole`: the part draws nothing where it stands, or has no element there, so `html` is the whole
 * stand, the parts the run stood it in with it; `held`: the run stood it as its `held` gives it, as
 * it drew no area where it stood first. `states`: only for an example the run walked; empty when
 * its code sets no state.
 */
export type ReferenceDrawn =
  | {
      key: string;
      state: 'drawn';
      html: string;
      values: Record<string, unknown>;
      whole?: true | undefined;
      held?: true | undefined;
      states?: ReferenceState[] | undefined;
    }
  | { key: string; state: 'refused'; why: string };

/** The answer of a run, or why the run did not happen. */
export type ReferenceRun = ({ state: 'ran' } & StartOutput) | { state: 'not-run'; why: string };

export interface PackageReference {
  /** Never throws for an example or for a run that cannot happen: both are answers. */
  run(request: ReferenceRequest): Promise<ReferenceRun>;
}

/** What the starter is asked and answers, inside the page. */
export type StartInput = { examples: ReferenceExample[] };
/**
 * `css`: the text of every style element added to the page during the run, as it stood there.
 * `written`: of those, in page order, the text of each the package's own code wrote, none of them
 * a sheet the framework added for a component.
 */
export type StartOutput = { examples: ReferenceDrawn[]; css: string; written: string[] };

/**
 * What a starter answers once every example stands at rest, before it opens any (ADR 0129): the
 * examples the run may walk at rest, each with the selector of the elements its markup is read
 * from; `open`, which opens the next example that is opened, the ones before it left open, and
 * answers it as one to walk (with no `within` when opening drew nothing), or null once none is
 * left; `again`, which mounts an example that stands at rest anew, as it stood at rest; an
 * example's markup as it is now, and as its original holds it; and the rest of the run, given the
 * states the walk kept by key, which opens each example `open` was not asked for.
 */
export type Started = {
  walk: { key: string; within: string }[];
  open(): Promise<{ key: string; within?: string | undefined } | null>;
  again(key: string): void;
  read(key: string): string;
  original(key: string): string;
  end(states: Record<string, ReferenceState[]>): Promise<StartOutput>;
};
