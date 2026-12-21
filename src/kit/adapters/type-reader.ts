// The type reader over the project on disk: TypeScript's checker, through the package's unstable
// sync API (a child process the API starts), reads what a package's or a project's modules export.
// A probe file imports each module as a namespace and declares React's reference types, an empty
// object and an empty array as values, so the checker can hold every type against them. JavaScript is read too (`allowJs`): an export
// declared in a JavaScript module is read from its syntax by `js-props.ts`, merged with the checker.
// A generic component is read again as `<X />` resolves it, from the probe drawing each one.

import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import {
  type ExportFacts,
  PROVIDER_NAME,
  type ReadTypes,
  type TypeReader,
  type TypeRequest,
} from '../../compile/index.ts';
import {
  ASSETS,
  type DeclaredResolve,
  KitvasError,
  loadDep,
  reactTypesDir,
  readProjectResolve,
  typesConfig,
  typesDir,
} from '../../shared/index.ts';
import { mergedProps } from './js-merge.ts';
import {
  JS_DEPTH,
  type JsNode,
  type Kinds,
  type RuntimeComponent,
  runtimeComponent,
} from './js-props.ts';
import type { SyncModule, TsChecker, TsSignature, TsSymbol, TsType } from './type-reader-api.ts';
import { propsFamiliesOf } from './type-reader-elements.ts';
import { type FitValue, withFits } from './type-reader-fits.ts';
import {
  familyKey,
  genericProps,
  namedKey,
  propsOf,
  REACT_VALUES,
  type Reading,
  signaturesOf,
  tagsOf,
  takenBy,
  takesProps,
  typed,
} from './type-reader-props.ts';

type Opened = {
  readonly checker: TsChecker;
  readonly program: { getSourceFile(file: string): JsNode | undefined };
};

type TsApi = {
  updateSnapshot(params: { openProjects?: string[]; fileChanges?: { changed: string[] } }): {
    getProjects(): readonly Opened[];
  };
  close(): void;
};

type SyncApi = SyncModule & { API: new (options: { cwd: string }) => TsApi };

/** An export declared in one of these is read from its syntax: the checker types it loosely. */
const SCRIPT = /\.(?:jsx?|mjs|cjs)$/;

const slashes = (path: string): string => path.split(sep).join('/');

const CAPITAL = /^[A-Z]/;

/** The values the probe declares after React's, for types every type is held to. */
const HELD_VALUES = ['empty', 'none'] as const;

/**
 * The probe's text and the place of each name in its array: React's values, the held values, then
 * `M<i>`. After
 * it, one statement draws each of `elements` (`<M0.Frame />`), in order.
 */
function probeText(
  specifiers: string[],
  elements: string[],
): { text: string; positions: number[] } {
  let text = [
    ...specifiers.map(
      (specifier, index) => `import * as M${index} from ${JSON.stringify(specifier)};`,
    ),
    'import type { ElementType, FunctionComponent, JSXElementConstructor, ReactElement, ReactNode } from "react";',
    'declare const node: ReactNode;',
    'declare const element: ReactElement;',
    'declare const elementType: ElementType;',
    // Any component is assignable to it: a parameter of `never` takes every props type.
    'declare const component: JSXElementConstructor<never>;',
    // It is assignable to every slot that takes components: its props ask for nothing.
    'declare const plainComponent: FunctionComponent<object>;',
    // What an example writes for a callback: a callable it does not fit is one React makes.
    'declare const plainFunction: () => never;',
    // A tag a prop that takes React's element type takes, as a string.
    'declare const tag: "svg";',
    'const empty = {};',
    'declare const none: never[];',
    'export const probe = [',
  ].join('\n');
  const positions: number[] = [];
  const names = [...REACT_VALUES, ...HELD_VALUES, ...specifiers.map((_, index) => `M${index}`)];
  for (const [index, name] of names.entries()) {
    if (index > 0) text += ', ';
    positions.push(text.length);
    text += name;
  }
  const drawn = elements.map((element, index) => `export const g${index} = <${element} />;\n`);
  return { text: `${text}];\n${drawn.join('')}`, positions };
}

function internal(detail: string): KitvasError {
  return new KitvasError('INTERNAL', { detail });
}

