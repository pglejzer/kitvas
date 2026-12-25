// The project's root file, read off TypeScript's syntax tree through the package's unstable sync
// API: the file that makes the React root (`createRoot(…)` then `.render(<…>)`, `hydrateRoot(…, <…>)`)
// or whose default export renders `<html>`; of a Vue application, the file that calls `createApp`, or
// the Nuxt configuration that names its sheets.
// A text test picks the files worth parsing; only those join a small project of their own, kept in
// kitvas's cache folder.

import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join, posix, sep } from 'node:path';
import {
  KitvasError,
  loadDep,
  ownPath,
  pathInside,
  pathTargets,
  readNuxtConfig,
  readProjectResolve,
  typesDir,
} from '../../shared/index.ts';
import type { ReadProjectRoot, RootElement, RootFacts, RootValue } from '../ports/project-root.ts';
import { createProjectFiles } from './project-files.ts';

/** The members of the unstable API's syntax nodes this reader reads, and nothing more. */
type Node = {
  readonly kind: number;
  readonly text?: string | undefined;
  readonly name?: Node | undefined;
  readonly propertyName?: Node | undefined;
  readonly expression?: Node | undefined;
  readonly initializer?: Node | undefined;
  readonly moduleSpecifier?: Node | undefined;
  readonly importClause?: Node | undefined;
  readonly namedBindings?: Node | undefined;
  readonly openingElement?: Node | undefined;
  readonly tagName?: Node | undefined;
  readonly attributes?: Node | undefined;
  readonly arguments?: readonly Node[] | undefined;
  readonly statements?: readonly Node[] | undefined;
  readonly elements?: readonly Node[] | undefined;
  readonly properties?: readonly Node[] | undefined;
  readonly children?: readonly Node[] | undefined;
  readonly modifiers?: readonly Node[] | undefined;
  forEachChild(visit: (node: Node) => unknown): unknown;
};

type KindName =
  | 'Identifier'
  | 'StringLiteral'
  | 'NoSubstitutionTemplateLiteral'
  | 'PropertyAccessExpression'
  | 'CallExpression'
  | 'ParenthesizedExpression'
  | 'ImportDeclaration'
  | 'NamedImports'
  | 'ExportAssignment'
  | 'FunctionDeclaration'
  | 'DefaultKeyword'
  | 'JsxElement'
  | 'JsxSelfClosingElement'
  | 'JsxFragment'
  | 'JsxAttribute'
  | 'JsxExpression';

type Kinds = Readonly<Record<KindName, number>>;

type Api = {
  updateSnapshot(params: { openProjects: string[] }): {
    getProjects(): readonly { program: { getSourceFile(file: string): Node | undefined } }[];
  };
  close(): void;
};

type SyncApi = { API: new (options: { cwd: string }) => Api };

