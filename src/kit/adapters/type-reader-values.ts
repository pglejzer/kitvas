// What a value of a type can be written with, for the type reader: the members of an object, the item
// of an array or a record, a class of TypeScript's lib, an element of the page, a style, and what a
// render function is handed. Also the calls that add an item to what a component holds, and a base
// class React draws nothing of.

import type { ExportFacts, PropFacts, TypeFacts } from '../../compile/index.ts';
import { eachUnder, type JsNode } from './js-props.ts';
import type { TsSymbol, TsType } from './type-reader-api.ts';
import {
  branches,
  isOptionalParam,
  kindOf,
  namedKey,
  propFacts,
  type Reading,
  requiredParams,
  signaturesOf,
  typed,
  typeFacts,
} from './type-reader-props.ts';

export type ValueFacts = Pick<
  TypeFacts,
  'members' | 'item' | 'constructs' | 'global' | 'takesStyle' | 'handed'
>;

/** How many objects deep members and items are read: deeper an example writes `[]` and `{}`. */
const LEVELS = 2;

/** React's name for a flag that is the initial state: `defaultOpen`. */
const INITIAL = /^default[A-Z]/;

/** A named declaration of the type sits under `path`; an anonymous or mapped type has none. */
function declaredUnder(part: TsType, path: string): boolean {
  const symbol = part.getSymbol();
  return (
    symbol !== undefined &&
    !symbol.name.startsWith('__') &&
    symbol.declarations.some((handle) => handle.path.toLowerCase().startsWith(path))
  );
}

/** A branch TypeScript's DOM lib declares that the page's body is assignable to. */
const takesBody = (reading: Reading, part: TsType): boolean =>
  declaredUnder(part, `${reading.libDir}lib.dom`) &&
  reading.checker.isTypeAssignableTo(reading.body, part);

/** The one member of a ref object: `current` alone. */
function refMember({ checker }: Reading, part: TsType): TsSymbol | undefined {
  const [only, ...others] = checker.getPropertiesOfType(part);
  return only?.name === 'current' && others.length === 0 ? only : undefined;
}

function globalOf(reading: Reading, objects: TsType[]): TypeFacts['global'] {
  if (objects.some((part) => takesBody(reading, part))) return 'element';
  const holds = objects.some((part) => {
    const current = refMember(reading, part);
    return (
      current !== undefined &&
      typed(reading.checker, [current]).some(([, type]) =>
        branches(type).some((one) => takesBody(reading, one)),
      )
    );
  });
  return holds ? 'ref' : undefined;
}

/** The first branch that is a global class of TypeScript's lib, with what its constructor takes. */
function constructsOf(reading: Reading, objects: TsType[], level: number): TypeFacts['constructs'] {
  const { checker, ts } = reading;
  for (const part of objects) {
    const symbol = part.getSymbol();
    if (
      symbol === undefined ||
      (symbol.flags & ts.SymbolFlags.Value) === 0 ||
      !declaredUnder(part, reading.libDir) ||
      symbol.getParent() !== undefined
    ) {
      continue;
    }
    const [value] = checker.getTypeOfSymbol([symbol]);
    const [signature] =
      value === undefined ? [] : checker.getSignaturesOfType(value, ts.SignatureKind.Construct);
    if (signature === undefined) continue;
    return { name: symbol.name, params: requiredParams(reading, signature, 0, level + 1) };
  }
  return undefined;
}

/** React's style is assignable to it, and it has the `color` an example writes. */
const takesStyle = ({ checker, react }: Reading, part: TsType): boolean =>
  checker.getPropertiesOfType(part).some((member) => member.name === 'color') &&
  checker.isTypeAssignableTo(react.style, part);

/**
 * What the first array branch holds, else what a record holds under any string key. A record, and an
 * array in an array, count as a level, so a type that holds itself ends.
 */
