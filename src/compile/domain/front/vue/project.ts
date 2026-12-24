// What the files of a project give each other: the constants, the functions and the options of its
// scripts, and what each `.vue` file reads off its props. Each file is read once.

import { joined } from '../angular/carry/packs.ts';
import { kitName } from './files.ts';
import type { VueFolderRequest } from './folder.ts';
import { type CodeOf, declareScripts, shapeAt } from './given.ts';
import { type Reads, readsOf } from './reads.ts';
import {
  type Block,
  declaredAs,
  defaultExport,
  exportName,
  importOf,
  memberOf,
  type Node,
  objectOf,
  parseScript,
  parseSfc,
  type Sfc,
} from './sfc.ts';
import { codeShape, emptyShape, type Scope, type Shape, type Written } from './shape.ts';

/** What an import may leave out of the name of a script file, in the order it is tried. */
const SCRIPT_ENDS = ['', '.ts', '.js', '.mjs', '/index.ts', '/index.js'];

/** The scripts of a file, and a piece of code in them. */
type Scripts = { path: string; blocks: Block[] };
type Found = Scripts & { node: Node };

/** The files of the project of `request`; `kitNames` holds the kit's name of each it asks for. */
export function projectFiles(request: VueFolderRequest, kitNames: Map<string, string>) {
  const { compiler, project, read, aliased, names } = request;
  const inside = (file: string): string[] =>
    file.startsWith(`${project}/`) ? [file.slice(project.length + 1)] : [];
  /** The files of the project an import of the file `path` may name, from its root. */
  const targets = (path: string, specifier: string): string[] =>
    (specifier.startsWith('.')
      ? [joined(`${project}/${path}`, specifier)]
      : aliased(specifier)
    ).flatMap(inside);

  const parsed = new Map<string, Sfc | { why: string }>();
  const load = (path: string): Sfc | { why: string } => {
    const known = parsed.get(path);
    if (known !== undefined) return known;
    let found: Sfc | { why: string };
    try {
      const text = read(path);
      found = text === undefined ? { why: 'cannot be read' } : parseSfc(compiler, path, text);
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      found = { why: why.split('\n')[0] ?? why };
    }
    parsed.set(path, found);
    return found;
  };

  const parsedScripts = new Map<string, Block | undefined>();
  /** The first script file that `files` name. */
  const scriptAt = (files: string[]): Scripts | undefined => {
    const paths = files.flatMap((file) => SCRIPT_ENDS.map((end) => file + end));
    for (const path of paths.filter((one) => /\.(?:ts|js|mjs)$/.test(one))) {
      if (!parsedScripts.has(path)) {
        const text = read(path);
        parsedScripts.set(path, text === undefined ? undefined : parseScript(compiler, path, text));
      }
      const block = parsedScripts.get(path);
      if (block !== undefined) return { path, blocks: [block] };
    }
    return undefined;
  };

  /** What `name` is given in a file, by itself or by the file it is imported from. */
  const named = (scripts: Scripts, name: string): Found | undefined => {
    const from = importOf(scripts.blocks, name);
    if (from !== undefined) return exportOf(targets(scripts.path, from.specifier), from.exported);
    const node = declaredAs(scripts.blocks, name);
    return node && { ...scripts, node };
  };
  /** What a script file hands on as `name`. */
  const handedOn = (scripts: Scripts, name: string): Found | undefined => {
    const body = scripts.blocks.flatMap((block) => block.body);
    for (const statement of body) {
      if (statement.type === 'ExportDefaultDeclaration' && name === 'default') {
        const node = statement.declaration;
        return node.type === 'Identifier' ? named(scripts, node.name) : { ...scripts, node };
      }
      if (statement.type !== 'ExportNamedDeclaration') continue;
      for (const one of statement.specifiers) {
        if (one.type !== 'ExportSpecifier' || exportName(one.exported) !== name) continue;
        return statement.source
          ? exportOf(targets(scripts.path, statement.source.value), one.local.name)
          : named(scripts, one.local.name);
      }
    }
    const own = declaredAs(scripts.blocks, name);
    if (own !== undefined) return { ...scripts, node: own };
    // `export *` hands on every name but the default.
    if (name === 'default') return undefined;
    for (const statement of body) {
      if (statement.type !== 'ExportAllDeclaration') continue;
      const found = exportOf(targets(scripts.path, statement.source.value), name);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  /** The exports that are looked for now: files that hand a name on in a circle end there. */
  const asked = new Set<string>();
  const exportOf = (files: string[], name: string): Found | undefined => {
    const scripts = scriptAt(files);
    const key = `${scripts?.path} ${name}`;
    if (scripts === undefined || asked.has(key)) return undefined;
    asked.add(key);
    const found = handedOn(scripts, name);
    asked.delete(key);
    return found;
  };
  const constantOf = (path: string, { blocks }: Sfc, name: string): Node | undefined =>
    named({ path, blocks }, name)?.node;

  const scopes = new Map<string, Scope>();
  const scopeOf = (scripts: Scripts): Scope => {
    const known = scopes.get(scripts.path);
    if (known !== undefined) return known;
    const scope = new Map(given);
    // Known before it is filled: two files may call each other.
    scopes.set(scripts.path, scope);
    declareScripts(scripts.blocks, scope, codesOf(scripts));
    return scope;
  };
  const codes = new Map<string, Written | undefined>();
  /** The function or the object that `find` leads to, looked for once; none for one in a circle. */
  const codeOf = (key: string, find: () => Found | undefined): Written | undefined => {
    if (codes.has(key)) return codes.get(key);
    codes.set(key, undefined);
    const found = find();
    const code = found && shapeAt(found.node, scopeOf(found))?.code?.();
    codes.set(key, code);
    return code;
  };
  const codesOf =
    (scripts: Scripts): CodeOf =>
    (name) =>
      codeOf(`${scripts.path} ${name}`, () => named(scripts, name));
  /** What the project's build gives every file; a function is read when it is called. */
  const given: Scope = new Map(
    Array.from(names.values, ([name, { from, exported }]): [string, Shape] => [
      name,
      codeShape(() => codeOf(name, () => exportOf(inside(from), exported))),
    ]),
  );

  /**
   * The file of the component the file `path` draws as `name`, or registers under it: by its import,
   * else by its name.
   */
  const componentFile = (path: string, sfc: Sfc, name: string): string | undefined => {
    const options = objectOf(defaultExport(sfc)?.declaration);
    const registered = memberOf(objectOf(memberOf(options, 'components')), name);
    const asked = kitName(registered?.type === 'Identifier' ? registered.name : name);
    const imported = sfc.blocks.flatMap(({ body }) =>
      body.flatMap((statement) =>
        statement.type === 'ImportDeclaration' &&
        statement.specifiers.some(
          (one) => one.type === 'ImportDefaultSpecifier' && kitName(one.local.name) === asked,
        )
          ? targets(path, statement.source.value)
          : [],
      ),
    );
    const named = inside(names.components.get(asked)?.from ?? '');
    const own = Array.from(kitNames).flatMap(([file, one]) => (one === asked ? [file] : []));
    return [...imported, ...named, ...own].find((file) => file.endsWith('.vue'));
  };

  const known = new Map<string, Reads | undefined>();
  /** What the file `path` reads off its props; none for one not read, and for one in a circle. */
  const reads = (path: string): Reads | undefined => {
    if (known.has(path)) return known.get(path);
    known.set(path, undefined);
    const sfc = load(path);
    if ('why' in sfc) return undefined;
    const found = readsOf(sfc, {
      names: given,
      codeOf: codesOf({ path, blocks: sfc.blocks }),
      drawn: (name) => {
        const file = componentFile(path, sfc, name);
        if (file === undefined || 'why' in load(file)) return undefined;
        return reads(file)?.taken ?? emptyShape();
      },
    });
    known.set(path, found);
    return found;
  };

  return { load, targets, constantOf, reads };
}
