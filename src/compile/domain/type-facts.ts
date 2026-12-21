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
  /** For an optional prop of a `<X>Provider` component typed by a named object: the same-module value exports, no component and no callable, whose type is assignable to it, in export order. Omitted when none. */
  fits?: string[];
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
  /** Where it `makes` a family: the props of that signature's first parameter when that is a required plain object (kinds `object` alone); [] otherwise. */
  params: PropFacts[];
  /** Where it `makes` a family: that first parameter itself when it is no required plain object, passed whole; optional when marked so, given a default or a rest. null otherwise. */
  argument: PropFacts | null;
  /** Where it `makes` a family: its other required parameters after the first, in order; [] otherwise. */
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