/**
 * A generic signature of an export, read again from the probe's element `expression`; its props
 * are read only then, so the ones the resolved signature replaces are never read.
 */
type Pending = { expression: string; entry: ExportFacts; at: number; signature: TsSignature };

const isGeneric = (signature: TsSignature): boolean => (signature.typeParameters?.length ?? 0) > 0;

type Held = {
  name: string;
  module: string;
  symbol: TsSymbol;
  type: TsType;
  key: string;
  /** How the probe names the value: `M0.Card.Section`. */
  expression: string;
};

/** The component the first of a symbol's declarations that holds one holds. */
function runtimeOf(reading: Reading, symbol: TsSymbol): RuntimeComponent | undefined {
  for (const handle of symbol.declarations) {
    const node = handle.resolve();
    const found = node === undefined ? undefined : runtimeComponent(node, reading.js);
    if (found !== undefined) return found;
  }
  return undefined;
}

/**
 * An export declared in a JavaScript module: a component by its declaration, never by its type (the
 * checker types much compiled code `any`, which every type takes); its props merged with the
 * checker's.
 */
function scriptFacts(reading: Reading, held: Held, path: string): ExportFacts {
  const { checker } = reading;
  const { name, module, symbol, type, key } = held;
  const runtime = runtimeOf(reading, symbol);
  const component = runtime !== undefined && CAPITAL.test(name);
  const last = signaturesOf(reading, type).at(-1);
  const checked = last === undefined ? [] : propsOf(reading, last);
  return {
    name,
    module,
    key,
    component,
    callable: runtime !== undefined,
    context: false,
    signatures: component ? [mergedProps(runtime, checked, `${path}:${name}`)] : [],
    members: [],
    doc: checker.getDocumentationCommentOfSymbol(symbol),
    tags: tagsOf(checker, symbol),
    // The checker types a script's values loosely: none is known to hold a declared type.
    valueType: '',
    makes: '',
    params: [],
    argument: null,
    rest: [],
    propsFamilies: [],
  };
}

function exportFacts(
  reading: Reading,
  held: Held,
  withMembers: boolean,
  pending: Pending[],
): ExportFacts {
  const { checker, ts } = reading;
  const { name, module, symbol, type, key, expression } = held;
  const path = symbol.declarations[0]?.path;
  if (path !== undefined && SCRIPT.test(path)) return scriptFacts(reading, held, path);
  const calls = checker.getSignaturesOfType(type, ts.SignatureKind.Call);
  // React draws a lower-case name as a tag of the page, never as a component.
  const component =
    CAPITAL.test(name) &&
    checker.isTypeAssignableTo(type, reading.react.component) &&
    takesProps(reading, type);
  const properties = checker.getPropertiesOfType(type);
  const names = new Set(properties.map((property) => property.name));
  const context = names.has('Provider') && names.has('Consumer');
  const signatures = component ? signaturesOf(reading, type) : [];
  const last = signatures.at(-1);
  const members =
    withMembers && component && !context
      ? typed(
          checker,
          properties.filter((property) => CAPITAL.test(property.name)),
        )
          .map(([member, memberType]) =>
            exportFacts(
              reading,
              {
                name: member.name,
                module,
                symbol: member,
                type: memberType,
                // The value it holds: `typeof Part` is the type of Part's own symbol.
                key: String(memberType.getSymbol()?.id ?? member.id),
                expression: `${expression}.${member.name}`,
              },
              false,
              pending,
            ),
          )
          .filter((member) => member.component)
      : [];
  // What a function that is no component makes, and what it takes to make it.
  const maker = component ? undefined : calls[0];
  const made = maker === undefined ? undefined : checker.getReturnTypeOfSignature(maker);
  const makes = made === undefined ? '' : familyKey(reading, made);
  const entry: ExportFacts = {
    name,
    module,
    key,
    component,
    callable: calls.length > 0,
    context,
    signatures: signatures.map((signature) =>
      isGeneric(signature) ? [] : propsOf(reading, signature),
    ),
    members,
    doc: checker.getDocumentationCommentOfSymbol(symbol),
    tags: tagsOf(checker, symbol),
    valueType: component ? '' : namedKey(type),
    makes,
    ...(maker === undefined || makes === ''
      ? { params: [], argument: null, rest: [] }
      : takenBy(reading, maker)),
    propsFamilies: last === undefined ? [] : propsFamiliesOf(reading, last),
  };
  for (const [at, signature] of signatures.entries()) {
    if (isGeneric(signature)) pending.push({ expression, entry, at, signature });
  }
  return entry;
}

