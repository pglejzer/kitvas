// The props of a signature and the facts of their types, for the type reader (`type-reader.ts`):
// the rules that turn a checker's types (`type-reader-api.ts`) into the plain facts of
// `src/compile`.

import type { DocTag, ExportFacts, PropFacts, TypeFacts } from '../../compile/index.ts';
import type { JsReading } from './js-props.ts';
import type { SyncModule, TsChecker, TsSignature, TsSymbol, TsType } from './type-reader-api.ts';
import { typesOf } from './type-reader-checker.ts';
import { withElements } from './type-reader-elements.ts';
import { type ValueFacts, withValues } from './type-reader-values.ts';

type TypeKind = TypeFacts['kinds'][number];

/** React's types the probe declares as values, in the order of the probe's last line. */
export const REACT_VALUES = [
  'node',
  'element',
  'elementType',
  'component',
  'plainComponent',
  'plainFunction',
  'tag',
  'style',
] as const;

type Declared = Pick<PropFacts, 'declaredBy' | 'doc' | 'tags'>;

export type Reading = {
  checker: TsChecker;
  ts: SyncModule;
  react: Record<(typeof REACT_VALUES)[number], TsType>;
  string: TsType;
  /** The type of an empty object literal. */
  empty: TsType;
  /** An array that holds nothing: `never[]`. */
  none: TsType;
  /** The type of the page's body element. */
  body: TsType;
  /** The type of the page's window. */
  window: TsType;
  /** React's types folder, lower case with a closing slash: the checker's paths are canonical. */
  reactDir: string;
  /** The folder of TypeScript's own lib files, as `reactDir`. */
  libDir: string;
  types: Map<number, TypeFacts>;
  /** What a value of a type is written with, by `type:level` (`withValues`). */
  values: Map<string, ValueFacts>;
  /** By `symbol:level`: a member's facts end at a depth its own prop's do not. */
  props: Map<string, PropFacts>;
  /** What a prop's declarations say, by `path:index` of each: one prop reaches us as many symbols. */
  declared: Map<string, Declared>;
  js: JsReading;
};

/** The members of a union, or the type alone. */
export const branches = (type: TsType): readonly TsType[] =>
  type.isUnionType() ? typesOf(type) : [type];

/** A type parameter types it, alone or as a member of its union (a polymorphic `as`). */
const byParameter = (type: TsType): boolean =>
  branches(type).some((part) => part.isTypeParameter());

/** The kind of one branch that is no string literal. */
export function kindOf(reading: Reading, part: TsType): TypeKind {
  const { checker, ts } = reading;
  if ((part.flags & ts.TypeFlags.BooleanLiteral) !== 0) return 'boolean';
  if ((part.flags & ts.TypeFlags.NumberLike) !== 0) return 'number';
  // A template literal takes only the strings it spells: no plain string.
  if ((part.flags & ts.TypeFlags.TemplateLiteral) !== 0) return 'other';
  if (checker.isTypeAssignableTo(part, reading.string)) return 'string';
  // A call signature a plain function does not fit (a component React makes) takes no value to write.
  if (checker.getSignaturesOfType(part, ts.SignatureKind.Call).length > 0) {
    return checker.isTypeAssignableTo(reading.react.plainFunction, part) ? 'callable' : 'other';
  }
  if (checker.isArrayType(part) || checker.isTupleType(part)) return 'array';
  if (part.isObjectType()) return 'object';
  if (part.isIntersectionType() && typesOf(part).every((one) => one.isObjectType())) {
    return 'object';
  }
  return 'other';
}

/**
 * An intersection with a part that is no object and that the intersection does not take holds no
 * value (an element joined with a string, as joining with React's node spreads it): it is no
 * branch. A string joined with the empty object is still every string.
 */
const holdsNone = ({ checker }: Reading, part: TsType): boolean =>
  part.isIntersectionType() &&
  typesOf(part).some(
    (one) =>
      !one.isObjectType() && !one.isTypeParameter() && !checker.isTypeAssignableTo(one, part),
  );

/** It is assignable to React's node type, and a string and React's element type are assignable to it. */
const isNode = ({ checker, react, string }: Reading, type: TsType): boolean =>
  checker.isTypeAssignableTo(type, react.node) &&
  checker.isTypeAssignableTo(string, type) &&
  checker.isTypeAssignableTo(react.element, type);

const isElement = ({ checker, react }: Reading, type: TsType): boolean =>
  checker.isTypeAssignableTo(type, react.element);