/** A script that may hold JSX; a file of types holds none. */
const SCRIPT = /\.(?:[jt]sx?|mjs)$/;
const TYPES = /\.d\.m?ts$/;
/** The text test: a file without one of these is never parsed. */
const MAYBE_ROOT = {
  react: /\bcreateRoot\s*\(|\bhydrateRoot\s*\(|<html[\s>]/,
  vue: /\bcreateApp\s*\(/,
};
const PROVIDER = /Provider$/;
const STYLE = /\.(?:css|s[ac]ss)$/;
const FILES_MAX = 20_000;

const slashes = (path: string): string => path.split(sep).join('/');

/** An imported name: where from (a relative specifier as a project path) and its exported name. */
type Imported = { from: string; name: string; relative: boolean };

type Reading = { k: Kinds; imports: Map<string, Imported> };

type Syntax = { k: Kinds; ownFile: (specifier: string) => string | undefined };

function eachUnder(node: Node, visit: (node: Node) => void): void {
  node.forEachChild((child) => {
    visit(child);
    eachUnder(child, visit);
    return undefined;
  });
}

const unwrap = (node: Node | undefined, k: Kinds): Node | undefined =>
  node?.kind === k.ParenthesizedExpression ? unwrap(node.expression, k) : node;

/** The name a call calls: `f(…)` and `a.f(…)` are both `f`. */
function calleeName(call: Node, k: Kinds): string | undefined {
  const callee = call.expression;
  if (callee?.kind === k.Identifier) return callee.text;
  if (callee?.kind === k.PropertyAccessExpression) return callee.name?.text;
  return undefined;
}

const isJsx = (node: Node | undefined, k: Kinds): node is Node =>
  node?.kind === k.JsxElement ||
  node?.kind === k.JsxSelfClosingElement ||
  node?.kind === k.JsxFragment;

/** The tag of an element; undefined for a fragment. */
const tagOf = (node: Node, k: Kinds): Node | undefined =>
  node.kind === k.JsxElement ? node.openingElement?.tagName : node.tagName;

/**
 * The side-effect imports of style files and the named imports of a file, in order. `ownFile`: the
 * file of the project a specifier leads to by the project's own patterns.
 */
function importsOf(
  file: Node,
  path: string,
  { k, ownFile }: Syntax,
): { imports: Map<string, Imported>; styles: string[] } {
  const imports = new Map<string, Imported>();
  const styles: string[] = [];
  const dir = posix.dirname(path);
  for (const statement of file.statements ?? []) {
    if (statement.kind !== k.ImportDeclaration) continue;
    const specifier = statement.moduleSpecifier?.text ?? '';
    const relative = specifier.startsWith('.');
    const from = relative ? posix.join(dir, specifier) : specifier;
    const clause = statement.importClause;
    if (clause === undefined) {
      if (STYLE.test(specifier)) styles.push(relative ? from : (ownFile(specifier) ?? from));
      continue;
    }
    const named = clause.namedBindings;
    if (named?.kind !== k.NamedImports) continue;
    for (const one of named.elements ?? []) {
      const local = one.name?.text;
      const name = one.propertyName?.text ?? local;
      if (local !== undefined && name !== undefined) imports.set(local, { from, name, relative });
    }
  }
  return { imports, styles };
}

/** The JSX a `.render(…)` call of a `createRoot` file, or a `hydrateRoot` call, renders. */
function renderedJsx(file: Node, k: Kinds): Node | undefined {
  let creates = false;
  let rendered: Node | undefined;
  eachUnder(file, (node) => {
    if (node.kind !== k.CallExpression) return;
    const name = calleeName(node, k);
    const args = node.arguments ?? [];
    const hydrates = name === 'hydrateRoot';
    if (name === 'createRoot' || hydrates) creates = true;
    const jsx = unwrap(hydrates ? args[1] : args[0], k);
    const renders = name === 'render' && node.expression?.kind === k.PropertyAccessExpression;
    if (rendered === undefined && (hydrates || renders) && isJsx(jsx, k)) rendered = jsx;
  });
  return creates ? rendered : undefined;
}

/** The `<html>` element the file's default export renders. */
function layoutHtml(file: Node, k: Kinds): Node | undefined {
  const exported = (file.statements ?? []).find(
    (statement) =>
      statement.kind === k.ExportAssignment ||
      (statement.kind === k.FunctionDeclaration &&
        (statement.modifiers ?? []).some((one) => one.kind === k.DefaultKeyword)),
  );
  if (exported === undefined) return undefined;
  let html: Node | undefined;
  eachUnder(exported, (node) => {
    if (html === undefined && node.kind === k.JsxElement && tagOf(node, k)?.text === 'html') {
      html = node;
    }
  });
  return html;
}

/** True when `node`, or an element under it, has a tag whose name ends in `Provider`. */
function holdsProvider(node: Node, k: Kinds): boolean {
  const named = (one: Node): boolean => isJsx(one, k) && PROVIDER.test(tagOf(one, k)?.text ?? '');
  let found = named(node);
  eachUnder(node, (child) => {
    if (named(child)) found = true;
  });
  return found;
}

function attributeValue(initializer: Node | undefined, reading: Reading): RootValue {
  const { k } = reading;
  const value =
    initializer?.kind === k.JsxExpression ? unwrap(initializer.expression, k) : initializer;
  if (value?.kind === k.StringLiteral || value?.kind === k.NoSubstitutionTemplateLiteral) {
    return { text: value.text ?? '' };
  }
  const imported = value?.kind === k.Identifier ? reading.imports.get(value.text ?? '') : undefined;
  if (imported?.relative === true) return { from: imported.from, name: imported.name };
  return { open: true };
}

/** The element of `node` when its tag is an imported provider. */
function providerOf(node: Node, reading: Reading): RootElement | undefined {
  const { k } = reading;
  const tag = tagOf(node, k);
  const imported = tag?.kind === k.Identifier ? reading.imports.get(tag.text ?? '') : undefined;
  if (imported === undefined || !PROVIDER.test(imported.name)) return undefined;
  const attributes = (node.kind === k.JsxElement ? node.openingElement : node)?.attributes;
  const props = (attributes?.properties ?? []).flatMap((one) => {
    const name = one.kind === k.JsxAttribute ? one.name?.text : undefined;
    return name === undefined ? [] : [{ name, value: attributeValue(one.initializer, reading) }];
  });
  return { name: imported.name, from: imported.from, props };
}

/** The providers from `root` inward, along the child that holds a further provider. */
function providersFrom(root: Node, reading: Reading): RootElement[] {
  const { k } = reading;
  const found: RootElement[] = [];
  let node: Node | undefined = root;
  while (node !== undefined) {
    const provider = providerOf(node, reading);
    if (provider !== undefined) found.push(provider);
    node = (node.children ?? []).find((child) => isJsx(child, k) && holdsProvider(child, k));
  }
  return found;
}

function rootOf(source: Node, path: string, syntax: Syntax): RootFacts | undefined {
  const { k } = syntax;
  const root = renderedJsx(source, k) ?? layoutHtml(source, k);
  if (root === undefined) return undefined;
  const { imports, styles } = importsOf(source, path, syntax);
  return { file: path, elements: providersFrom(root, { k, imports }), styles };
}

/** A file that calls the `createApp` it imports from `vue`. */
function vueRootOf(source: Node, path: string, syntax: Syntax): RootFacts | undefined {
  const { k } = syntax;
  const { imports, styles } = importsOf(source, path, syntax);
  let creates = false;
  eachUnder(source, (node) => {
    if (node.kind !== k.CallExpression || node.expression?.kind !== k.Identifier) return;
    const imported = imports.get(node.expression.text ?? '');
    if (imported?.from === 'vue' && imported.name === 'createApp') creates = true;
  });
  return creates ? { file: path, elements: [], styles } : undefined;
}

const ROOT_OF = { react: rootOf, vue: vueRootOf };

export function createRootReader({ roots }: { roots: string[] }): ReadProjectRoot {
  return async (project, workspace, framework) => {
    const home = realpathSync.native(project);
    const disk = createProjectFiles(home);
    const decoder = new TextDecoder();
    const { paths } = readProjectResolve(home, undefined);
    const ownFile = (specifier: string): string | undefined =>
      pathTargets(paths, specifier)
        .flatMap((target) => pathInside(home, target) ?? [])
        .find((path) => disk.readBytes(path) !== undefined);
    if (framework === 'vue') {
      const nuxt = readNuxtConfig((path) => {
        const bytes = disk.readBytes(path);
        return bytes && decoder.decode(bytes);
      });
      if (nuxt !== undefined && nuxt.css.length > 0) {
        const styles = nuxt.css.map((sheet) => ownFile(sheet) ?? sheet);
        return { file: nuxt.file, elements: [], styles };
      }
    }
    const candidates = disk
      .walk('', { skip: ['node_modules', '.*'], cap: FILES_MAX })
      .filter((path) => SCRIPT.test(path) && !TYPES.test(path))
      .filter((path) => {
        const bytes = disk.readBytes(path);
        return bytes !== undefined && MAYBE_ROOT[framework].test(decoder.decode(bytes));
      });
    if (candidates.length === 0) return undefined;

    const ts = await loadDep<SyncApi>('typescript/unstable/sync', roots);
    const { SyntaxKind } = await loadDep<{ SyntaxKind: Kinds }>('typescript/unstable/ast', roots);
    const dir = join(typesDir(realpathSync.native(workspace)), 'root');
    const configFile = ownPath(join(dir, 'tsconfig.json'));
    mkdirSync(dir, { recursive: true });
    const absolute = (path: string): string => slashes(join(home, path));
    const config = {
      // Syntax only: no library, no module followed.
      compilerOptions: {
        allowJs: true,
        jsx: 'preserve',
        noEmit: true,
        noLib: true,
        noResolve: true,
        types: [],
      },
      files: candidates.map(absolute),
    };
    writeFileSync(configFile, `${JSON.stringify(config, null, 2)}\n`);

    let api: Api;
    try {
      api = new ts.API({ cwd: dir });
    } catch {
      // The checker is a binary of the platform's own package; without it the API cannot start.
      throw new KitvasError('DEPS_MISSING', { name: 'typescript' });
    }
    try {
      const program = api.updateSnapshot({ openProjects: [configFile] }).getProjects()[0]?.program;
      for (const path of candidates) {
        const source = program?.getSourceFile(absolute(path));
        const facts =
          source === undefined
            ? undefined
            : ROOT_OF[framework](source, path, { k: SyntaxKind, ownFile });
        if (facts !== undefined) return facts;
      }
      return undefined;
    } finally {
      api.close();
    }
  };
}