function readExports(
  reading: Reading,
  request: TypeRequest,
  namespaces: (TsSymbol | undefined)[],
  pending: Pending[],
): ReadTypes {
  const { checker, ts } = reading;
  const exports: ExportFacts[] = [];
  const missing: string[] = [];
  const seen = new Set<number>();
  const fitValues: FitValue[] = [];
  const providers: { entry: ExportFacts; type: TsType }[] = [];
  for (const [index, module] of request.modules.entries()) {
    const namespace = namespaces[index];
    const target = namespace === undefined ? undefined : checker.getAliasedSymbol(namespace);
    if (target === undefined || checker.isUnknownSymbol(target)) {
      missing.push(module);
      continue;
    }
    const values: { name: string; value: TsSymbol }[] = [];
    for (const exported of checker.getExportsOfModule(target)) {
      const value =
        (exported.flags & ts.SymbolFlags.Alias) !== 0
          ? checker.getAliasedSymbol(exported)
          : exported;
      if ((value.flags & ts.SymbolFlags.Value) === 0 || seen.has(value.id)) continue;
      seen.add(value.id);
      values.push({ name: exported.name, value });
    }
    const types = checker.getTypeOfSymbol(values.map((entry) => entry.value));
    for (const [at, { name, value }] of values.entries()) {
      const type = types[at];
      if (type === undefined) continue;
      const held = {
        name,
        module,
        symbol: value,
        type,
        key: String(value.id),
        expression: `M${index}.${name}`,
      };
      const entry = exportFacts(reading, held, true, pending);
      exports.push(entry);
      if (!entry.component && !entry.callable && entry.valueType !== '') {
        fitValues.push({ name, module, type });
      }
      if (entry.component && PROVIDER_NAME.test(name)) providers.push({ entry, type });
    }
  }
  addFits(reading, providers, fitValues);
  return { exports, missing };
}

/**
 * Gives the optional object props of each provider component (`<X>Provider`, not generic) the
 * values of its module that fit them.
 */
function addFits(
  reading: Reading,
  providers: { entry: ExportFacts; type: TsType }[],
  values: FitValue[],
): void {
  const cache = new Map<string, string[]>();
  for (const { entry, type } of providers) {
    const signature = signaturesOf(reading, type).at(-1);
    const props = entry.signatures.at(-1);
    if (signature === undefined || props === undefined || isGeneric(signature)) continue;
    entry.signatures[entry.signatures.length - 1] = withFits(
      reading,
      signature,
      props,
      entry.module,
      values,
      cache,
    );
  }
}

/**
 * The props of each generic signature as JSX resolves them, from the probe's elements (the last
 * statements of `file`, in the order of `pending`): each type parameter takes its default, else its
 * constraint. A prop typed by a type parameter keeps its declared facts (a polymorphic `as`). A
 * signature the checker does not resolve keeps its declared props. The declared ones are read from
 * `declared`, the first snapshot's reading: a snapshot stays open until the API closes.
 */
function resolveGeneric(
  declared: Reading,
  reading: Reading,
  file: JsNode | undefined,
  pending: Pending[],
): void {
  const statements = file?.statements ?? [];
  const first = statements.length - pending.length;
  for (const [index, { entry, at, signature }] of pending.entries()) {
    const element = statements[first + index]?.declarationList?.declarations?.[0]?.initializer;
    const resolved =
      element === undefined ? undefined : reading.checker.getResolvedSignature(element);
    if (resolved === undefined) {
      entry.signatures[at] = propsOf(declared, signature);
      continue;
    }
    const held = genericProps(declared, signature);
    entry.signatures[at] = propsOf(reading, resolved).map(
      (prop) => held.find((one) => one.name === prop.name) ?? prop,
    );
  }
}

