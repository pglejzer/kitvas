// The checker the type reader asks: TypeScript's, a process of its own, with every answer kept, since
// each question is a round trip. An answer holds for one snapshot, as the ids do that it is kept by,
// so each snapshot has a checker of its own.

import type { JsNode } from './js-props.ts';
import type { TsChecker, TsSymbol, TsType } from './type-reader-api.ts';

type Cache<K, V> = {
  has(key: K): boolean;
  get(key: K): V | undefined;
  set(key: K, value: V): unknown;
};

/** The value `key` holds, made once; `undefined` is a value too. */
export function once<K, V>(cache: Cache<K, V>, key: K, make: () => V): V {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as V;
}

// By the type itself: a snapshot has one object for each type.
const members = new WeakMap<TsType, readonly TsType[]>();
const bases = new WeakMap<TsType, readonly TsType[]>();

/** The members of a union or an intersection, or the holes of a template literal, asked for once. */
export const typesOf = (type: TsType): readonly TsType[] =>
  once(members, type, () => type.getTypes() ?? []);

/** The types a class or interface extends, asked for once: a use of a generic one is a reference to it, and the bases are its own. */
export function basesOf(type: TsType): readonly TsType[] {
  const declared = type.isTypeReference() ? type.getTarget() : type;
  return once(bases, declared, () => declared.getBaseTypes() ?? []);
}

/** `ask`, asked once for each type, symbol or signature. */
function byId<T extends { readonly id: number }, R>(ask: (of: T) => R): (of: T) => R {
  const known = new Map<number, R>();
  return (of) => once(known, of.id, () => ask(of));
}

/** `checker`, which asks each question of its snapshot once. */
export function rememberingChecker(checker: TsChecker): TsChecker {
  const fits = new Map<string, boolean>();
  const signatures = new Map<string, ReturnType<TsChecker['getSignaturesOfType']>>();
  const parameters = new Map<string, TsType | undefined>();
  const located = new Map<JsNode, TsSymbol | undefined>();
  const types = new Map<number, TsType | undefined>();
  return {
    getSymbolAtPosition: (file, positions) => checker.getSymbolAtPosition(file, positions),
    getSymbolAtLocation: (node) => once(located, node, () => checker.getSymbolAtLocation(node)),
    getAliasedSymbol: byId((symbol) => checker.getAliasedSymbol(symbol)),
    isUnknownSymbol: (symbol) => checker.isUnknownSymbol(symbol),
    getExportsOfModule: byId((symbol) => checker.getExportsOfModule(symbol)),
    /** The symbols not known yet go in one question. */
    getTypeOfSymbol(symbols) {
      const unknown = [...new Set(symbols)].filter((symbol) => !types.has(symbol.id));
      if (unknown.length > 0) {
        const answers = checker.getTypeOfSymbol(unknown);
        for (const [index, symbol] of unknown.entries()) types.set(symbol.id, answers[index]);
      }
      return symbols.map((symbol) => types.get(symbol.id));
    },
    getSignaturesOfType: (type, kind) =>
      once(signatures, `${type.id}:${kind}`, () => checker.getSignaturesOfType(type, kind)),
    getResolvedSignature: (node) => checker.getResolvedSignature(node),
    getReturnTypeOfSignature: byId((signature) => checker.getReturnTypeOfSignature(signature)),
    getParameterType: (signature, index) =>
      once(parameters, `${signature.id}:${index}`, () =>
        checker.getParameterType(signature, index),
      ),
    getPropertiesOfType: byId((type) => checker.getPropertiesOfType(type)),
    getIndexInfosOfType: byId((type) => checker.getIndexInfosOfType(type)),
    getNonNullableType: byId((type) => checker.getNonNullableType(type)),
    getTypeArguments: byId((type) => checker.getTypeArguments(type)),
    getConstraintOfTypeParameter: byId((type) => checker.getConstraintOfTypeParameter(type)),
    getStringType: () => checker.getStringType(),
    isTypeAssignableTo: (source, target) =>
      once(fits, `${source.id}:${target.id}`, () => checker.isTypeAssignableTo(source, target)),
    isArrayType: byId((type) => checker.isArrayType(type)),
    isTupleType: byId((type) => checker.isTupleType(type)),
    typeToString: byId((type) => checker.typeToString(type)),
    getDocumentationCommentOfSymbol: byId((symbol) =>
      checker.getDocumentationCommentOfSymbol(symbol),
    ),
    getJsDocTagsOfSymbol: byId((symbol) => checker.getJsDocTagsOfSymbol(symbol)),
  };
}
