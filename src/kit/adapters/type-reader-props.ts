// The props of a signature and the facts of their types, for the type reader (`type-reader.ts`):
// the members of TypeScript's unstable sync API it calls, typed here, and the rules that turn a
// checker's types into the plain facts of `src/compile`.

import type { DocTag, PropFacts, TypeFacts } from '../../compile/index.ts';
import type { JsNode, JsReading } from './js-props.ts';

type TypeKind = TypeFacts['kinds'][number];

// The members of the unstable API the reader calls, and nothing more.

export type TsHandle = {
  readonly path: string;
  readonly index: number;
  resolve(): JsNode | undefined;
};

export type TsSymbol = {
  readonly id: number;
  readonly name: string;
  readonly flags: number;
  readonly declarations: readonly TsHandle[];
  getParent(): TsSymbol | undefined;
};

export type TsType = {
  readonly id: number;
  readonly flags: number;
  readonly value?: unknown;
  getSymbol(): TsSymbol | undefined;
  getAliasSymbol(): TsSymbol | undefined;
  getAliasTypeArguments(): readonly TsType[];
  getTypes(): readonly TsType[] | undefined;
  isUnionType(): boolean;
  isIntersectionType(): boolean;
  isObjectType(): boolean;
  isTypeParameter(): boolean;
};

export type TsSignature = { readonly id: number; readonly typeParameters?: readonly number[] };

export type TsChecker = {
  getSymbolAtPosition(file: string, positions: readonly number[]): (TsSymbol | undefined)[];
  getSymbolAtLocation(node: JsNode): TsSymbol | undefined;
  getAliasedSymbol(symbol: TsSymbol): TsSymbol;
  isUnknownSymbol(symbol: TsSymbol): boolean;
  getExportsOfModule(symbol: TsSymbol): readonly TsSymbol[];
  getTypeOfSymbol(symbols: readonly TsSymbol[]): (TsType | undefined)[];
  getSignaturesOfType(type: TsType, kind: number): readonly TsSignature[];
  getResolvedSignature(node: JsNode): TsSignature | undefined;
  getReturnTypeOfSignature(signature: TsSignature): TsType | undefined;
  getParameterType(signature: TsSignature, index: number): TsType | undefined;
  getPropertiesOfType(type: TsType): readonly TsSymbol[];
  getNonNullableType(type: TsType): TsType | undefined;
  getConstraintOfTypeParameter(type: TsType): TsType | undefined;
  getStringType(): TsType;
  isTypeAssignableTo(source: TsType, target: TsType): boolean;
  isArrayType(type: TsType): boolean;
  isTupleType(type: TsType): boolean;
  getDocumentationCommentOfSymbol(symbol: TsSymbol): string;
  getJsDocTagsOfSymbol(symbol: TsSymbol): readonly { name: string; text?: string | undefined }[];
};

export type SyncModule = {
  SignatureKind: { Call: number; Construct: number };
  SymbolFlags: {
    Alias: number;
    Optional: number;
    Value: number;
    Interface: number;
    Class: number;
    TypeAlias: number;
  };
  TypeFlags: {
    Any: number;
    Unknown: number;
    Void: number;
    Never: number;
    StringLiteral: number;
    BooleanLiteral: number;
    NumberLike: number;
    EnumLiteral: number;
  };
};

/** React's types the probe declares as values, in the order of the probe's last line. */
export const REACT_VALUES = [
  'node',
  'element',
  'elementType',
  'component',
  'plainComponent',
] as const;

export type Reading = {
  checker: TsChecker;
  ts: SyncModule;
  react: Record<(typeof REACT_VALUES)[number], TsType>;
  string: TsType;
  /** React's types folder, lower case with a closing slash: the checker's paths are canonical. */
  reactDir: string;
  types: Map<number, TypeFacts>;
  props: Map<number, PropFacts>;
  js: JsReading;
};

/** The members of a union, or the type alone. */
const branches = (type: TsType): readonly TsType[] =>
  type.isUnionType() ? (type.getTypes() ?? []) : [type];

