// What the React front end reads from a package's or a project's types: one description per
// component, with no copy and no view. The kit module maps it into kit.json.

export type DescribedPropType =
  | 'enum'
  | 'boolean'
  | 'string'
  | 'number'
  | 'node'
  | 'element'
  | 'component'
  | 'callback'
  | 'object'
  | 'union'
  | 'array';

export type DescribedProp = {
  name: string;
  type: DescribedPropType;
  values?: string[];
  open?: true;
  required?: true;
  default?: string | number | boolean;
  deprecated?: true;
  description?: string;
};

export type DescribedExample = { title: string; code: string; imports: string[] };

export type DescribedComponent = {
  /** The kit name: the export's, or `<Parent><Member>` for a static member part. */
  name: string;
  import: { from: string; name: string; member?: string };
  description: string;
  deprecated: boolean;
  /** What React's attribute types say it draws, for `categoryOf`. */
  host: { tags: string[]; role: null };
  controls: string[];
  props: DescribedProp[];
  pairs: { value: string; default?: string; onChange: string }[];
  polymorphic?: { prop?: string; child?: string };
  /** Kit names of its static member parts. */
  parts: string[];
  /** Of 'className', 'style', 'styleProps', in that order. */
  styling: string[];
  example: DescribedExample | null;
  /** `<Name attrs>` with its required attributes: what wraps another example. Null when it holds no element (no `children`, `children` a render function, a void element's attributes) or a required prop has no value. */
  opening: string | null;
  /** Its example holding no part; equal to `example` for a component with no parts. */
  alone: DescribedExample | null;
  /** `<Name attrs />`: null when its `children` is required, or `alone` writes no content. */
  bare: DescribedExample | null;
  /** `alone` with each optional render prop written as a function that returns its node or element, and each optional prop that a same-module function with no required argument makes written as that call; null when that adds nothing. */
  full: DescribedExample | null;
  /** What was not read, of 'description', 'category', 'example', in that order. */
  open: string[];
};

/** A provider the catalog may wrap the page in: the shape of a `runtime.providers` entry. */
export type DescribedProvider = {
  import: { from: string; name: string };
  props: Record<string, string>;
  bindings: Record<string, { from: string; name: string }>;
};

export type Described = {
  source: { type: 'npm'; package: string; version: string } | { type: 'repo'; path: string };
  components: DescribedComponent[];
  /** The hooks, then the functions an example calls to make a prop's value. */
  helpers: {
    name: string;
    import: { from: string; name: string };
    kind: 'hook' | 'function';
    description: string;
  }[];
  styleProps: string[];
  /** The style sheets the package's manifest exports at its root: the first only, or none. */
  styles: string[];
  /** Custom properties the package's own sheets read with no fallback that no sheet it uses sets. */
  unset: number;
  /** Exports that are no component and no hook, and parts left out, with why. */
  skipped: { name: string; why: string }[];
  /** Modules that did not resolve. */
  missing: string[];
  /** Provider candidates, in kit order: a `<X>Provider` that is no context, each required prop but `children` filled. */
  providers: DescribedProvider[];
};