/**
 * What the call signatures of the first callable branch return: `node` or `element` by the first
 * one's return, else the kinds every one returns (a value of an intersection of signatures is
 * called as each). `void`, `any`, `unknown` and `never` are no kind. Read branch by branch, never
 * through `typeFacts`, so a type that returns itself ends.
 */
function returnsOf(reading: Reading, parts: readonly TsType[]): TypeFacts['returns'] {
  const { checker, ts } = reading;
  const none = ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Void | ts.TypeFlags.Never;
  // Tested before `NonNullable`, which makes `unknown` the empty object type.
  const said = (type: TsType | undefined): type is TsType =>
    type !== undefined && (type.flags & none) === 0;
  for (const part of parts) {
    const signatures = checker.getSignaturesOfType(part, ts.SignatureKind.Call);
    if (signatures.length === 0) continue;
    const returned = signatures.map((signature) => checker.getReturnTypeOfSignature(signature));
    const [first] = returned;
    if (!said(first)) return [];
    const held = checker.getNonNullableType(first) ?? first;
    if (isNode(reading, held)) return 'node';
    if (isElement(reading, held)) return 'element';
    const each = returned.map((type) =>
      said(type)
        ? branches(checker.getNonNullableType(type) ?? type)
            .filter((one) => (one.flags & none) === 0)
            .map((one) => kindOf(reading, one))
        : [],
    );
    const kinds = each.reduce((all, one) => all.filter((kind) => one.includes(kind)));
    return [...new Set(kinds)].sort();
  }
  return [];
}

/** A string a template literal takes: each `${number}` hole `0`, any other hole a short word. */
function sampleOf(reading: Reading, template: TsType): string {
  const holes = typesOf(template);
  return (template.texts ?? [])
    .map((text, index) => {
      const hole = holes[index];
      if (hole === undefined) return text;
      return `${text}${(hole.flags & reading.ts.TypeFlags.NumberLike) !== 0 ? '0' : 'one'}`;
    })
    .join('');
}

/**
 * The key of a type its alias or a declaration of its own names: its id, so one generic declaration
 * keyed with other arguments, or a class against its instances, differs. '' for a primitive, a
 * literal, a union and an anonymous type (its symbol's name is the checker's own, `__type`).
 */
export function namedKey(type: TsType): string {
  const name = (type.getAliasSymbol() ?? type.getSymbol())?.name;
  if (name === undefined || name.startsWith('__') || type.isUnionType()) return '';
  return String(type.id);
}

/**
 * The key of the declaration `namedKey` keys, whatever its type arguments: its alias's or its
 * symbol's id. '' where `namedKey` is '', and for a declaration only TypeScript's lib or React's
 * types hold, so a function returning a date binds to no date prop.
 */
export function familyKey(reading: Reading, type: TsType): string {
  const symbol = type.getAliasSymbol() ?? type.getSymbol();
  if (symbol === undefined || namedKey(type) === '') return '';
  const outside = symbol.declarations.every((handle) => {
    const path = handle.path.toLowerCase();
    return path.startsWith(reading.libDir) || path.startsWith(reading.reactDir);
  });
  return outside ? '' : String(symbol.id);
}

