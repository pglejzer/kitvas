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
  /** Where `returns` holds `object`: the facts of what its first call signature returns, with what a value of that is written with. */
  result?: TypeFacts;
  /** A string a template literal member of it takes, of the first such member: each `${number}` hole `0`, any other hole a short word. */
  sample?: string;
  /** The first number it takes, of a type that takes some numbers only (`12 | 24`). */
  number?: number;
  /** It is assignable to React's node type, and a string and React's element type are assignable to it. */
  node: boolean;
  /** It is assignable to React's element type. */
  element: boolean;
  /** It is assignable to React's element type type, and React's component type is assignable to it. */
  elementType: boolean;
  /** It is `elementType` and a string tag (`'svg'`) is assignable to it: React's element type takes one, a component type does not. Or it is no `elementType` and takes a string or a Vue component, as Vue's `<component :is>` does. */
  takesTag: boolean;
  /** It is assignable to React's element type type and takes no plain component: a branch is a component only React makes (a forwarded ref's, a memo's). */
  takesExotic?: true;
  /** It is, or its union holds, a type parameter. */
  generic: boolean;
  /** `any`, `unknown`, or a TypeScript enum member (JSX takes no string for it), or a JavaScript prop nothing declares: nothing the kit can say. */
  unknown: boolean;
  /** A branch is a TypeScript enum member: JSX names none, so only `undefined as never` takes it. */
  enumeration: boolean;
  /** The key of the type's own declaration (its alias's symbol, else its symbol), equal wherever that type is used; '' for a primitive, a literal, an anonymous type or a union. */
  named: string;
  /** The key of that declaration whatever its type arguments: equal for `Bag<string>` and `Bag<T>`, and for an interface that extends `Bag<T>` alone and adds no member; '' where `named` is, and for a declaration only TypeScript's lib or React's types hold. */
  family: string;
  /** An empty object literal is assignable to it. */
  takesEmpty: boolean;
  /** React's element type is assignable to it, and it is no `unknown`: `ReactNode` and `ReactNode | ((bag) => ReactElement)` both take an element. */
  takesElement: boolean;
  /** Read for `children` only, [] elsewhere: the alternatives it takes as elements, each the ordered `family` keys of the props types its elements name (`ReactElement<RowProps<T>>`, a list of them, a tuple); [] for an element that names none (a bare `ReactElement`) and for a function. */
  elements: string[][];
  /** The members of an object type a literal is written with, in declaration order: the required ones, and the optional booleans named `default` and a capital letter (React's name for an initial state), arrays, plain strings, unions that hold a string or hold only string literals and numbers, and functions that return a node or an element, which only a full example writes. A member's own type has its members too, one more level down none has. Omitted when there are none, for a class (its private members), for a type TypeScript's lib or React declares (but for React's ref object, whose one member is `current`), and where `global` is set. */
  members?: PropFacts[];
  /** What an array holds (of several arrays, the first whose item is not `any` or `unknown`), and what a record (`kinds` say `object`) holds under any string key. Omitted for a tuple. */
  item?: TypeFacts;
  /** What each place of a tuple holds. Omitted beside another branch, where a tuple is no kind. */
  tuple?: TypeFacts[];
  /** The class of TypeScript's lib whose `new <name>(…)` makes it, with the required parameters of its first construct signature. Omitted where `global` is set: the page makes its elements. */
  constructs?: { name: string; params: PropFacts[] };
  /** A branch TypeScript's DOM lib declares takes the page's body or is the element of one tag (`element`), takes the page's window (`window`), or a ref object's `current` typed by an element's branch does (`ref`). The first of these that holds. */
  global?: 'element' | 'window' | 'ref';
  /** React's `CSSProperties` is assignable to it and it has the member `color` (`object` has none). */
  takesStyle?: true;
  /** For a callable that returns a node or an element, its first parameter: its `named` key ('' as `named` says) and, for a required prop, the components whose props declare its every member and every member of each object member one level down, in export order, never the prop's own component. Omitted with no parameter. */
  handed?: { named: string; fits: string[] };
};

/**
 * A call that adds an item to what a component holds, or shows the component. `of` is the required
 * prop whose value it is called on, '' for an export, 'ref' for the component's own method that
 * shows it; `path` the names to it (the member's, or the export's and its member's); `argument` is
 * `words` for a string or a node, else the optional members, of kind string or node, of the object
 * it takes; of a method that shows, `event` or `nothing`. `from` is the package an export is
 * imported from when it is none of the read's own exports: the package whose component the
 * component renders.
 */
