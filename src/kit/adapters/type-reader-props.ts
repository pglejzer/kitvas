// A prop and the facts of its type, for the type reader (`type-reader.ts`): the rules that turn a checker's types (`type-reader-api.ts`) into the plain facts of
// `src/compile`.

import type { DocTag, PropFacts, TypeFacts } from '../../compile/index.ts';
import type { JsReading } from './js-props.ts';
import { type Spelling, takesOf } from './type-reader/takes.ts';
import type { SyncModule, TsChecker, TsSymbol, TsType } from './type-reader-api.ts';
import { typesOf } from './type-reader-checker.ts';
import { familyKey, withElements } from './type-reader-elements.ts';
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
  /** What a named type is spelled out as, by its id (`takesOf`). */
  spelled: Map<number, Spelling>;
  js: JsReading;
};

/** The members of a union, or the type alone. */
export const branches = (type: TsType): readonly TsType[] =>
  type.isUnionType() ? typesOf(type) : [type];

/** A type parameter types it, alone or as a member of its union (a polymorphic `as`). */
export const byParameter = (type: TsType): boolean =>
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

/** An object with a required member that the empty array is assignable to (an iterable). */
const takesArray = ({ checker, ts, none }: Reading, part: TsType): boolean =>
  checker.isTypeAssignableTo(none, part) &&
  checker
    .getPropertiesOfType(part)
    .some((member) => (member.flags & ts.SymbolFlags.Optional) === 0);

/** Vue's type of a function component, by the option only Vue's components have. */
const isVueComponent = ({ checker }: Reading, part: TsType): boolean =>
  part.isObjectType() &&
  checker.getPropertiesOfType(part).some((member) => member.name === 'inheritAttrs');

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
  // A list is written empty where its item is not read: a tuple with members takes none.
  const noList = (part: TsType): boolean =>
    parts.length > 1 &&
    checker.isTupleType(part) &&
    !checker.isTypeAssignableTo(reading.none, part);
  const kinds = new Set(
    parts
      .filter(
        (part) => !isLiteral(part) && !offState(part) && !noList(part) && !holdsNone(reading, part),
      )
      .flatMap((part): TypeKind[] => {
        const kind = kindOf(reading, part);
        return kind === 'object' && takesArray(reading, part) ? ['array', kind] : [kind];
      }),
  );
  const template = parts.find((part) => (part.flags & ts.TypeFlags.TemplateLiteral) !== 0);
  const numbers = parts.filter((part) => (part.flags & ts.TypeFlags.NumberLike) !== 0);
  const isSome = numbers.every((part) => (part.flags & ts.TypeFlags.NumberLiteral) !== 0);
  const number = isSome ? numbers[0]?.value : undefined;
  // Every type is assignable to `any` and `unknown`: what they take is not declared. JSX takes no
  // string for an enum's member.
  const anything = ((raw.flags | type.flags) & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) !== 0;
  const enumeration = parts.some((part) => (part.flags & ts.TypeFlags.EnumLiteral) !== 0);
  const unknown = anything || enumeration;
  const drawn = !anything && checker.isTypeAssignableTo(held, react.elementType);
  const elementType = drawn && checker.isTypeAssignableTo(react.plainComponent, held);
  const facts: TypeFacts = {
    literals,
    kinds: [...kinds].sort(),
    returns: kinds.has('callable') ? returnsOf(reading, parts) : [],
    node: !anything && isNode(reading, type),
    element: !anything && isElement(reading, type),
    elementType,
    takesTag: elementType
      ? checker.isTypeAssignableTo(react.tag, held)
      : kinds.has('string') && parts.some((part) => isVueComponent(reading, part)),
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
    ...(typeof number === 'number' ? { number } : {}),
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
  // A node, an element, a component and a list of values are said by their kind.
  const told =
    own.node ||
    own.element ||
    own.elementType ||
    (own.literals.length > 0 && own.kinds.length === 0);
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
    ...(level === 0 && !fromReact && !told ? { takes: takesOf(reading, type) } : {}),
  };
  reading.props.set(`${symbol.id}:${level}`, facts);
  return facts;
}

/**
 * The props a type takes by the form of their names, each form as one prop: `cell-*` for every name
 * that starts with `cell-`. Only a form that takes an element: any other is of plain attributes.
 */
export function formFacts(reading: Reading, props: TsType): PropFacts[] {
  const { checker, ts } = reading;
  return checker.getIndexInfosOfType(props).flatMap(({ keyType, valueType }): PropFacts[] => {
    if ((keyType.flags & ts.TypeFlags.TemplateLiteral) === 0) return [];
    const own = typeFacts(reading, valueType);
    if (!own.takesElement) return [];
    const texts = keyType.texts ?? [];
    const counts = typesOf(keyType).every((hole) => (hole.flags & ts.TypeFlags.NumberLike) !== 0);
    const facts: PropFacts = {
      name: texts.join('*'),
      ...(counts ? { first: texts.join('1') } : {}),
      optional: true,
      type: withValues(reading, own, valueType, 0),
      fromReact: false,
      declaredBy: [],
      declaration: '',
      doc: '',
      tags: [],
      // A node is said by its kind.
      ...(own.node ? {} : { takes: takesOf(reading, valueType) }),
    };
    return [facts];
  });
}

/** Each symbol with its type, in order; one the checker gives no type is left out. */
export function typed(checker: TsChecker, symbols: readonly TsSymbol[]): [TsSymbol, TsType][] {
  const types = checker.getTypeOfSymbol(symbols);
  return symbols.flatMap((symbol, index): [TsSymbol, TsType][] => {
    const type = types[index];
    return type === undefined ? [] : [[symbol, type]];
  });
}
