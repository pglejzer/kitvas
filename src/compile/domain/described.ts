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
  /** What was not read, of 'description', 'category', 'example', in that order. */
  open: string[];
};

export type Described = {
  source: { type: 'npm'; package: string; version: string } | { type: 'repo'; path: string };
  components: DescribedComponent[];
  helpers: { name: string; import: { from: string; name: string }; description: string }[];
  styleProps: string[];
  /** The style sheets the package's manifest exports at its root: the first only, or none. */
  styles: string[];
  /** Exports that are no component and no hook, and parts left out, with why. */
  skipped: { name: string; why: string }[];
  /** Modules that did not resolve. */
  missing: string[];
};