export function createTypeReader({
  roots,
}: {
  roots: string[];
}): (project: string, resolve: DeclaredResolve | undefined) => TypeReader {
  return (project, resolve) => async (request) => {
    const ts = await loadDep<SyncApi>('typescript/unstable/sync', roots);
    const { SyntaxKind } = await loadDep<{ SyntaxKind: Kinds }>('typescript/unstable/ast', roots);
    const home = realpathSync.native(project);
    const dir = typesDir(home);
    mkdirSync(dir, { recursive: true });
    // `.tsx`: the probe draws the generic components as elements.
    const probeFile = slashes(join(dir, 'probe.tsx'));
    const configFile = join(dir, 'tsconfig.json');
    // A project's module by its absolute path, a package's by its specifier.
    const specifiers = request.modules.map((module) =>
      request.kind === 'repo' ? slashes(join(home, module)) : module,
    );
    const probe = probeText(specifiers, []);
    const reactTypes = slashes(realpathSync.native(reactTypesDir(roots, home)));
    writeFileSync(probeFile, probe.text);
    const base = typesConfig({
      entry: probeFile,
      reactTypes,
      assets: slashes(realpathSync.native(ASSETS)),
      project: readProjectResolve(home, resolve),
    });
    // JavaScript modules are read too, a package's own tree and a dependency without types.
    const compilerOptions = {
      ...base.compilerOptions,
      allowJs: true,
      maxNodeModuleJsDepth: JS_DEPTH,
    };
    const config = { ...base, compilerOptions };
    writeFileSync(configFile, `${JSON.stringify(config, null, 2)}\n`);

    /** The reading of one snapshot's project, and the namespaces of the request's modules. */
    const open = (opened: Opened | undefined) => {
      if (opened === undefined) throw internal(`no project opened from ${configFile}`);
      const checker = opened.checker;
      const symbols = checker.getSymbolAtPosition(probeFile, probe.positions);
      const held = REACT_VALUES.length + HELD_VALUES.length;
      const values = symbols.slice(0, held);
      const [
        node,
        element,
        elementType,
        component,
        plainComponent,
        plainFunction,
        tag,
        empty,
        none,
      ] = checker.getTypeOfSymbol(
        values.flatMap((symbol) => (symbol === undefined ? [] : [symbol])),
      );
      if (
        !node ||
        !element ||
        !elementType ||
        !component ||
        !plainComponent ||
        !plainFunction ||
        !tag
      ) {
        throw internal(`React's types did not resolve from ${reactTypes}`);
      }
      // The lib's array: its first declaration's folder holds TypeScript's own lib files.
      const lib = none?.getSymbol()?.declarations[0]?.path;
      if (!empty || !none || lib === undefined) {
        throw internal("the probe's own values did not resolve");
      }
      const reading: Reading = {
        checker,
        ts,
        // A prop's type is read without null and undefined, so the node it is held to is too.
        react: {
          node: checker.getNonNullableType(node) ?? node,
          element,
          elementType,
          component,
          plainComponent,
          plainFunction,
          tag,
        },
        string: checker.getStringType(),
        empty,
        none,
        reactDir: `${reactTypes.toLowerCase()}/`,
        libDir: lib.toLowerCase().slice(0, lib.lastIndexOf('/') + 1),
        types: new Map(),
        props: new Map(),
        declared: new Map(),
        js: { kinds: SyntaxKind, load: (file) => opened.program.getSourceFile(file) },
      };
      return { reading, namespaces: symbols.slice(held), opened };
    };

    let api: TsApi;
    try {
      api = new ts.API({ cwd: dir });
    } catch {
      // The checker is a binary of the platform's own package; without it the API cannot start.
      throw new KitvasError('DEPS_MISSING', { name: 'typescript' });
    }
    try {
      const first = open(api.updateSnapshot({ openProjects: [configFile] }).getProjects()[0]);
      const pending: Pending[] = [];
      const read = readExports(first.reading, request, first.namespaces, pending);
      if (pending.length === 0) return read;
      // The probe draws each generic component; its names keep their places, so the reading of
      // the next snapshot finds React's values where the first did.
      writeFileSync(
        probeFile,
        probeText(
          specifiers,
          pending.map((one) => one.expression),
        ).text,
      );
      const next = open(
        api
          .updateSnapshot({ openProjects: [configFile], fileChanges: { changed: [probeFile] } })
          .getProjects()[0],
      );
      resolveGeneric(
        first.reading,
        next.reading,
        next.opened.program.getSourceFile(probeFile),
        pending,
      );
      return read;
    } finally {
      api.close();
    }
  };
}
