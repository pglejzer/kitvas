// The family of a type, and what a type says about the elements it takes, for the type reader: the
// families of the props the elements of a `children` type name, and the families a component's own
// props type has.

import type { TypeFacts } from '../../compile/index.ts';
import type { TsSignature, TsSymbol, TsType } from './type-reader-api.ts';
import { basesOf, typesOf } from './type-reader-checker.ts';
import { branches, namedKey, type Reading } from './type-reader-props.ts';

/** Only TypeScript's lib or React's types declare it. */
export const isOutside = ({ libDir, reactDir }: Reading, symbol: TsSymbol): boolean =>
  symbol.declarations.every((handle) => {
    const path = handle.path.toLowerCase();
    return path.startsWith(libDir) || path.startsWith(reactDir);
  });

/**
 * The key of the declaration `namedKey` keys, whatever its type arguments: its alias's or its
 * symbol's id. '' where `namedKey` is '', and for a declaration only TypeScript's lib or React's
 * types hold, so a function returning a date binds to no date prop. An interface that extends one
 * type and declares no member is that type under another name: it has that type's key, its own
 * where that is ''.
 */
export function familyKey(reading: Reading, type: TsType): string {
  const { Interface, Class } = reading.ts.SymbolFlags;
  const symbol = type.getAliasSymbol() ?? type.getSymbol();
  if (symbol === undefined || namedKey(type) === '' || isOutside(reading, symbol)) return '';
  const own = String(symbol.id);
  // Read off the syntax, which is held already: a question to the checker is a round trip.
  const isEmpty =
    (symbol.flags & (Interface | Class)) === Interface &&
    symbol.declarations.every((handle) => handle.resolve()?.members?.length === 0);
  const [base, ...others] = isEmpty ? basesOf(type) : [];
  return base === undefined || others.length > 0 ? own : familyKey(reading, base) || own;
}

/** The type arguments of a type, none where it is no reference. */
const argumentsOf = (reading: Reading, type: TsType): readonly TsType[] =>
  type.isTypeReference() ? reading.checker.getTypeArguments(type) : [];

/** The family of the props an element type names, '' where it names none (`any`, `unknown`, anonymous). */
function elementFamily(reading: Reading, type: TsType): string {
  const [props] = reading.checker.isTypeAssignableTo(type, reading.react.element)
    ? argumentsOf(reading, type)
    : [];
  return props === undefined ? '' : familyKey(reading, props);
}

/**
 * The alternatives a `children` type takes, each the ordered families of the elements it holds: an
 * element is one family, an array of elements (a union of them too) one family for each member, a
 * tuple one alternative of its members in order. A function takes none, and an element that names
 * no props type is none.
 */
function elementsOf(reading: Reading, raw: TsType): string[][] {
  const { checker } = reading;
  const type = checker.getNonNullableType(raw) ?? raw;
  const found = new Map<string, string[]>();
  const add = (families: string[]): void => {
    if (families.length > 0 && families.every((family) => family !== '')) {
      found.set(families.join(' '), families);
    }
  };
  for (const part of branches(type)) {
    if (checker.isTupleType(part)) {
      add(argumentsOf(reading, part).map((member) => elementFamily(reading, member)));
    } else if (checker.isArrayType(part)) {
      for (const member of argumentsOf(reading, part).flatMap((item) => branches(item))) {
        add([elementFamily(reading, member)]);
      }
    } else {
      add([elementFamily(reading, part)]);
    }
  }
  return [...found.values()];
}

/** The facts of a prop's type; `children` alone has its elements read, as the facts are shared by every prop. */
export const withElements = (
  reading: Reading,
  name: string,
  facts: TypeFacts,
  raw: TsType,
): TypeFacts => (name === 'children' ? { ...facts, elements: elementsOf(reading, raw) } : facts);

/**
 * The families of a signature's props type: its own, then those of every interface it extends,
 * nearest first. An intersection has its members'. '' families (anonymous, React's) are left out.
 */
export function propsFamiliesOf(reading: Reading, signature: TsSignature): string[] {
  const families: string[] = [];
  const visit = (type: TsType): void => {
    if (type.isIntersectionType()) {
      for (const member of typesOf(type)) visit(member);
      return;
    }
    const key = familyKey(reading, type);
    if (key === '') return;
    // An interface that only renames its base has the base's family, whose own bases follow.
    if (!families.includes(key)) families.push(key);
    for (const base of basesOf(type)) visit(base);
  };
  const props = reading.checker.getParameterType(signature, 0);
  if (props !== undefined) visit(props);
  return families;
}
