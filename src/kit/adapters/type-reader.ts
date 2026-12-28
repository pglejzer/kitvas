// The type reader over the project on disk: TypeScript's checker, through the package's unstable
// sync API (a child process the API starts), reads what a package's or a project's modules export.
// A probe file imports each module as a namespace and declares React's reference types, an empty
// object, an empty array and the page's body and window as values, so the checker can hold every type
// against them. JavaScript is read too (`allowJs`): an export declared in a JavaScript module is read
// from its syntax by `js-props.ts`, merged with the checker; of a typed module's code only the
// literal defaults are read so.
// A generic component is read again as `<X />` resolves it, from the probe drawing each one.

import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import type { ExportFacts, TypeReader, TypeRequest } from '../../compile/index.ts';
import {
  ASSETS,
  type DeclaredResolve,
  KitvasError,
  loadDep,
  ownPath,
  reactTypesDir,
  readProjectResolve,
  typesConfig,
  typesDir,
  vuePaths,
} from '../../shared/index.ts';
import { mergedProps, withDefaults } from './js-merge.ts';
import {
  JS_DEPTH,
  type JsNode,
  type Kinds,
  type RuntimeComponent,
  runtimeComponent,
} from './js-props.ts';
import type { SyncModule, TsChecker, TsSignature, TsSymbol, TsType } from './type-reader-api.ts';
import { rememberingChecker } from './type-reader-checker.ts';
import { familyKey, propsFamiliesOf } from './type-reader-elements.ts';
import { addFits, type ExportedValue } from './type-reader-fits.ts';
import { namedKey, REACT_VALUES, type Reading, tagsOf, typed } from './type-reader-props.ts';
import {
  calledAs,
  genericProps,
  isGeneric,
  propsOf,
  signaturesOf,
  takenBy,
  takesProps,
} from './type-reader-signatures.ts';
import { isBase, passedOn, targetOf, valuesOfModule } from './type-reader-values.ts';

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

/** A file of types alone: it holds no code to read a default from. */
const TYPES_ONLY = /\.d\.[cm]?ts$/;

const slashes = (path: string): string => path.split(sep).join('/');

const CAPITAL = /^[A-Z]/;

/** The values the probe declares after React's, for types every type is held to; `window` is the page's own. */
const HELD_VALUES = ['empty', 'none', 'body', 'window'] as const;

/**
 * The probe's text and the place of each name in its array: React's values, the held values, then
 * `M<i>`. After it, one statement draws each of `elements` (`<M0.Frame />`), in order.
 */
