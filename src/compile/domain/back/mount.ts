// What a run of the package's own code needs of an example: the example in the source's own markup,
// the parts of the package it stands in, what a page puts around it, and what to read on the
// mounted component.

import type { IrComponent, IrExpr, Rest } from '../ir.ts';
import { placed } from './in-place.ts';
import { each, expressions, IDENTIFIER } from './names.ts';
import { SCOPE_MARK, VOID } from './original.ts';

export type CompiledRead = {
  member: string;
  /** The fields below the member the view reads, each as a path; empty: the value itself. */
  fields: string[][];
  /** The arguments the view calls it with at rest; null when the view does not call it. */
  args: Rest[] | null;
};

export type CompiledMount = {
  /** The example in the source's own markup; its own element carries the scope mark. */
  markup: string;
  /** The classes the markup uses: the component, then each part it stands in. */
  imports: { name: string; from: string }[];
  /**
   * What a page needs around the root where it stands (a row in a table); two empty texts mostly.
   */
  frame: [string, string];
  reads: CompiledRead[];
};

/** How many parts deep an example stands at most. */
const DEEPEST = 3;
/** Where the root stands in what `placed` puts around it. */
const ROOT = '\u0000';

/**
 * A text as a single-quoted script literal. A double quote and an ampersand are written as escapes:
 * the first would close the attribute the literal stands in, the second could start an entity.
 */
const scriptText = (text: string): string => {
  const inner = JSON.stringify(text).slice(1, -1);
  const safe = inner.replaceAll('\\"', '\\u0022').replaceAll('&', '\\u0026').replaceAll("'", "\\'");
  return `'${safe}'`;
};

/** The open member a chain of fields starts at, and the fields: `_box.size.wide`. */
function chain(expr: IrExpr): { member: string; path: string[] } | null {
  if (expr.kind === 'read') return expr.from === 'open' ? { member: expr.name, path: [] } : null;
  if (expr.kind !== 'member') return null;
  const inner = chain(expr.object);
  return inner === null ? null : { member: inner.member, path: [...inner.path, expr.name] };
}

/** What the view reads on one open member; `broken`: no one set of arguments can call it. */
type Asked = { paths: string[][]; args: Rest[] | null; broken: boolean };

/**
 * One entry for each open member the look reads, in open order: the fields read on it outside a
 * listener (a path inside a longer one is left out, a method called on its value is no field), and
 * the arguments it is called with. A call with an argument that is no literal, or with two sets of
 * arguments, cannot be asked, as at rest (`at-rest.ts`).
 */
export function readsOf(component: IrComponent): CompiledRead[] {
  const asked = new Map<string, Asked>();
  const of = (member: string): Asked => {
    const found = asked.get(member) ?? { paths: [], args: null, broken: false };
    asked.set(member, found);
    return found;
  };
  for (const { expr, look } of expressions(component)) {
    if (!look) continue;
    const methods = new Set<IrExpr>();
    each(expr, (inner) => {
      if (inner.kind === 'call') {
        methods.add(inner.callee);
        if (inner.callee.kind === 'read' && inner.callee.from === 'open') {
          const one = of(inner.callee.name);
          const args = inner.args.flatMap((arg) => (arg.kind === 'literal' ? [arg.value] : []));
          const differs = one.args !== null && JSON.stringify(one.args) !== JSON.stringify(args);
          if (args.length < inner.args.length || differs) one.broken = true;
          one.args = args;
        }
      }
      const read = inner.kind === 'member' && methods.has(inner) ? null : chain(inner);
      if (read === null || read.path.length === 0) return;
      const { paths } = of(read.member);
      if (!paths.some((path) => path.join('.') === read.path.join('.'))) paths.push(read.path);
    });
  }
  const members = component.open.filter((entry) => entry.look && IDENTIFIER.test(entry.name));
  return [...new Set(members.map((entry) => entry.name))].flatMap((member) => {
    const { paths, args, broken } = of(member);
    const longer = (path: string[]): boolean =>
      paths.some(
        (other) => other.length > path.length && path.every((name, at) => other[at] === name),
      );
    return broken ? [] : [{ member, fields: paths.filter((path) => !longer(path)), args }];
  });
}

/**
 * The example of `component` with a variant's values, its tag, and its text as markup, in the
 * source's own markup: wrapped in each part it stands in, three deep at most.
 */
export function mountOf(
  component: IrComponent,
  variant: { tag: string | null; values: Record<string, string | boolean>; text: string },
  all: ReadonlyMap<string, IrComponent>,
): CompiledMount {
  const { stand } = component;
  const tag = variant.tag ?? component.host.tags[0] ?? 'div';
  const opening = stand.opens[Math.max(0, component.host.tags.indexOf(tag))] ?? `<${tag}`;
  const given = Object.entries(variant.values).flatMap(([member, value]) => {
    const around = stand.gives[member];
    const literal = typeof value === 'boolean' ? String(value) : scriptText(value);
    return around === undefined ? [] : [`${around[0]}${literal}${around[1]}`];
  });
  const head = `${opening}${given.join('')} ${SCOPE_MARK}="${component.name}">`;
  let markup = VOID.has(tag) ? head : `${head}${variant.text}</${tag}>`;
  const imports = [{ name: component.name, from: stand.from }];
  let part = all.get(stand.inside ?? '');
  for (let depth = 0; part !== undefined && depth < DEEPEST; depth += 1) {
    const own = part.host.tags[0] ?? 'div';
    markup = `${part.stand.opens[0] ?? `<${own}`}>${markup}</${own}>`;
    imports.push({ name: part.name, from: part.stand.from });
    part = all.get(part.stand.inside ?? '');
  }
  const [before = '', after = ''] = placed(tag, ROOT).split(ROOT);
  return { markup, imports, frame: [before, after], reads: readsOf(component) };
}
