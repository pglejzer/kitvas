// The members of TypeScript's unstable sync API the type reader calls, and nothing more.

import type { JsNode } from './js-props.ts';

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
  /** A template literal's texts, one more than its holes (`getTypes`). */
  readonly texts?: readonly string[];
  getSymbol(): TsSymbol | undefined;
  getAliasSymbol(): TsSymbol | undefined;
  getAliasTypeArguments(): readonly TsType[];
  getTypes(): readonly TsType[] | undefined;
  isUnionType(): boolean;
  isIntersectionType(): boolean;
  isObjectType(): boolean;
  isTypeParameter(): boolean;
  isTypeReference(): boolean;
  /** The interface a reference to a generic interface instantiates. */
  getTarget(): TsType;
  /** The types a class or interface extends; undefined for any other type. */
  getBaseTypes(): readonly TsType[] | undefined;
};

export type TsSignature = {
  readonly id: number;
  readonly typeParameters?: readonly number[];
  /** The construct signature of an abstract class. */
  readonly isAbstract: boolean;
  getParameters(): readonly TsSymbol[];
};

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
  getIndexInfosOfType(type: TsType): readonly { keyType: TsType; valueType: TsType }[];
  getNonNullableType(type: TsType): TsType | undefined;
  getTypeArguments(type: TsType): readonly TsType[];
  getConstraintOfTypeParameter(type: TsType): TsType | undefined;
  getStringType(): TsType;
  isTypeAssignableTo(source: TsType, target: TsType): boolean;
  isArrayType(type: TsType): boolean;
  isTupleType(type: TsType): boolean;
  typeToString(type: TsType): string;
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
    Variable: number;
  };
  TypeFlags: {
    Any: number;
    Unknown: number;
    Void: number;
    Never: number;
    Null: number;
    String: number;
    Number: number;
    StringLiteral: number;
    BooleanLiteral: number;
    NumberLike: number;
    NumberLiteral: number;
    EnumLiteral: number;
    TemplateLiteral: number;
  };
};
