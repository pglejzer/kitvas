// What a type says about the elements it takes, for the type reader: the families of the props the
// elements of a `children` type name, and the families a component's own props type has.

import type { TypeFacts } from '../../compile/index.ts';
import type { TsSignature, TsType } from './type-reader-api.ts';
import { familyKey, type Reading } from './type-reader-props.ts';

const branches = (type: TsType): readonly TsType[] =>
  type.isUnionType() ? (type.getTypes() ?? []) : [type];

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
      for (const member of type.getTypes() ?? []) visit(member);
      return;
    }
    const key = familyKey(reading, type);
    if (key === '' || families.includes(key)) return;
    families.push(key);
    // A use of a generic interface is a reference to it: the bases are the interface's own.
    const declared = type.isTypeReference() ? type.getTarget() : type;
    for (const base of declared.getBaseTypes() ?? []) visit(base);
  };
  const props = reading.checker.getParameterType(signature, 0);
  if (props !== undefined) visit(props);
  return families;
}