export type Push = {
  of: string;
  path: string[];
  argument: 'words' | 'event' | 'nothing' | string[];
  from?: string;
};

export type DocTag = { name: string; text: string };

export type PropFacts = {
  name: string;
  /** Of a form (`title-*`) that holds numbers only: the first name it stands for, `title-1`. */
  first?: string;
  optional: boolean;
  /** Of the type without `null` and `undefined`. */
  type: TypeFacts;
  /**
   * That type as TypeScript writes it, a long one cut, then what each own type it names holds; for an
   * own prop of a component whose kind does not say what it takes.
   */
  takes?: string;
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
  /** The same-module value exports, no component and no callable, whose type is assignable to it, in export order, each written as it is (a class as the class): for an optional prop of a `<X>Provider` component typed by a named object, and for a required prop of any component whose kinds hold `object` and that is not React's, not unknown and takes no empty object. Such a required prop also has, after them, `<Value>.<member>` for each member that fits it of a plain object that does not. Omitted when none. */
  fits?: string[];
  /** The same-module classes (`ExportFacts.constructs`) whose instance is assignable to it, in export order, each written `new <name>(…)`: for a prop, required or not, whose kinds hold `object` and that is not React's, not unknown and takes no empty object. Omitted when none. */
  instances?: string[];
  /** What hands a value of it on: each member of the object a render function of another component is handed (`prop`, of the component with that `key`) whose type, no `any` and no `unknown`, is assignable to it, in export order. For a required prop as `fits` says, with no `fits`, no `instances` and no members a literal is written with. Omitted when none. */
  handedBy?: { key: string; prop: string; member: string }[];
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
  /** For a component: its own method that shows it (`show`, else `open`, else `toggle`, of what its `ref` gets, no element's, taking a click's event or nothing), then the calls that add an item to what it holds, its required props' first, then the exports (no component, no hook) declared in the folder of its declaration, and, when there are none of either, those declared in the folder of a package component that declaration renders; [] for others. */
  pushes: Push[];
  /** React's context shape: it has members `Provider` and `Consumer`. */
  context: boolean;
  /** The props of the first parameter of each call or construct signature, in declaration order; [] for an export that is no component. */
  signatures: PropFacts[][];
  /** The members whose name starts with a capital letter and that are components, of a component (its static ones) or of an object no one calls, constructs or reads as a context; one level, in declaration order. */
  members: ExportFacts[];
  doc: string;
  tags: DocTag[];
  /** The `named` key of the export's own type, for an export that is no component; '' for a component. */
  valueType: string;
  /** For a callable that is no component: how it is called and what it gives, the names an object it gives holds. Omitted otherwise, and in a script module. */
  called?: string;
  /** The `family` of what its first call signature returns, or of a class's instance where it `constructs`, for an export that is no component; '' otherwise and in a script module. */
  makes: string;
  /** Where it `makes` a family or `constructs`: the props of that signature's first parameter when that is a required plain object (kinds `object` alone); [] otherwise. */
  params: PropFacts[];
  /** That first parameter is a required plain object, whose props `params` holds: the call gives one even where each prop is optional. Omitted otherwise. */
  takesObject?: true;
  /** Where it `makes` a family or `constructs`: that first parameter itself when it is no required plain object, passed whole; optional when marked so, given a default or a rest. null otherwise. */
  argument: PropFacts | null;
  /** Where it `makes` a family or `constructs`: its other required parameters after the first, in order; [] otherwise. */
  rest: PropFacts[];
  /** Where it `makes` a family or `constructs`: that signature has type parameters of its own. Omitted otherwise. */
  generic?: true;
  /** The `family` of its last signature's props type, then of every interface it extends, nearest first; [] for an export that is no component, a props type that is anonymous, and a script module. */
  propsFamilies: string[];
  /** For a component export that is another package's component passed on: that package, as an import names it. It is one when that package declares it (a re-export), or when its declaration is initialised with a name, or a member path of one, imported from that package (`const Part = Other.Part`). Omitted otherwise, for a static member, in a declaration file that types it `typeof Other.Part`, and for React's own. */
  passes?: string;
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