function probeText(
  specifiers: string[],
  elements: string[],
): { text: string; positions: number[] } {
  let text = [
    ...specifiers.map(
      (specifier, index) => `import * as M${index} from ${JSON.stringify(specifier)};`,
    ),
    'import type { CSSProperties, ElementType, FunctionComponent, JSXElementConstructor, ReactElement, ReactNode } from "react";',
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
    'declare const style: CSSProperties;',
    'const empty = {};',
    'declare const none: never[];',
    'declare const body: HTMLElement;',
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
type Pending = {
  expression: string;
  entry: ExportFacts;
  at: number;
  signature: TsSignature;
  runtime: RuntimeComponent | undefined;
};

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
    constructs: false,
    base: component && isBase(reading, type),
    pushes: [],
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
  const typesOnly = path === undefined || TYPES_ONLY.test(path);
  const runtime = component && !typesOnly ? runtimeOf(reading, symbol) : undefined;
  // What a function that is no component makes, or a class, and what it takes to make it.
  const call = component ? undefined : calls[0];
  const [construct] =
    component || calls.length > 0
      ? []
      : checker.getSignaturesOfType(type, ts.SignatureKind.Construct);
  const constructs = construct?.isAbstract === false;
  // A component has its static ones; an object no one calls or constructs holds its own.
  const holds = component || (calls.length === 0 && construct === undefined);
  const members =
    withMembers && holds && !context
      ? typed(
          checker,
          properties.filter((property) => CAPITAL.test(property.name)),
        )
          .map(([member, memberType]) => {
            const target = targetOf(reading, member);
            // A module's constant is the value itself; else its type names it (`typeof Part`).
            const own =
              (target.flags & ts.SymbolFlags.Variable) !== 0 ? target : memberType.getSymbol();
            return exportFacts(
              reading,
              {
                name: member.name,
                module,
                symbol: target,
                type: memberType,
                key: String((own ?? member).id),
                expression: `${expression}.${member.name}`,
              },
              false,
              pending,
            );
          })
          .filter((member) => member.component)
      : [];
  const signature = constructs ? construct : call;
  const made = signature === undefined ? undefined : checker.getReturnTypeOfSignature(signature);
  const makes = made === undefined ? '' : familyKey(reading, made);
  const maker = makes !== '' || constructs ? signature : undefined;
  const entry: ExportFacts = {
    name,
    module,
    key,
    component,
    callable: calls.length > 0,
    constructs,
    base: component && isBase(reading, type),
    pushes: [],
    context,
    signatures: signatures.map((signature) =>
      isGeneric(signature) ? [] : withDefaults(runtime, propsOf(reading, signature)),
    ),
    members,
    doc: checker.getDocumentationCommentOfSymbol(symbol),
    tags: tagsOf(checker, symbol),
    valueType: component ? '' : namedKey(type),
    ...(call === undefined ? {} : { called: calledAs(reading, name, call) }),
    makes,
    ...(maker === undefined ? { params: [], argument: null, rest: [] } : takenBy(reading, maker)),
    ...(maker !== undefined && isGeneric(maker) ? { generic: true as const } : {}),
    propsFamilies: last === undefined ? [] : propsFamiliesOf(reading, last),
    ...(component && withMembers ? passedOn(reading, symbol, module) : {}),
  };
  for (const [at, signature] of signatures.entries()) {
    if (isGeneric(signature)) pending.push({ expression, entry, at, signature, runtime });
  }
  return entry;
}

/** A value a module of the request exports, with how the probe names it. */
type RequestValue = ExportedValue & { expression: string };

/** The values the request's modules export, each once, and the modules that did not resolve. */
function readValues(
  reading: Reading,
  request: TypeRequest,
  namespaces: (TsSymbol | undefined)[],
): { values: RequestValue[]; missing: string[] } {
  const { checker } = reading;
  const values: RequestValue[] = [];
  const missing: string[] = [];
  const seen = new Set<number>();
  for (const [index, module] of request.modules.entries()) {
    const namespace = namespaces[index];
    const target = namespace === undefined ? undefined : checker.getAliasedSymbol(namespace);
    if (target === undefined || checker.isUnknownSymbol(target)) {
      missing.push(module);
      continue;
    }
    for (const value of valuesOfModule(reading, target, seen)) {
      values.push({ ...value, module, expression: `M${index}.${value.name}` });
    }
  }
  return { values, missing };
}

/**
 * The props of each generic signature as JSX resolves them, from the probe's elements (the last
 * statements of `file`, in the order of `pending`): each type parameter takes its default, else its
 * constraint. A prop typed by a type parameter keeps its declared facts (a polymorphic `as`). A
 * signature the checker does not resolve keeps its declared props. The declared ones are read from
 * `declared`, the first snapshot's reading: a snapshot stays open until the API closes. The answer is
 * the last signature of each component, where it is one resolved here.
 */
function resolveGeneric(
  declared: Reading,
  reading: Reading,
  file: JsNode | undefined,
  pending: Pending[],
): Map<ExportFacts, TsSignature> {
  const lasts = new Map<ExportFacts, TsSignature>();
  const statements = file?.statements ?? [];
  const first = statements.length - pending.length;
  for (const [index, { entry, at, signature, runtime }] of pending.entries()) {
    const element = statements[first + index]?.declarationList?.declarations?.[0]?.initializer;
    const resolved =
      element === undefined ? undefined : reading.checker.getResolvedSignature(element);
    if (resolved === undefined) {
      entry.signatures[at] = withDefaults(runtime, propsOf(declared, signature));
      continue;
    }
    const held = genericProps(declared, signature);
    entry.signatures[at] = withDefaults(
      runtime,
      propsOf(reading, resolved).map((prop) => held.find((one) => one.name === prop.name) ?? prop),
    );
    if (at === entry.signatures.length - 1) lasts.set(entry, resolved);
  }
  return lasts;
}

/** The reader's own files go into `workspace`; `project`, whose modules it reads, may lie elsewhere. */
export function createTypeReader({
  roots,
}: {
  roots: string[];
}): (project: string, resolve: DeclaredResolve | undefined, workspace: string) => TypeReader {
  return (project, resolve, workspace) => async (request) => {
    const ts = await loadDep<SyncApi>('typescript/unstable/sync', roots);
    const { SyntaxKind } = await loadDep<{ SyntaxKind: Kinds }>('typescript/unstable/ast', roots);
    const home = realpathSync.native(project);
    const dir = typesDir(realpathSync.native(workspace));
    // `.tsx`: the probe draws the generic components as elements.
    const probeFile = slashes(ownPath(join(dir, 'probe.tsx')));
    const configFile = ownPath(join(dir, 'tsconfig.json'));
    mkdirSync(dir, { recursive: true });
    // A project's module by its absolute path, a package's by its specifier.
    const specifiers = request.modules.map((module) =>
      request.kind === 'repo' ? slashes(join(home, module)) : module,
    );
    const probe = probeText(specifiers, []);
    const reactTypes = slashes(realpathSync.native(reactTypesDir(roots, home)));
    writeFileSync(probeFile, probe.text);
    const found = readProjectResolve(home, resolve);
    const base = typesConfig({
      entry: probeFile,
      reactTypes,
      assets: slashes(realpathSync.native(ASSETS)),
      project: { ...found, paths: { ...found.paths, ...vuePaths(home) } },
    });
    // JavaScript modules are read too, a package's own tree and a dependency without types.
    const scripts = { allowJs: true, maxNodeModuleJsDepth: JS_DEPTH };
    const config = { ...base, compilerOptions: { ...base.compilerOptions, ...scripts } };
    writeFileSync(configFile, `${JSON.stringify(config, null, 2)}\n`);

    /** The reading of one snapshot's project, and the namespaces of the request's modules. */
    const open = (opened: Opened | undefined) => {
      if (opened === undefined) throw internal(`no project opened from ${configFile}`);
      const checker = rememberingChecker(opened.checker);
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
        style,
        empty,
        none,
        body,
        window,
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
        !tag ||
        !style
      ) {
        throw internal(`React's types did not resolve from ${reactTypes}`);
      }
      // The lib's array: its first declaration's folder holds TypeScript's own lib files.
      const lib = none?.getSymbol()?.declarations[0]?.path;
      if (!empty || !none || !body || !window || lib === undefined) {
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
          style,
        },
        string: checker.getStringType(),
        empty,
        none,
        body,
        window,
        reactDir: `${reactTypes.toLowerCase()}/`,
        libDir: lib.toLowerCase().slice(0, lib.lastIndexOf('/') + 1),
        types: new Map(),
        values: new Map(),
        props: new Map(),
        declared: new Map(),
        spelled: new Map(),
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
      const { values, missing } = readValues(first.reading, request, first.namespaces);
      const exports = values.map((value) =>
        exportFacts(first.reading, { ...value, key: String(value.symbol.id) }, true, pending),
      );
      if (pending.length === 0) {
        addFits(first.reading, exports, values, new Map());
        return { exports, missing };
      }
      // The probe draws each generic component; its names keep their places, so the reading of
      // the next snapshot finds React's values where the first did.
      const drawn = pending.map((one) => one.expression);
      writeFileSync(probeFile, probeText(specifiers, drawn).text);
      const next = open(
        api
          .updateSnapshot({ openProjects: [configFile], fileChanges: { changed: [probeFile] } })
          .getProjects()[0],
      );
      const resolved = resolveGeneric(
        first.reading,
        next.reading,
        next.opened.program.getSourceFile(probeFile),
        pending,
      );
      const again = readValues(next.reading, request, next.namespaces).values;
      addFits(next.reading, exports, again, resolved);
      return { exports, missing };
    } finally {
      api.close();
    }
  };
}