/** The kind of one branch that is no string literal. */
function kindOf(reading: Reading, part: TsType): TypeKind {
  const { checker, ts } = reading;
  if ((part.flags & ts.TypeFlags.BooleanLiteral) !== 0) return 'boolean';
  if ((part.flags & ts.TypeFlags.NumberLike) !== 0) return 'number';
  if (checker.isTypeAssignableTo(part, reading.string)) return 'string';
  if (checker.getSignaturesOfType(part, ts.SignatureKind.Call).length > 0) return 'callable';
  if (checker.isArrayType(part) || checker.isTupleType(part)) return 'array';
  if (part.isObjectType()) return 'object';
  if (part.isIntersectionType() && (part.getTypes() ?? []).every((one) => one.isObjectType())) {
    return 'object';
  }
  return 'other';
}

/**
 * The kinds the first call signature of a callable branch returns; `void`, `any`, `unknown` and
 * `never` are no kind. Read branch by branch, never through `typeFacts`, so a type that returns
 * itself ends.
 */
function returnsOf(reading: Reading, parts: readonly TsType[]): TypeKind[] {
  const { checker, ts } = reading;
  for (const part of parts) {
    const [signature] = checker.getSignaturesOfType(part, ts.SignatureKind.Call);
    if (signature === undefined) continue;
    const returned = checker.getReturnTypeOfSignature(signature);
    const none = ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Void | ts.TypeFlags.Never;
    // Before `NonNullable`, which makes `unknown` the empty object type.
    if (returned === undefined || (returned.flags & none) !== 0) return [];
    const kinds = branches(checker.getNonNullableType(returned) ?? returned)
      .filter((one) => (one.flags & none) === 0)
      .map((one) => kindOf(reading, one));
    return [...new Set(kinds)].sort();
  }
  return [];
}

export function typeFacts(reading: Reading, raw: TsType): TypeFacts {
  const known = reading.types.get(raw.id);
  if (known !== undefined) return known;
  const { checker, ts, react } = reading;
  const type = checker.getNonNullableType(raw) ?? raw;
  // A type parameter takes what its constraint takes.
  const held = (type.isTypeParameter() && checker.getConstraintOfTypeParameter(type)) || type;
  const parts = branches(held);
  const isLiteral = (part: TsType): boolean => (part.flags & ts.TypeFlags.StringLiteral) !== 0;
  const literals = parts.flatMap((part) =>
    isLiteral(part) && typeof part.value === 'string' ? [part.value] : [],
  );
  // `false` beside literals with no `true` is the off state, as leaving the prop out.
  const offState =
    literals.length > 0 && !parts.some((part) => part.value === true)
      ? (part: TsType): boolean => part.value === false
      : (): boolean => false;
  const kinds = new Set(
    parts
      .filter((part) => !isLiteral(part) && !offState(part))
      .map((part) => kindOf(reading, part)),
  );
  const facts: TypeFacts = {
    literals,
    kinds: [...kinds].sort(),
    returns: kinds.has('callable') ? returnsOf(reading, parts) : [],
    node:
      checker.isTypeAssignableTo(type, react.node) &&
      checker.isTypeAssignableTo(reading.string, type) &&
      checker.isTypeAssignableTo(react.element, type),
    element: checker.isTypeAssignableTo(type, react.element),
    elementType:
      checker.isTypeAssignableTo(held, react.elementType) &&
      checker.isTypeAssignableTo(react.plainComponent, held),
    generic: branches(type).some((part) => part.isTypeParameter()),
    // Every type is assignable to `any` and `unknown`: what they take is not declared. JSX takes no
    // string for an enum's member.
    unknown:
      ((raw.flags | type.flags) & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) !== 0 ||
      parts.some((part) => (part.flags & ts.TypeFlags.EnumLiteral) !== 0),
  };
  reading.types.set(raw.id, facts);
  return facts;
}

export function tagsOf(checker: TsChecker, symbol: TsSymbol): DocTag[] {
  return checker
    .getJsDocTagsOfSymbol(symbol)
    .map((tag) => ({ name: tag.name, text: tag.text ?? '' }));
}

