// What a package's or a project's TypeScript types say about its exports, as plain facts. The
// domain keeps these shapes; `ports/types.ts` offers them to the type reader, which answers them
// from the type checker. The React front end reads only these facts.

export type TypeKind = 'boolean' | 'number' | 'string' | 'array' | 'object' | 'callable' | 'other';

/** What one type takes, as React's and TypeScript's rules need it. */
export type TypeFacts = {
  /** Its string literals, in the order TypeScript lists the union's members. */
  literals: string[];
  /** The kind of every other branch, each once, sorted. `false` beside string literals with no `true` is the off state, as leaving the prop out, and is no branch. An intersection whose parts are all objects is `object`. An object with a required member that the empty array is assignable to (an iterable) is `array` too. A template literal is no plain string: `other`. */
  kinds: TypeKind[];
  /** What a callable returns: `node` or `element` when its first call signature's return passes that test, else the kinds every call signature returns, as `kinds` says them; `[]` for `void`, `any`, `unknown` and a type that is no callable. */
  returns: TypeKind[] | 'node' | 'element';
  /** A string a template literal member of it takes, of the first such member: each `${number}` hole `0`, any other hole a short word. */
  sample?: string;
  /** It is assignable to React's node type, and a string and React's element type are assignable to it. */
  node: boolean;
  /** It is assignable to React's element type. */
  element: boolean;
  /** It is assignable to React's element type type, and React's component type is assignable to it. */
  elementType: boolean;
  /** It is `elementType` and a string tag (`'svg'`) is assignable to it: React's element type takes one, a component type does not. */
  takesTag: boolean;
  /** It is, or its union holds, a type parameter. */
  generic: boolean;
  /** `any`, `unknown`, or a TypeScript enum member (JSX takes no string for it), or a JavaScript prop nothing declares: nothing the kit can say. */
  unknown: boolean;
  /** A branch is a TypeScript enum member: JSX names none, so only `undefined as never` takes it. */
  enumeration: boolean;
  /** The key of the type's own declaration (its alias's symbol, else its symbol), equal wherever that type is used; '' for a primitive, a literal, an anonymous type or a union. */
  named: string;
  /** The key of that declaration whatever its type arguments: equal for `Bag<string>` and `Bag<T>`; '' where `named` is, and for a declaration only TypeScript's lib or React's types hold. */
  family: string;
  /** An empty object literal is assignable to it. */
  takesEmpty: boolean;
  /** React's element type is assignable to it, and it is no `unknown`: `ReactNode` and `ReactNode | ((bag) => ReactElement)` both take an element. */
  takesElement: boolean;
  /** Read for `children` only, [] elsewhere: the alternatives it takes as elements, each the ordered `family` keys of the props types its elements name (`ReactElement<RowProps<T>>`, a list of them, a tuple); [] for an element that names none (a bare `ReactElement`) and for a function. */
  elements: string[][];
  /** The members of an object type a literal is written with, in declaration order: the required ones, and the optional booleans named `default` and a capital letter (React's name for an initial state). A member's own type has its members too, one more level down none has. Omitted when there are none, for a class (its private members), for a type TypeScript's lib or React declares (but for React's ref object, whose one member is `current`), and where `global` is `element`. */
  members?: PropFacts[];
  /** What an array holds, and what a record (`kinds` say `object`) holds under any string key. Omitted for a tuple. */
  item?: TypeFacts;
  /** The class of TypeScript's lib whose `new <name>(…)` makes it, with the required parameters of its first construct signature. Omitted where `global` is set: the page makes its elements. */
  constructs?: { name: string; params: PropFacts[] };
  /** A branch TypeScript's DOM lib declares takes an element of the page (`element`), or a ref object's `current` typed by such a branch does (`ref`). `element` wins where both do. */
  global?: 'element' | 'ref';
  /** React's `CSSProperties` is assignable to it and it has the member `color` (`object` has none). */
  takesStyle?: true;
  /** For a callable that returns a node or an element, its first parameter: its `named` key ('' as `named` says) and, for a required prop, the components whose props declare its every member and every member of each object member one level down, in export order, never the prop's own component. Omitted with no parameter. */
  handed?: { named: string; fits: string[] };
};

