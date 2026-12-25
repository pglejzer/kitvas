// What the package itself gives a component, by TypeScript's assignability: the values (a member of
// one among them) and classes of its module that fit an object prop, the components that take what a render function is handed, the
// render functions handed what a prop takes, and the calls that show it or add an item to what it holds.

import { type ExportFacts, PROVIDER_NAME, type PropFacts } from '../../compile/index.ts';
import type { TsSignature, TsSymbol, TsType } from './type-reader-api.ts';
import { once } from './type-reader-checker.ts';
import { branches, kindOf, namedKey, type Reading, typed } from './type-reader-props.ts';
import { isGeneric, isOptionalParam, signaturesOf } from './type-reader-signatures.ts';
import {
  callOf,
  declaredUnder,
  folderCalls,
  handedType,
  homeOf,
  isPlainObject,
  type ModuleValue,
  memberCalls,
  ofPage,
  packagesDrawn,
  targetOf,
  valuesOfModule,
} from './type-reader-values.ts';

type Push = ExportFacts['pushes'][number];

/** A value export of a module of the request. */
export type ExportedValue = ModuleValue & { module: string };

/** A member's name code writes after a dot. */
const PLAIN_NAME = /^[A-Za-z_$][\w$]*$/;

/** A component as the reading holds it. */
type Drawn = { entry: ExportFacts; symbol: TsSymbol; type: TsType };

/**
 * The components an object of type `handed` can be spread into: their props declare its every member
 * and every member of each object member one level down, so nothing handed is dropped. Names are
 * compared first: only a component that has them all is held against the type.
 */
function spreadInto(
  reading: Reading,
  components: Drawn[],
  signatureOf: (one: Drawn) => TsSignature | undefined,
  handed: TsType,
): string[] {
  const { checker } = reading;
  const members = kindOf(reading, handed) === 'object' ? checker.getPropertiesOfType(handed) : [];
  if (members.length === 0) return [];
  const named = components.filter(({ entry }) => {
    const names = new Set(entry.signatures.at(-1)?.map((prop) => prop.name));
    return members.every((member) => names.has(member.name));
  });
  if (named.length === 0) return [];
  const inner = typed(checker, members).flatMap(([member, raw]) => {
    const type = checker.getNonNullableType(raw) ?? raw;
    return kindOf(reading, type) === 'object'
      ? [{ name: member.name, holds: checker.getPropertiesOfType(type) }]
      : [];
  });
  return named
    .filter((one) => {
      const signature = signatureOf(one);
      const props = signature === undefined ? undefined : checker.getParameterType(signature, 0);
      if (props === undefined || !checker.isTypeAssignableTo(handed, props)) return false;
      const own = checker.getPropertiesOfType(props);
      return inner.every(({ name, holds }) =>
        typed(
          checker,
          own.filter((prop) => prop.name === name),
        ).some(([, raw]) => {
          const parts = branches(checker.getNonNullableType(raw) ?? raw);
          const names = new Set(
            parts.flatMap((part) => checker.getPropertiesOfType(part).map((prop) => prop.name)),
          );
          return holds.every((member) => names.has(member.name));
        }),
      );
    })
    .map(({ entry }) => entry.name);
}

/** The names of a method that shows what it is called on, the plainest first. */
const SHOWS = ['show', 'open', 'toggle'];

/** The types a click's event is of. */
const CLICK = /^(?:Mouse|UI)?Event$/;

/**
 * The method that shows a component, of what the `ref` of its signature gets: the first of `SHOWS`
 * that requires nothing or a click's event alone. None of an element's own.
 */
function shownBy(reading: Reading, signature: TsSignature): Push[] {
  const { checker } = reading;
  const named = (owner: TsType | undefined, names: string[]): [TsSymbol, TsType][] =>
    owner === undefined
      ? []
      : typed(
          checker,
          checker.getPropertiesOfType(owner).filter((member) => names.includes(member.name)),
        );
  const [held] = named(checker.getParameterType(signature, 0), ['ref']).flatMap(
    ([, type]) => handedType(reading, type) ?? [],
  );
  if (held === undefined || declaredUnder(held, reading.libDir)) return [];
  const members = named(held, SHOWS);
  return SHOWS.flatMap((name): Push[] => {
    const type = members.find(([member]) => member.name === name)?.[1];
    const call = type === undefined ? undefined : callOf(reading, type);
    if (call === undefined) return [];
    const required = call.getParameters().filter((param) => !isOptionalParam(param)).length;
    const given = checker.getParameterType(call, 0);
    const takesEvent =
      given !== undefined &&
      branches(given).some(
        (part) => ofPage(reading, part) && CLICK.test(part.getSymbol()?.name ?? ''),
      );
    if (required > (takesEvent ? 1 : 0)) return [];
    return [{ of: 'ref', path: [name], argument: takesEvent ? 'event' : 'nothing' }];
  }).slice(0, 1);
}