/** The interfaces or type aliases whose bodies declare a prop. */
function declaredBy(reading: Reading, symbol: TsSymbol): string[] {
  const { checker, ts } = reading;
  const parent = symbol.getParent();
  if (
    parent !== undefined &&
    (parent.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.Class)) !== 0
  ) {
    return [parent.name];
  }
  const holders = ts.SymbolFlags.Interface | ts.SymbolFlags.Class | ts.SymbolFlags.TypeAlias;
  const names = new Set<string>();
  for (const handle of symbol.declarations) {
    const node = handle.resolve();
    // An interface holds its member; a type alias holds the type literal that holds it.
    for (const around of [node?.parent, node?.parent?.parent]) {
      const name = around?.name;
      const holder = name === undefined ? undefined : checker.getSymbolAtLocation(name);
      if (holder !== undefined && (holder.flags & holders) !== 0) {
        names.add(holder.name);
        break;
      }
    }
  }
  return [...names].sort();
}

function propFacts(reading: Reading, symbol: TsSymbol, type: TsType): PropFacts {
  const known = reading.props.get(symbol.id);
  if (known !== undefined) return known;
  const { checker, ts } = reading;
  const declarations = symbol.declarations;
  const first = declarations[0];
  const facts: PropFacts = {
    name: symbol.name,
    optional: (symbol.flags & ts.SymbolFlags.Optional) !== 0,
    type: typeFacts(reading, type),
    fromReact:
      declarations.length > 0 &&
      declarations.every((handle) => handle.path.toLowerCase().startsWith(reading.reactDir)),
    declaredBy: declaredBy(reading, symbol),
    declaration: first === undefined ? '' : `${first.path}:${first.index}`,
    doc: checker.getDocumentationCommentOfSymbol(symbol),
    tags: tagsOf(checker, symbol),
  };
  reading.props.set(symbol.id, facts);
  return facts;
}

/** Each symbol with its type, in order; one the checker gives no type is left out. */
export function typed(checker: TsChecker, symbols: readonly TsSymbol[]): [TsSymbol, TsType][] {
  const types = checker.getTypeOfSymbol(symbols);
  return symbols.flatMap((symbol, index): [TsSymbol, TsType][] => {
    const type = types[index];
    return type === undefined ? [] : [[symbol, type]];
  });
}

/** The call and construct signatures of a type, of each member of a union. */
export function signaturesOf(reading: Reading, type: TsType): TsSignature[] {
  const { checker, ts } = reading;
  return branches(type).flatMap((one) => [
    ...checker.getSignaturesOfType(one, ts.SignatureKind.Call),
    ...checker.getSignaturesOfType(one, ts.SignatureKind.Construct),
  ]);
}

/**
 * A type's properties. An `Omit` or `Pick` whose properties are only an index signature (it was
 * taken over a type that holds `any`) has its first argument's, without the keys it names.
 */
function propertiesOf(reading: Reading, type: TsType): readonly TsSymbol[] {
  const { checker } = reading;
  const own = checker.getPropertiesOfType(type);
  if (own.length > 0) return own;
  const alias = type.getAliasSymbol()?.name;
  const [from, keys] = type.getAliasTypeArguments();
  if ((alias !== 'Omit' && alias !== 'Pick') || from === undefined || keys === undefined)
    return own;
  const left = new Set(branches(keys).map((key) => key.value));
  return checker.getPropertiesOfType(from).filter((property) => !left.has(property.name));
}

/**
 * The props of a signature's first parameter. Of a union, every branch's: the ones every branch
 * has with the union of their types, then each other one: the first branch's as it declares them,
 * the other branches' optional.
 */
export function propsOf(reading: Reading, signature: TsSignature): PropFacts[] {
  const { checker } = reading;
  const props = checker.getParameterType(signature, 0);
  if (props === undefined) return [];
  const read = (symbols: readonly TsSymbol[]): PropFacts[] =>
    typed(checker, symbols).map(([symbol, type]) => propFacts(reading, symbol, type));
  const all = read(propertiesOf(reading, props));
  if (!props.isUnionType()) return all;
  const names = new Set(all.map((prop) => prop.name));
  branches(props).forEach((branch, index) => {
    const more = propertiesOf(reading, branch).filter((property) => !names.has(property.name));
    for (const prop of read(more)) {
      names.add(prop.name);
      // A use with the first branch's required props is a valid use of that branch.
      all.push(index === 0 ? prop : { ...prop, optional: true });
    }
  });
  return all;
}