function itemOf(
  reading: Reading,
  parts: readonly TsType[],
  objects: TsType[],
  level: number,
): TypeFacts | undefined {
  const { checker } = reading;
  const array = parts.find((part) => checker.isArrayType(part));
  const [held] = array === undefined ? [] : checker.getTypeArguments(array);
  if (held !== undefined) {
    const facts = typeFacts(reading, held);
    return withValues(reading, facts, held, facts.kinds.includes('array') ? level + 1 : level);
  }
  for (const part of objects) {
    if (checker.getPropertiesOfType(part).length > 0) continue;
    const value = checker
      .getIndexInfosOfType(part)
      .find((info) => checker.isTypeAssignableTo(reading.string, info.keyType))?.valueType;
    if (value !== undefined) {
      return withValues(reading, typeFacts(reading, value), value, level + 1);
    }
  }
  return undefined;
}

/**
 * The members a literal of the first object branch that has some is written with: the required ones
 * and the flags of an initial state. A class (its private members), a type of TypeScript's lib or of
 * React's (but for a ref object) and one with a member no name spells (a symbol) take no literal.
 */
function membersOf(reading: Reading, objects: TsType[], level: number): PropFacts[] | undefined {
  const { checker, ts } = reading;
  for (const part of objects) {
    if (
      declaredUnder(part, reading.libDir) ||
      ((part.getSymbol()?.flags ?? 0) & ts.SymbolFlags.Class) !== 0 ||
      (declaredUnder(part, reading.reactDir) && refMember(reading, part) === undefined)
    ) {
      continue;
    }
    const isRequired = (member: TsSymbol): boolean =>
      (member.flags & ts.SymbolFlags.Optional) === 0;
    const wanted = checker
      .getPropertiesOfType(part)
      .filter((member) => isRequired(member) || INITIAL.test(member.name));
    if (wanted.some((member) => member.name.startsWith('__@'))) continue;
    const members = typed(checker, wanted)
      .map(([member, type]) => propFacts(reading, member, type, level + 1))
      .filter((member) => !member.optional || member.type.kinds.join() === 'boolean');
    if (members.length > 0) return members;
  }
  return undefined;
}

/** The type of the first parameter of the first callable branch; undefined where it takes none. */
export function handedType({ checker, ts }: Reading, type: TsType): TsType | undefined {
  for (const part of branches(type)) {
    const [signature] = checker.getSignaturesOfType(part, ts.SignatureKind.Call);
    if (signature === undefined) continue;
    const handed =
      signature.getParameters().length === 0 ? undefined : checker.getParameterType(signature, 0);
    return handed === undefined ? undefined : (checker.getNonNullableType(handed) ?? handed);
  }
  return undefined;
}

/** A callable that returns a node or an element. */
const draws = ({ returns }: TypeFacts): boolean => returns === 'node' || returns === 'element';

function valuesOf(reading: Reading, facts: TypeFacts, raw: TsType, level: number): ValueFacts {
  const type = reading.checker.getNonNullableType(raw) ?? raw;
  const parts = branches(type);
  const objects = facts.kinds.includes('object')
    ? parts.filter((part) => kindOf(reading, part) === 'object')
    : [];
  const handed = draws(facts) ? handedType(reading, type) : undefined;
  const global = globalOf(reading, objects);
  const constructs =
    global === undefined && level <= LEVELS ? constructsOf(reading, objects, level) : undefined;
  const item = level < LEVELS ? itemOf(reading, parts, objects, level) : undefined;
  const members =
    global !== 'element' && level < LEVELS ? membersOf(reading, objects, level) : undefined;
  return {
    ...(members === undefined ? {} : { members }),
    ...(item === undefined ? {} : { item }),
    ...(constructs === undefined ? {} : { constructs }),
    ...(global === undefined ? {} : { global }),
    ...(objects.some((part) => takesStyle(reading, part)) ? { takesStyle: true } : {}),
    ...(handed === undefined ? {} : { handed: { named: namedKey(handed), fits: [] } }),
  };
}

