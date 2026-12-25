// What a prop takes, for the type reader (`../type-reader.ts`): its type as TypeScript writes it, then
// what each type of the package or the project that it names holds, as those stand in code a maker of
// a page does not see.

import { IDENTIFIER } from '../../domain/contract.ts';
import type { TsSymbol, TsType } from '../type-reader-api.ts';
import { once, typesOf } from '../type-reader-checker.ts';
import { isOutside } from '../type-reader-elements.ts';
import { branches, type Reading, typed } from '../type-reader-props.ts';
import { ANY, NAMES_MAX, parametersAs, signaturesOf } from '../type-reader-signatures.ts';

/** What a named type holds, the types that text names in turn, and its members' names alone. */
export type Spelling = { whole: string; names: TsType[]; short: string };

/** The characters a text grows to by the types spelled out: a kit is read for every screen. */
const TAKES_MAX = 600;

/** What TypeScript writes for an object in a type too long for it. */
const CUT = '{ ...; }';

/** A type's text that may name a type: a capital letter, or a part left out. */
const MAY_NAME = /[A-Z]|\.\.\.[ ;]/;

/** A type without `null` and `undefined`. That of `unknown` would be the empty object type. */
const nonNull = ({ checker, ts }: Reading, type: TsType): TsType =>
  (type.flags & ts.TypeFlags.Unknown) !== 0 ? type : (checker.getNonNullableType(type) ?? type);

/** The branches of a union beside those of React's node, where it holds every one of the node's. */
function besideNode(reading: Reading, type: TsType): TsType[] | undefined {
  if (!type.isUnionType()) return undefined;
  const parts = branches(nonNull(reading, type));
  const node = branches(reading.react.node);
  return node.every((one) => parts.includes(one))
    ? parts.filter((one) => !node.includes(one))
    : undefined;
}

/**
 * A type as TypeScript writes it, but for two things it loses in a long one: the name of React's node
 * in a union, and the members of what a function is handed.
 */
