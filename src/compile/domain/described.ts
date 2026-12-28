// What the React front end reads from a package's or a project's types: one description per
// component, with no copy and no view. The kit module maps it into kit.json.

import type { Push } from './type-facts.ts';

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
  /** Its type as TypeScript writes it, where `type` and `values` do not say what it takes. */
  takes?: string;
};

export type DescribedExample = {
  title: string;
  code: string;
  imports: string[];
  /** The mount clicks its closed `button[aria-expanded="false"]` open right after it renders. */
  opens?: true;
  /** Drawn by React's server renderer, its scripts run. */
  server?: true;
};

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
  /** `<Name attrs>` with its required attributes: what wraps another example. Null when it holds no element (no `children`, `children` an optional render function, a void element's attributes) or a required prop has no value. Where `children` is a required render function, what it wraps stands inside a function. */
  opening: string | null;
  /** Its example holding no part; equal to `example` for a component with no parts. */
  alone: DescribedExample | null;
  /** `<Name attrs />`: null when its `children` is required, or `alone` writes no content. */
  bare: DescribedExample | null;
  /** `alone` with each optional render prop, each optional prop that takes an element, each optional prop a same-module function makes (a hook only with no required argument), each optional array with its items (one, or one for each value of the item's first optional union of string literals), each optional object literal and each optional element of the page written, and the object such a function takes with its optional `default<X>` booleans on; null when that adds nothing. */
  full: DescribedExample | null;
  /** The attributes `full` adds for what the component may show, each after a space, with the names they import: its optional render props, elements, and lists of objects or of words. No plain value, class or object. Omitted when none. */
  content?: { attrs: string; imports: string[] };
  /** `opening` with the attributes `full` writes; null when there is no opening or `full` is null. */
  fullOpening: string | null;
  /** The component written from its types alone, with no value a function of the module makes, for the trial's last tries: first with its required props, then with the optional ones too (a second equal to the first is left out). Empty when none can be written; a callback's takers hand nothing on. */
  last: DescribedExample[];
  /** `alone` with each required prop that takes a function beside another kind written as that function. Omitted when that changes nothing. */
  called?: DescribedExample;
  /** Where `alone` is null for want of a value no example can write: `part`, its example with that value named, and `holder`, the component of its family that hands the value to a function, up to what the function returns and after it. Omitted when none gives every such value. */
  handed?: {
    holder: { name: string; opening: string; closing: string; imports: string[] };
    part: DescribedExample;
  };
  /** The props but `children` that take an element, in the order declared. Omitted when none. */
  slots?: string[];
  /** What a button takes that React's types give this component and its own do not name: kit props where its drawing is a button. Omitted when none. */
  asButton?: DescribedProp[];
  /** The first prop one of whose string values is `click`: how a person opens it. Omitted when none. */
  clicked?: string;
  /** The calls that show it or add an item to what it holds. Omitted when none. */
  pushes?: Push[];
  /** React draws only its subclass: a class component with no `render`. */
  base?: true;
  /** For a component the source passes on from another package: that package's components that hold an element, in its export order, which the trial tries around it. None is a kit component: the kit offers one as a helper once a written example imports it. Omitted when none. */
  outer?: DescribedComponent[];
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
  /** The hooks, then the functions an example calls to make a prop's value or add an item, and the values it gives a prop. The trial adds, as `component`, each `outer` component a written example imports. */
  helpers: {
    name: string;
    import: { from: string; name: string };
    kind: 'hook' | 'function' | 'value' | 'component';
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