/** An object no kind of React's fills: a node, an element and a component have values of their own. */
export const isPlainObject = (facts: TypeFacts): boolean =>
  facts.kinds.includes('object') &&
  !facts.unknown &&
  !facts.node &&
  !facts.element &&
  !facts.elementType;

/**
 * The facts of a type with what a value of it is written with, for an object, an array and a
 * function that draws. `level` is how many objects hold it.
 */
export function withValues(
  reading: Reading,
  facts: TypeFacts,
  raw: TsType,
  level: number,
): TypeFacts {
  const isList = facts.kinds.includes('array') && !facts.unknown && !facts.node;
  if (!draws(facts) && !isList && !isPlainObject(facts)) return facts;
  const key = `${raw.id}:${level}`;
  let values = reading.values.get(key);
  if (values === undefined) {
    values = valuesOf(reading, facts, raw, level);
    reading.values.set(key, values);
  }
  return { ...facts, ...values };
}

/**
 * A class whose instances take their `render` from React's own types alone. A declaration file that
 * leaves out the `render` its class has reads as a base too.
 */
export function isBase(reading: Reading, type: TsType): boolean {
  const { checker, ts } = reading;
  const [signature] = checker.getSignaturesOfType(type, ts.SignatureKind.Construct);
  const instance =
    signature === undefined ? undefined : checker.getReturnTypeOfSignature(signature);
  const render =
    instance === undefined
      ? undefined
      : checker.getPropertiesOfType(instance).find((member) => member.name === 'render');
  return (
    render?.declarations.every((handle) =>
      handle.path.toLowerCase().startsWith(reading.reactDir),
    ) ?? false
  );
}

/** A value a module exports. */
export type ModuleValue = { name: string; symbol: TsSymbol; type: TsType };

/** The values a module exports, each once whatever its names, but the ones `seen` holds. */
export function valuesOfModule(
  { checker, ts }: Reading,
  module: TsSymbol,
  seen: Set<number>,
): ModuleValue[] {
  const values: { name: string; symbol: TsSymbol }[] = [];
  for (const exported of checker.getExportsOfModule(module)) {
    const symbol =
      (exported.flags & ts.SymbolFlags.Alias) !== 0 ? checker.getAliasedSymbol(exported) : exported;
    if ((symbol.flags & ts.SymbolFlags.Value) === 0 || seen.has(symbol.id)) continue;
    seen.add(symbol.id);
    values.push({ name: exported.name, symbol });
  }
  const types = checker.getTypeOfSymbol(values.map((value) => value.symbol));
  return values.flatMap((value, index) => {
    const type = types[index];
    return type === undefined ? [] : [{ ...value, type }];
  });
}

type Push = ExportFacts['pushes'][number];
type Call = Pick<Push, 'path' | 'argument'>;

/** React's names for a component and a hook: an example calls neither. */
const REACT_NAME = /^(?:use)?[A-Z]/;

/** What a function that adds an item is given; undefined for any other value. */
function argumentOf(reading: Reading, name: string, type: TsType): Push['argument'] | undefined {
  const { checker, ts } = reading;
  if (REACT_NAME.test(name)) return undefined;
  const [signature] = checker.getSignaturesOfType(type, ts.SignatureKind.Call);
  const required = signature?.getParameters().filter((param) => !isOptionalParam(param));
  if (signature === undefined || required?.length !== 1) return undefined;
  const raw = checker.getParameterType(signature, 0);
  const facts = raw === undefined ? undefined : typeFacts(reading, raw);
  if (raw === undefined || facts === undefined || facts.unknown) return undefined;
  const isText = (one: TypeFacts): boolean => one.node || one.kinds.includes('string');
  if (isText(facts)) return 'words';
  if (facts.kinds.join() !== 'object') return undefined;
  const members = checker.getPropertiesOfType(checker.getNonNullableType(raw) ?? raw);
  if (members.some((member) => (member.flags & ts.SymbolFlags.Optional) === 0)) return undefined;
  const texts = typed(checker, members).filter(([, own]) => isText(typeFacts(reading, own)));
  return texts.length === 0 ? undefined : texts.map(([member]) => member.name);
}