function written(reading: Reading, type: TsType): string {
  const { checker, ts } = reading;
  const beside = besideNode(reading, type);
  if (beside !== undefined) {
    const others = beside.map((one) => {
      const text = written(reading, one);
      return /^[(<]/.test(text) ? `(${text})` : text;
    });
    return ['ReactNode', ...others].join(' | ');
  }
  const text = checker.typeToString(type);
  if (!text.includes(CUT)) return text;
  const [signature, ...more] = checker.getSignaturesOfType(type, ts.SignatureKind.Call);
  if (signature === undefined || more.length > 0) return text;
  const given = checker.getReturnTypeOfSignature(signature);
  return given === undefined
    ? text
    : `(${parametersAs(reading, signature)}) => ${checker.typeToString(given)}`;
}

/** The name TypeScript writes a type by: its alias, else its interface or class. */
function nameOf({ ts }: Reading, type: TsType): TsSymbol | undefined {
  // A list is written by its items, whatever its alias.
  const alias = type.isTypeReference() ? undefined : type.getAliasSymbol();
  if (alias !== undefined) return alias;
  const symbol = type.isObjectType() ? type.getSymbol() : undefined;
  const { Interface, Class } = ts.SymbolFlags;
  return symbol !== undefined && (symbol.flags & (Interface | Class)) !== 0 ? symbol : undefined;
}

/**
 * A type under a name of the package's or the project's own that is spelled out: an object with
 * members that is no function and no class, or a union of literals.
 */
function isSpelled(reading: Reading, type: TsType, name: TsSymbol): boolean {
  if (isOutside(reading, name) || (name.flags & reading.ts.SymbolFlags.Class) !== 0) return false;
  if (type.isUnionType()) return typesOf(type).every((one) => one.value !== undefined);
  return ownOf(reading, type).length > 0 && signaturesOf(reading, type).length === 0;
}

const owned = new WeakMap<TsType, TsSymbol[]>();

/**
 * The members of an object but those only React or TypeScript's lib declares: an element's
 * attributes, a list's methods. Read once: thousands of props may name one type of hundreds.
 */
const ownOf = (reading: Reading, type: TsType): TsSymbol[] =>
  once(owned, type, () =>
    reading.checker
      .getPropertiesOfType(type)
      .filter((symbol) => symbol.declarations.length === 0 || !isOutside(reading, symbol)),
  );

/** `symbols`, members of an object, each with its type; an optional one's without `undefined`. */
const membersOf = (reading: Reading, symbols: TsSymbol[]): [TsSymbol, TsType][] =>
  typed(reading.checker, symbols).map(([symbol, member]) => [
    symbol,
    isOptional(reading, symbol) ? nonNull(reading, member) : member,
  ]);

const isOptional = ({ ts }: Reading, symbol: TsSymbol): boolean =>
  (symbol.flags & ts.SymbolFlags.Optional) !== 0;

/** The types that make up one with no name: its parts, what it is handed and gives, or its members'. */
function partsOf(reading: Reading, type: TsType): readonly TsType[] {
  const { checker } = reading;
  if (type.isUnionType() || type.isIntersectionType()) return typesOf(type);
  const signatures = signaturesOf(reading, type);
  if (signatures.length === 0) {
    return membersOf(reading, ownOf(reading, type)).map(([, member]) => member);
  }
  return signatures.flatMap((signature) => [
    ...typed(checker, signature.getParameters()).map(([, parameter]) => parameter),
    ...[checker.getReturnTypeOfSignature(signature)].filter((given) => given !== undefined),
  ]);
}

/** The types to spell out that the texts of `types` name, each once, in the order met. */
function namedBy(reading: Reading, types: readonly TsType[]): TsType[] {
  const { checker } = reading;
  const found: TsType[] = [];
  const seen = new Set<number>();
  const visit = (raw: TsType): void => {
    // Joined with an empty value a union's own name is written, but only the union without it has it.
    const type =
      raw.isUnionType() && raw.getAliasSymbol() === undefined ? nonNull(reading, raw) : raw;
    if (!(type.isObjectType() || type.isUnionType() || type.isIntersectionType())) return;
    if (seen.has(type.id)) return;
    seen.add(type.id);
    const beside = besideNode(reading, type);
    if (beside !== undefined) {
      for (const one of beside) visit(one);
      return;
    }
    if (!MAY_NAME.test(checker.typeToString(type))) return;
    const name = nameOf(reading, type);
    if (name !== undefined && isSpelled(reading, type, name)) found.push(type);
    // A name's own members are not in the text, only its arguments.
    const named = type.isTypeReference()
      ? checker.getTypeArguments(type)
      : name === undefined
        ? partsOf(reading, type)
        : type.getAliasTypeArguments();
    for (const one of named) visit(one);
  };
  for (const type of types) visit(type);
  return found;
}

/** `texts` of some of `count` things, `…` for the rest. */
const listed = (texts: string[], count: number, between: string): string =>
  [...texts, ...(count > texts.length ? ['…'] : [])].join(between);

function spellingOf(reading: Reading, type: TsType): Spelling {
  const { checker } = reading;
  if (type.isUnionType()) {
    const values = typesOf(type);
    const texts = values.slice(0, NAMES_MAX).map((one) => checker.typeToString(one));
    const whole = listed(texts, values.length, ' | ');
    return { whole, names: [], short: whole };
  }
  const count = checker.getPropertiesOfType(type).length;
  const own = ownOf(reading, type);
  const keys = own.map((symbol) => {
    const key = IDENTIFIER.test(symbol.name) ? symbol.name : JSON.stringify(symbol.name);
    return isOptional(reading, symbol) ? `${key}?` : key;
  });
  const short = `{ ${listed(keys, count, '; ')} }`;
  // The rules of a sheet: their types are not asked for.
  if (short.length > TAKES_MAX) return { whole: short, names: [], short };
  const types = membersOf(reading, own).map(([, member]) => member);
  const texts = types.map((member, index) => `${keys[index]}: ${written(reading, member)}`);
  return { whole: `{ ${listed(texts, count, '; ')} }`, names: namedBy(reading, types), short };
}

/**
 * What a value of a type is written from: the type without its empty values, `any` as `unknown`, then
 * each type of the package's or the project's own it names, `<Name> = <what it holds>`, and those they
 * name. One too long for what is left of the text is said by its members' names, or not at all. A
 * generic one is spelled under its name alone, as it is where it is first met.
 */
export function takesOf(reading: Reading, raw: TsType): string {
  const type = nonNull(reading, raw);
  let text = written(reading, type);
  const said = new Set<string>();
  // The list grows with the types each spelled one names.
  const queue = namedBy(reading, [type]);
  for (const one of queue) {
    const name = nameOf(reading, one)?.name;
    if (name === undefined || said.has(name)) continue;
    said.add(name);
    const spelling = reading.spelled.get(one.id) ?? spellingOf(reading, one);
    reading.spelled.set(one.id, spelling);
    const { whole, names, short } = spelling;
    const room = TAKES_MAX - text.length - `; ${name} = `.length;
    if (whole.length <= room) queue.push(...names);
    if (short.length <= room) text += `; ${name} = ${whole.length <= room ? whole : short}`;
  }
  return text.replaceAll(ANY, 'unknown');
}
