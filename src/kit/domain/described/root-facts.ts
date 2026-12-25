// What a project's root file says, as plain facts: the shapes the root reader answers.

/** A prop's value as written: a string literal, a name imported from a project module, or anything else. */
export type RootValue = { text: string } | { from: string; name: string } | { open: true };

/** An element of the root whose name ends in `Provider`, as the root writes it. */
export type RootElement = {
  name: string;
  /** The import specifier as written; a relative one as a project path. */
  from: string;
  /** In the order written. */
  props: { name: string; value: RootValue }[];
};

export type RootFacts = {
  /** The project path of the root file. */
  file: string;
  /** Outermost first, along the child that leads on. */
  elements: RootElement[];
  /** The side-effect imports of style files, in order; one of the project's as a project path. */
  styles: string[];
};