/**
 * The functions of an object that add an item, in declaration order; none of a lib's or React's
 * type, and none of a text, number or flag, whose type has no declaration but whose members are
 * the lib's (`"^\\d+$".concat`).
 */
export function memberCalls(reading: Reading, raw: TsType): Call[] {
  const { checker } = reading;
  const type = checker.getNonNullableType(raw) ?? raw;
  if (declaredUnder(type, reading.libDir) || declaredUnder(type, reading.reactDir)) return [];
  if (['string', 'number', 'boolean'].includes(kindOf(reading, type))) return [];
  return typed(checker, checker.getPropertiesOfType(type)).flatMap(([member, own]) => {
    const argument = argumentOf(reading, member.name, own);
    return argument === undefined ? [] : [{ path: [member.name], argument }];
  });
}

const folderOf = (path: string): string => path.slice(0, path.lastIndexOf('/'));

/** The folder that declares a value, '' for a value with no declaration. */
export const homeOf = (symbol: TsSymbol): string => folderOf(symbol.declarations[0]?.path ?? '');

/** The calls that add an item among the values declared in `folder`: each value's, then its members'. */
export const folderCalls = (reading: Reading, values: ModuleValue[], folder: string): Call[] =>
  values.flatMap(({ name, symbol, type }) => {
    if (homeOf(symbol) !== folder) return [];
    // A component, whose own functions are React's.
    if (REACT_NAME.test(name) && signaturesOf(reading, type).length > 0) return [];
    const argument = argumentOf(reading, name, type);
    return [
      ...(argument === undefined ? [] : [{ path: [name], argument }]),
      ...memberCalls(reading, type).map((call) => ({ ...call, path: [name, ...call.path] })),
    ];
  });

/** A file whose code may hold JSX. */
const JSX_FILE = /\.[jt]sx$/;

/**
 * The packages' components a component's own declaration draws: the folder that declares each, the
 * specifier it is imported by and that module. One step only: a package's own code is not read.
 */
export function packagesDrawn(
  reading: Reading,
  symbol: TsSymbol,
): { from: string; module: TsSymbol; folder: string }[] {
  const { checker, ts } = reading;
  const { JsxOpeningElement, JsxSelfClosingElement } = reading.js.kinds;
  const [handle] = symbol.declarations;
  const node = handle !== undefined && JSX_FILE.test(handle.path) ? handle.resolve() : undefined;
  if (node === undefined) return [];
  const drawn = new Map<string, { from: string; module: TsSymbol; folder: string }>();
  eachUnder(node, (child) => {
    if (child.kind !== JsxOpeningElement && child.kind !== JsxSelfClosingElement) return;
    // `<Tray.Root>` is imported by its first name.
    let tag: JsNode | undefined = child.tagName;
    while (tag?.expression !== undefined) tag = tag.expression;
    const local = tag === undefined ? undefined : checker.getSymbolAtLocation(tag);
    if (local === undefined || (local.flags & ts.SymbolFlags.Alias) === 0) return;
    const folder = homeOf(checker.getAliasedSymbol(local));
    if (!folder.includes('/node_modules/')) return;
    if (`${folder.toLowerCase()}/`.startsWith(reading.reactDir)) return;
    let at = local.declarations[0]?.resolve();
    while (at !== undefined && at.moduleSpecifier === undefined) at = at.parent;
    const specifier = at?.moduleSpecifier;
    const module = specifier === undefined ? undefined : checker.getSymbolAtLocation(specifier);
    if (specifier?.text === undefined || module === undefined) return;
    drawn.set(`${specifier.text} ${folder}`, { from: specifier.text, module, folder });
  });
  return [...drawn.values()];
}