/**
 * Gives each component what the exports of the request give it, once every export and every generic
 * signature is read. `reading` is the last snapshot's, `values` its exports and `resolved` the last
 * signature of each generic component there: types of two snapshots cannot be held to each other.
 * Every answer is kept by type, so a type many components take is checked once.
 */
export function addFits(
  reading: Reading,
  exports: ExportFacts[],
  values: ExportedValue[],
  resolved: Map<ExportFacts, TsSignature>,
): void {
  const { checker, ts } = reading;
  const entries = new Map(exports.map((entry) => [`${entry.module} ${entry.name}`, entry]));
  const components: Drawn[] = [];
  const parts: Drawn[] = [];
  const fitting: { fits: ExportedValue[]; instances: ExportedValue[] } = {
    fits: [],
    instances: [],
  };
  const objects: ExportedValue[] = [];
  for (const value of values) {
    const { name, module, symbol, type } = value;
    const entry = entries.get(`${module} ${name}`);
    if (entry === undefined) continue;
    const held = entry.members.length === 0 ? [] : checker.getPropertiesOfType(type);
    for (const member of entry.members) {
      const own = held.filter((property) => property.name === member.name);
      for (const [part, partType] of typed(checker, own)) {
        parts.push({ entry: member, symbol: targetOf(reading, part), type: partType });
      }
    }
    if (entry.component) {
      components.push({ entry, symbol, type });
      continue;
    }
    if (!entry.callable && entry.valueType !== '') fitting.fits.push(value);
    const isClass = (symbol.flags & ts.SymbolFlags.Class) !== 0;
    if (!entry.callable && !isClass && type.isObjectType()) objects.push(value);
    const [made] = entry.constructs
      ? checker.getSignaturesOfType(type, ts.SignatureKind.Construct)
      : [];
    const instance = made === undefined ? undefined : checker.getReturnTypeOfSignature(made);
    if (instance !== undefined) fitting.instances.push({ ...value, type: instance });
  }

  const signatureOf = ({ entry, type }: Drawn): TsSignature | undefined => {
    const known = resolved.get(entry);
    if (known !== undefined) return known;
    const last = signaturesOf(reading, type).at(-1);
    return last === undefined || isGeneric(last) ? undefined : last;
  };

  const names = new Map<string, string[]>();
  const namesOf = (kind: 'fits' | 'instances', module: string, type: TsType): string[] =>
    once(names, `${kind}:${type.id}:${module}`, () =>
      fitting[kind]
        .filter((value) => value.module === module && checker.isTypeAssignableTo(value.type, type))
        .map((value) => value.name),
    );

  /** What each plain object of a module holds under a name code can write, of a named type. */
  const held = new Map<string, { of: string; name: string; type: TsType }[]>();
  const heldIn = (module: string) =>
    once(held, module, () =>
      objects
        .filter((value) => value.module === module)
        .flatMap(({ name: of, type }) =>
          typed(
            checker,
            checker.getPropertiesOfType(type).filter((member) => PLAIN_NAME.test(member.name)),
          )
            .filter(([, own]) => namedKey(own) !== '')
            .map(([member, own]) => ({ of, name: `${of}.${member.name}`, type: own })),
        ),
    );
  /** The values of the module that fit, then the members of the objects that do not. */
  const fitsOf = (module: string, type: TsType): string[] =>
    once(names, `members:${type.id}:${module}`, () => {
      const whole = namesOf('fits', module, type);
      const inside = heldIn(module).filter(
        (member) => !whole.includes(member.of) && checker.isTypeAssignableTo(member.type, type),
      );
      return [...whole, ...inside.map((member) => member.name)];
    });

  const { Any, Unknown, Never } = ts.TypeFlags;
  /** Each component with its last signature and the types of its props that are held to others. */
  const drawn = [...components, ...parts].map((one) => {
    const read = new Set(
      (one.entry.signatures.at(-1) ?? [])
        .filter(
          (prop) => (isPlainObject(prop.type) && !prop.fromReact) || prop.type.handed !== undefined,
        )
        .map((prop) => prop.name),
    );
    const signature = signatureOf(one);
    const param =
      signature === undefined || read.size === 0
        ? undefined
        : checker.getParameterType(signature, 0);
    const taken = param === undefined ? [] : checker.getPropertiesOfType(param);
    const types = new Map(
      typed(
        checker,
        taken.filter((symbol) => read.has(symbol.name)),
      )
        // Every value is assignable to what a script's props are typed.
        .filter(([, type]) => (type.flags & (Any | Unknown)) === 0)
        .map(([symbol, type]) => [symbol.name, checker.getNonNullableType(type) ?? type]),
    );
    return { one, signature, types };
  });
  /** Each member of the objects render functions are handed, under a name code can write. */
  const scoped = drawn.flatMap(({ one: { entry }, types }) =>
    (entry.signatures.at(-1) ?? []).flatMap((prop) => {
      const type = prop.type.handed === undefined ? undefined : types.get(prop.name);
      const scope = type === undefined ? undefined : handedType(reading, type);
      if (scope === undefined || kindOf(reading, scope) !== 'object') return [];
      const members = checker.getPropertiesOfType(scope);
      return (
        typed(
          checker,
          members.filter((member) => PLAIN_NAME.test(member.name)),
        )
          // Each of these is assignable to every type.
          .filter(([, own]) => (own.flags & (Any | Unknown | Never)) === 0)
          .map(([member, own]) => ({
            by: { key: entry.key, prop: prop.name, member: member.name },
            type: own,
          }))
      );
    }),
  );

  const spreads = new Map<number, string[]>();
  const filled = (entry: ExportFacts, prop: PropFacts, type: TsType): PropFacts => {
    const takes = isPlainObject(prop.type) && !prop.fromReact && !prop.type.takesEmpty;
    // A provider's optional theme is often a partial one, which the empty object fills too.
    const isTheme =
      prop.optional &&
      PROVIDER_NAME.test(entry.name) &&
      prop.type.named !== '' &&
      prop.type.kinds.join() === 'object';
    const fits = isTheme
      ? namesOf('fits', entry.module, type)
      : takes && !prop.optional
        ? fitsOf(entry.module, type)
        : [];
    const instances = takes ? namesOf('instances', entry.module, type) : [];
    const isWritten = fits.length > 0 || instances.length > 0 || prop.type.members !== undefined;
    const handedBy =
      !takes || prop.optional || isWritten
        ? []
        : scoped
            .filter((one) => one.by.key !== entry.key)
            .filter((one) => checker.isTypeAssignableTo(one.type, type))
            .map((one) => one.by);
    const given = prop.optional ? undefined : prop.type.handed;
    const handed = given === undefined ? undefined : handedType(reading, type);
    const spread =
      handed === undefined
        ? []
        : once(spreads, handed.id, () => spreadInto(reading, components, signatureOf, handed));
    return {
      ...prop,
      ...(given === undefined
        ? {}
        : {
            type: {
              ...prop.type,
              handed: { ...given, fits: spread.filter((name) => name !== entry.name) },
            },
          }),
      ...(fits.length === 0 ? {} : { fits }),
      ...(instances.length === 0 ? {} : { instances }),
      ...(handedBy.length === 0 ? {} : { handedBy }),
    };
  };

  const calls = new Map<string, Push[]>();
  const pushesOf = ({ entry, symbol }: Drawn, types: Map<string, TsType>): Push[] => {
    const own = (entry.signatures.at(-1) ?? []).flatMap((prop): Push[] => {
      const type = types.get(prop.name);
      return type === undefined || prop.optional || !isPlainObject(prop.type)
        ? []
        : memberCalls(reading, type).map((call) => ({ of: prop.name, ...call }));
    });
    const home = homeOf(symbol);
    const beside = once(calls, home, () =>
      folderCalls(reading, values, home).map((call) => ({ of: '', ...call })),
    );
    if (own.length > 0 || beside.length > 0) return [...own, ...beside];
    return packagesDrawn(reading, symbol).flatMap(({ from, module, folder }) =>
      once(calls, `${from} ${folder}`, () =>
        folderCalls(reading, valuesOfModule(reading, module, new Set()), folder).map((call) => ({
          of: '',
          ...call,
          from,
        })),
      ),
    );
  };

  for (const { one, signature, types } of drawn) {
    const { entry } = one;
    const props = entry.signatures.at(-1) ?? [];
    if (types.size > 0) {
      entry.signatures[entry.signatures.length - 1] = props.map((prop) => {
        const type = types.get(prop.name);
        return type === undefined ? prop : filled(entry, prop, type);
      });
    }
    entry.pushes = [
      ...(signature === undefined ? [] : shownBy(reading, signature)),
      ...pushesOf(one, types),
    ];
  }
}
