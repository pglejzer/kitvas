// The package's own render as the kit module sees it: the installed package started in the check's
// offline browser while a kit is compiled, each example mounted, and what it drew handed back as data.

import type { CompiledMount } from '../../compile/index.ts';

/**
 * One example to mount, under its key (`<Name>.<n>`); `service` only for one a service draws,
 * `held` only for one that may be held, mounted so when alone it draws nothing or throws, `provides`
 * only for one whose classes take a service an application gives.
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

/** An example as kit.json holds it, under its key: its JSX and the names it takes from `@kit`. */
export type JsxExample = { key: string; code: string; imports: string[] };

type RequestBase = {
  /** Absolute. */
  project: string;
  package: string;
  /** `source.styles` of the kit, as kit.json has them: the page loads them before the package starts. */
  styles: string[];
};

export type AngularRequest = RequestBase & {
  technology: 'angular';
  entries: string[];
  /** The project's own calls of the package's provider functions: the run makes each as it stands. */
  providers: ProviderCall[];
  /** Every example of the kit, in the kit's order. */
  examples: ReferenceExample[];
};

export type VueRequest = RequestBase & {
  technology: 'vue';
  /** Absolute file `@kit` stands for: the kit's entry, whose components are the package's own here. */
  kit: string;
  /** Every example of the kit, in the kit's order. */
  examples: JsxExample[];
};

export type ReferenceRequest = AngularRequest | VueRequest;

/**
 * A state the judge of a kit visits (a control of the example under the pointer, pressed, given
 * focus or clicked; `control` is its number in document order, from 0) in which the package's own code changed
 * the example (ADR 0129): its markup there, the element that has focus marked (empty when the input
 * took the example off the page), and the width of the window it was set in. Rest (`control` -1) is kept only in a window where the code draws the
 * example otherwise than in the first. `outside`: what the action opened outside the example, only
 * in a run's answer; a kept file holds it at the end of `html`, after the example's frame.
 */
export type ReferenceState = {
  state: 'rest' | 'hover' | 'active' | 'focus' | 'click';
  control: number;
  on?: string | undefined;
  html: string;
  outside?: string | undefined;
  width: number;
};

/**
 * An example the package drew, with each value it could read, or the package's reason it did not.
 * `whole`: the part draws nothing where it stands, or has no element there, so `html` is the whole
 * stand, the parts the run stood it in with it; `held`: the run stood it as its `held` gives it, as
 * it drew no area where it stood first, or threw. `states`: only for an example the run walked;
 * empty when its code sets no state. `sheets`: for one drawn on a page of its own, which of the
 * run's `written` that page had, by number, in its order; one drawn beside others names none, and
 * wears the run's whole `css`. `errors`: what the page it was drawn on reported by itself, if
 * anything.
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
      sheets?: number[] | undefined;
      errors?: string[] | undefined;
    }
  | { key: string; state: 'refused'; why: string };

/**
 * The answer of a run, its pages' answers joined, or why the run did not happen. Its `css` is the
 * text of `PACKAGE_SHEET`: it begins with what the package's modules import, when they import any.
 * `written`: each sheet the package's own code wrote, once, in the order they first came.
 */
export type ReferenceRun =
  | { state: 'ran'; examples: ReferenceDrawn[]; css: string; written: string[] }
  | { state: 'not-run'; why: string };

export interface PackageReference {
  /** Never throws for an example or for a run that cannot happen: both are answers. */
  run(request: ReferenceRequest): Promise<ReferenceRun>;
}

/**
 * What the starter of an Angular package is asked, the examples one page draws, and what every
 * starter answers, inside the page.
 */
export type StartInput = { examples: ReferenceExample[] };
/**
 * `css`: the text of every sheet added to the page during the run, as it stood there, in page order.
 * `written`: of those, in page order, the text of each the package's own code wrote, none of them
 * a sheet the framework added for a component.
 */
export type StartOutput = { examples: ReferenceDrawn[]; css: string[]; written: string[] };

/**
 * What a starter answers once every example stands at rest, before it opens any (ADR 0129): the
 * examples the run may walk at rest, each with the selector of the elements its markup is read
 * from; `open`, which opens the next example that is opened, the ones before it left open, and
 * answers it as one to walk (with no `within` when opening drew nothing), or null once none is
 * left; `again`, which mounts an example that stands at rest anew, as it stood at rest; an
 * example's markup as it is now, and as its original holds it; `markup`, that of an element an
 * action opened outside every example, without its parts marked apart; and the rest of the run, given the
 * states the walk kept by key, which opens each example `open` was not asked for.
 */
export type Started = {
  walk: { key: string; within: string }[];
  open(): Promise<{ key: string; within?: string | undefined } | null>;
  again(key: string): void;
  read(key: string): string;
  markup(one: Element): string;
  original(key: string): string;
  end(states: Record<string, ReferenceState[]>): Promise<StartOutput>;
};