/** An object with a required member that the empty array is assignable to (an iterable). */
const takesArray = ({ checker, ts, none }: Reading, part: TsType): boolean =>
  checker.isTypeAssignableTo(none, part) &&
  checker
    .getPropertiesOfType(part)
    .some((member) => (member.flags & ts.SymbolFlags.Optional) === 0);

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
      .filter((part) => !isLiteral(part) && !offState(part) && !holdsNone(reading, part))
      .flatMap((part): TypeKind[] => {
        const kind = kindOf(reading, part);
        return kind === 'object' && takesArray(reading, part) ? ['array', kind] : [kind];
      }),
  );
  const template = parts.find((part) => (part.flags & ts.TypeFlags.TemplateLiteral) !== 0);
  // Every type is assignable to `any` and `unknown`: what they take is not declared. JSX takes no
  // string for an enum's member.
  const enumeration = parts.some((part) => (part.flags & ts.TypeFlags.EnumLiteral) !== 0);
  const unknown =
    ((raw.flags | type.flags) & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) !== 0 || enumeration;
  const drawn = checker.isTypeAssignableTo(held, react.elementType);
  const elementType = drawn && checker.isTypeAssignableTo(react.plainComponent, held);
  const facts: TypeFacts = {
    literals,
    kinds: [...kinds].sort(),
    returns: kinds.has('callable') ? returnsOf(reading, parts) : [],
    node: isNode(reading, type),
    element: isElement(reading, type),
    elementType,
    takesTag: elementType && checker.isTypeAssignableTo(react.tag, held),
    generic: byParameter(type),
    unknown,
    enumeration,
    takesElement: !unknown && checker.isTypeAssignableTo(react.element, type),
    named: namedKey(held),
    family: familyKey(reading, held),
    takesEmpty: checker.isTypeAssignableTo(reading.empty, held),
    elements: [],
    // `other` is the call signature no plain function fits; a tag's name is no component.
    ...(drawn && !elementType && kinds.has('other') ? { takesExotic: true } : {}),
    ...(template === undefined ? {} : { sample: sampleOf(reading, template) }),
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

/** `level` is how many objects hold it: 0 for a prop, more for a member of its value. */
export function propFacts(reading: Reading, symbol: TsSymbol, type: TsType, level = 0): PropFacts {
  const known = reading.props.get(`${symbol.id}:${level}`);
  if (known !== undefined) return known;
  const { ts } = reading;
  const declarations = symbol.declarations;
  const first = declarations[0];
  const key = declarations.map((handle) => `${handle.path}:${handle.index}`).join(' ');
  let declared = reading.declared.get(key);
  if (declared === undefined) {
    declared = {
      declaredBy: declaredBy(reading, symbol),
      doc: reading.checker.getDocumentationCommentOfSymbol(symbol),
      tags: tagsOf(reading.checker, symbol),
    };
    if (declarations.length > 0) reading.declared.set(key, declared);
  }
  const optional = (symbol.flags & ts.SymbolFlags.Optional) !== 0;
  const fromReact =
    declarations.length > 0 &&
    declarations.every((handle) => handle.path.toLowerCase().startsWith(reading.reactDir));
  const own = withElements(reading, symbol.name, typeFacts(reading, type), type);
  const isNullable = (part: TsType): boolean => (part.flags & ts.TypeFlags.Null) !== 0;
  const facts: PropFacts = {
    name: symbol.name,
    optional,
    // An example never writes an optional attribute of React's: its value is not read.
    type: optional && fromReact ? own : withValues(reading, own, type, level),
    fromReact,
    declaredBy: declared.declaredBy,
    declaration: first === undefined ? '' : `${first.path}:${first.index}`,
    doc: declared.doc,
    tags: declared.tags,
    ...(level > 0 && branches(type).some(isNullable) ? { nullable: true } : {}),
  };
  reading.props.set(`${symbol.id}:${level}`, facts);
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

export const isGeneric = (signature: TsSignature): boolean =>
  (signature.typeParameters?.length ?? 0) > 0;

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
 * A prop of `owner`. Of an intersection whose joined property is `any` or `unknown` (`any` takes
 * the place of every member's type), the facts of the first member that types it otherwise, with
 * the joined property's optional flag: a use is held to each member's type.
 */
function typedBy(reading: Reading, owner: TsType, symbol: TsSymbol, type: TsType): PropFacts {
  const facts = propFacts(reading, symbol, type);
  if (!facts.type.unknown || !owner.isIntersectionType()) return facts;
  for (const member of typesOf(owner)) {
    const named = propertiesOf(reading, member).filter((one) => one.name === symbol.name);
    for (const [own, ownType] of typed(reading.checker, named)) {
      const found = propFacts(reading, own, ownType);
      if (!found.type.unknown) return { ...found, optional: facts.optional };
    }
  }
  return facts;
}

/**
 * The props of a signature's first parameter. Of a union, every branch's: the ones every branch
 * has with the union of their types, then each other one, the other branches' optional. A prop
 * the branch requiring the fewest props requires is that branch's, required and of its type there:
 * the least a use must give is the plainest valid use. On a tie, the first branch whose every
 * required prop takes a string, number, boolean or array, whatever else it takes (a node does), as
 * TypeScript lists the union, else the first. Only the props whose types `keep` takes are read.
 */
export function propsOf(
  reading: Reading,
  signature: TsSignature,
  keep: (type: TsType) => boolean = () => true,
): PropFacts[] {
  const { checker } = reading;
  const props = checker.getParameterType(signature, 0);
  if (props === undefined) return [];
  const read = (owner: TsType, symbols: readonly TsSymbol[]): PropFacts[] =>
    typed(checker, symbols)
      .filter(([, type]) => keep(type))
      .map(([symbol, type]) => typedBy(reading, owner, symbol, type));
  const all = read(props, propertiesOf(reading, props));
  if (!props.isUnionType()) return all;
  const needed = (branch: TsType): PropFacts[] =>
    typed(checker, propertiesOf(reading, branch))
      .map(([symbol, type]) => typedBy(reading, branch, symbol, type))
      .filter((facts) => !facts.optional);
  const parts = branches(props);
  const counts = parts.map((branch) => needed(branch).length);
  const fewest = Math.min(...counts);
  const plain = (branch: TsType): boolean =>
    needed(branch).every(({ type }) =>
      type.kinds.some((kind) => ['array', 'boolean', 'number', 'string'].includes(kind)),
    );
  const ties = counts.flatMap((count, at) => (count === fewest ? [at] : []));
  const index = ties.find((at) => plain(parts[at] as TsType)) ?? ties[0] ?? 0;
  const first = parts[index];
  const others = parts.filter((_, at) => at !== index);
  const own = first === undefined ? [] : read(first, propertiesOf(reading, first));
  // The union's own prop is optional where a branch has it optional, of every branch's type.
  const required = new Map(own.filter((prop) => !prop.optional).map((prop) => [prop.name, prop]));
  const names = new Set(all.map((prop) => prop.name));
  const merged = [
    ...all.map((prop) => required.get(prop.name) ?? prop),
    ...own.filter((prop) => !names.has(prop.name)),
  ];
  for (const prop of own) names.add(prop.name);
  for (const branch of others) {
    const more = propertiesOf(reading, branch).filter((property) => !names.has(property.name));
    for (const prop of read(branch, more)) {
      names.add(prop.name);
      merged.push({ ...prop, optional: true });
    }
  }
  return merged;
}

/**
 * The props of a signature that a type parameter types, wherever `propsOf` finds them; no other
 * prop is read (each one of a polymorphic signature is a type of its own).
 */
export const genericProps = (reading: Reading, signature: TsSignature): PropFacts[] =>
  propsOf(reading, signature, (type) =>
    byParameter(reading.checker.getNonNullableType(type) ?? type),
  );

/**
 * React gives a component its props as an object: a function whose first parameter has only array,
 * tuple or primitive branches (`null` and `undefined` apart) is none, though its return passes
 * for a node. A parameter that is absent, `any`, `unknown`, a type parameter or an object keeps it,
 * and so does a value with no signature (an exotic component).
 */
export function takesProps(reading: Reading, value: TsType): boolean {
  const { checker, ts } = reading;
  const signatures = signaturesOf(reading, value);
  return (
    signatures.length === 0 ||
    signatures.some((signature) => {
      const raw = checker.getParameterType(signature, 0);
      if (raw === undefined) return true;
      const type = checker.getNonNullableType(raw) ?? raw;
      if (((raw.flags | type.flags) & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) !== 0) return true;
      const kinds = branches(type).map((part) => kindOf(reading, part));
      return kinds.some((kind) => !['array', 'boolean', 'number', 'string'].includes(kind));
    })
  );
}

/** A parameter marked optional, given a default or a rest: the call may leave it out. */
export function isOptionalParam(symbol: TsSymbol): boolean {
  const node = symbol.declarations[0]?.resolve();
  return (
    node?.questionToken !== undefined ||
    node?.initializer !== undefined ||
    node?.dotDotDotToken !== undefined
  );
}

/** The required parameters of a signature from the one at `from` on, in order. */
export const requiredParams = (
  reading: Reading,
  signature: TsSignature,
  from: number,
  level: number,
): PropFacts[] =>
  signature.getParameters().flatMap((symbol, index): PropFacts[] => {
    if (index < from || isOptionalParam(symbol)) return [];
    const type = reading.checker.getParameterType(signature, index);
    return type === undefined
      ? []
      : [{ ...propFacts(reading, symbol, type, level), optional: false }];
  });

/**
 * What a function that makes a family, or a class's constructor, takes: the props of its first
 * parameter where that is a required plain object (kinds `object` alone), else that parameter,
 * passed whole. The other required parameters, in order, are `rest`.
 */
export function takenBy(
  reading: Reading,
  signature: TsSignature,
): Pick<ExportFacts, 'params' | 'argument' | 'rest'> {
  const [first] = signature.getParameters();
  const type = reading.checker.getParameterType(signature, 0);
  if (first === undefined || type === undefined) return { params: [], argument: null, rest: [] };
  const rest = requiredParams(reading, signature, 1, 0);
  const optional = isOptionalParam(first);
  const facts = propFacts(reading, first, type);
  const { kinds } = facts.type;
  if (!optional && kinds.length === 1 && kinds[0] === 'object') {
    return { params: propsOf(reading, signature), argument: null, rest };
  }
  return { params: [], argument: { ...facts, optional }, rest };
}
