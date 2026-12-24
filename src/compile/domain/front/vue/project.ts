// What the files of a project give each other: the constants and the functions of its scripts, and
// what each `.vue` file reads off its props. Each file is read once.

import { joined } from '../angular/carry/packs.ts';
import { kitName } from './files.ts';
import type { VueFolderRequest } from './folder.ts';
import { moduleScope, type Reads, readsOf } from './reads.ts';
import { type Block, constantsOf, type Node, parseScript, parseSfc, type Sfc } from './sfc.ts';
import { type Closure, functionShape, type Scope, type Shape } from './shape.ts';

/** What an import may leave out of the name of a script file, in the order it is tried. */
const SCRIPT_ENDS = ['', '.ts', '.js', '.mjs', '/index.ts', '/index.js'];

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

  const scripts = new Map<string, Block | undefined>();
  /** The first script file that `files` name. */
  const scriptAt = (files: string[]): { path: string; block: Block } | undefined => {
    const paths = files.flatMap((file) => SCRIPT_ENDS.map((end) => file + end));
    for (const path of paths.filter((one) => /\.(?:ts|js|mjs)$/.test(one))) {
      if (!scripts.has(path)) {
        const text = read(path);
        scripts.set(path, text === undefined ? undefined : parseScript(compiler, path, text));
      }
      const block = scripts.get(path);
      if (block !== undefined) return { path, block };
    }
    return undefined;
  };
  const constantOf = (path: string, specifier: string, name: string): Node | undefined => {
    const script = scriptAt(targets(path, specifier));
    return script && constantsOf([script.block]).get(name);
  };

  const scopes = new Map<string, Scope>();
  const functionIn = (files: string[], name: string): Closure | undefined => {
    const script = scriptAt(files);
    if (script === undefined) return undefined;
    const { path, block } = script;
    const scope =
      scopes.get(path) ??
      moduleScope([block], given, (specifier, one) => functionIn(targets(path, specifier), one));
    scopes.set(path, scope);
    return scope.get(name)?.run?.();
  };
  /** What the project's build gives every file; a function is read when it is called. */
  const given: Scope = new Map(
    Array.from(names.values, ([name, { from, exported }]): [string, Shape] => [
      name,
      functionShape(() => functionIn(inside(from), exported)),
    ]),
  );

  /** The file of the component the file `path` draws as `name`: by its import, else by its name. */
  const componentFile = (path: string, sfc: Sfc, name: string): string | undefined => {
    const asked = kitName(name);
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
      functionOf: (specifier, name) => functionIn(targets(path, specifier), name),
      drawn: (name) => {
        const file = componentFile(path, sfc, name);
        return file === undefined ? undefined : reads(file)?.props;
      },
    });
    known.set(path, found);
    return found;
  };

  return { load, targets, constantOf, reads };
}
