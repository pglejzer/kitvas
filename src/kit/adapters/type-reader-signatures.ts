// The signatures of a component or a function and the props of their first parameter, for the type
// reader (`type-reader.ts`).

import type { ExportFacts, PropFacts } from '../../compile/index.ts';
import type { TsSignature, TsSymbol, TsType } from './type-reader-api.ts';
import { typesOf } from './type-reader-checker.ts';
import {
  branches,
  byParameter,
  formFacts,
  kindOf,
  propFacts,
  type Reading,
  typed,
} from './type-reader-props.ts';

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
 * the branch requiring the fewest props requires is that branch's, required and of its type there,
 * whose words have those of the other branches after them: the least a use must give is the
 * plainest valid use. On a tie, the first branch whose every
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
  const all = [...read(props, propertiesOf(reading, props)), ...formFacts(reading, props)];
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
    ...all.map((prop) => {
      const its = required.get(prop.name);
      if (its === undefined || its.type.literals.length === 0) return its ?? prop;
      const literals = [...new Set([...its.type.literals, ...prop.type.literals])];
      return { ...its, type: { ...its.type, literals } };
    }),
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

/** The type in a type's text; the word in quotes is a value. */
export const ANY = /\bany\b(?!")/g;

/** The names of an object listed before `…` stands for the rest. */
export const NAMES_MAX = 12;

/**
 * The parameters of a signature, each with its type: a destructured one is its type alone, a rest
 * that is a tuple its members.
 */
export function parametersAs({ checker }: Reading, signature: TsSignature): string {
  const written = typed(checker, signature.getParameters()).map(([symbol, type]) => {
    const rest = symbol.declarations[0]?.resolve()?.dotDotDotToken !== undefined;
    const optional = !rest && isOptionalParam(symbol);
    const text = checker.typeToString(optional ? (checker.getNonNullableType(type) ?? type) : type);
    if (symbol.name.startsWith('__')) return text;
    if (rest && checker.isTupleType(type)) return text.slice(1, -1);
    return `${rest ? '...' : ''}${symbol.name}${optional ? '?' : ''}: ${text}`;
  });
  return written.join(', ');
}

/**
 * A function `name` as a page calls it: its parameters, and what it gives: the names an object holds,
 * or the type as TypeScript writes it, `any` as `unknown`.
 */
export function calledAs(reading: Reading, name: string, signature: TsSignature): string {
  const { checker, ts } = reading;
  const call = `${name}(${parametersAs(reading, signature)})`.replaceAll(ANY, 'unknown');
  const given = checker.getReturnTypeOfSignature(signature);
  if (given === undefined) return call;
  const named =
    given.isObjectType() &&
    !given.isTypeReference() &&
    checker.getSignaturesOfType(given, ts.SignatureKind.Call).length === 0;
  const names = named ? checker.getPropertiesOfType(given).map((property) => property.name) : [];
  if (names.length === 0)
    return `${call}: ${checker.typeToString(given).replaceAll(ANY, 'unknown')}`;
  const more = names.length > NAMES_MAX ? ', …' : '';
  return `${call}: { ${names.slice(0, NAMES_MAX).join(', ')}${more} }`;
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
): Pick<ExportFacts, 'params' | 'takesObject' | 'argument' | 'rest'> {
  const [first] = signature.getParameters();
  const type = reading.checker.getParameterType(signature, 0);
  if (first === undefined || type === undefined) return { params: [], argument: null, rest: [] };
  const rest = requiredParams(reading, signature, 1, 0);
  const optional = isOptionalParam(first);
  const facts = propFacts(reading, first, type);
  const { kinds } = facts.type;
  if (!optional && kinds.length === 1 && kinds[0] === 'object') {
    return { params: propsOf(reading, signature), takesObject: true, argument: null, rest };
  }
  return { params: [], argument: { ...facts, optional }, rest };
}