/**
 * A call that adds an item to what a component holds. `of` is the required prop whose value it is
 * called on, '' for an export; `path` the names to it (the member's, or the export's and its
 * member's); `argument` is `words` for a string or a node, else the optional members, of kind
 * string or node, of the object it takes. `from` is the package an export is imported from when it
 * is none of the read's own exports: the package whose component the component renders.
 */
export type Push = {
  of: string;
  path: string[];
  argument: 'words' | string[];
  from?: string;
};

export type DocTag = { name: string; text: string };

export type PropFacts = {
  name: string;
  optional: boolean;
  /** Of the type without `null` and `undefined`. */
  type: TypeFacts;
  /** Every declaration sits in React's own type files. */
  fromReact: boolean;
  /** The interfaces or type aliases whose bodies declare it, each once, sorted. */
  declaredBy: string[];
  /** One key per place it is declared: equal for every component that takes it from that place. */
  declaration: string;
  doc: string;
  tags: DocTag[];
  /** Read for a member of an object only: its declared type holds `null`, which `type` leaves out. */
  nullable?: true;
  /** The same-module value exports, no component and no callable, whose type is assignable to it, in export order, each written as it is (a class as the class): for an optional prop of a `<X>Provider` component typed by a named object, and for a required prop of any component whose kinds hold `object` and that is not React's, not unknown and takes no empty object. Omitted when none. */
  fits?: string[];
  /** The same-module classes (`ExportFacts.constructs`) whose instance is assignable to it, in export order, each written `new <name>(…)`: for a prop, required or not, whose kinds hold `object` and that is not React's, not unknown and takes no empty object. Omitted when none. */
  instances?: string[];
};

export type ExportFacts = {
  name: string;
  /** The module of the request it is read from: the first that exports it. */
  module: string;
  /** One key per value: equal for two exports, or an export and a static member, that hold one value. */
  key: string;
  /** It is assignable to React's component type (a function or class component, or an exotic one). */
  component: boolean;
  callable: boolean;
  /** A class `new` makes, no abstract one; false for a component. Its `params`, `argument` and `rest` are its first construct signature's. */
  constructs: boolean;
  /** A component class whose `render` nothing but React's types declares: React draws only its subclass. Known limit: a class that draws and whose declaration file leaves out its `render` reads as a base too. Not covered: a script class whose parent the checker types loosely. */
  base: boolean;
  /** For a component: the calls that add an item to what it holds, its required props' first, then the exports (no component, no hook) declared in the folder of its declaration, and, when there are none of either, those declared in the folder of a package component that declaration renders; [] for others. */
  pushes: Push[];
  /** React's context shape: it has members `Provider` and `Consumer`. */
  context: boolean;
  /** The props of the first parameter of each call or construct signature, in declaration order; [] for an export that is no component. */
  signatures: PropFacts[][];
  /** Its static members whose name starts with a capital letter and that are components; one level, in declaration order. */
  members: ExportFacts[];
  doc: string;
  tags: DocTag[];
  /** The `named` key of the export's own type, for an export that is no component; '' for a component. */
  valueType: string;
  /** The `family` of what its first call signature returns, for an export that is no component; '' otherwise and in a script module. */
  makes: string;
  /** Where it `makes` a family or `constructs`: the props of that signature's first parameter when that is a required plain object (kinds `object` alone); [] otherwise. */
  params: PropFacts[];
  /** Where it `makes` a family or `constructs`: that first parameter itself when it is no required plain object, passed whole; optional when marked so, given a default or a rest. null otherwise. */
  argument: PropFacts | null;
  /** Where it `makes` a family or `constructs`: its other required parameters after the first, in order; [] otherwise. */
  rest: PropFacts[];
  /** The `family` of its last signature's props type, then of every interface it extends, nearest first; [] for an export that is no component, a props type that is anonymous, and a script module. */
  propsFamilies: string[];
};

export type TypeRequest = {
  kind: 'npm' | 'repo';
  /** Package specifiers (`npm`), or project paths with their extension (`repo`), main first. */
  modules: string[];
};

export type ReadTypes = {
  /** Each value once, in module order, then in the order TypeScript lists a module's exports. */
  exports: ExportFacts[];
  /** Modules of the request that did not resolve. */
  missing: string[];
};
