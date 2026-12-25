// What a run of the package's own code reads on the mounted component of an example: each open
// member the look reads with the fields it reads on it, and on what it gives a component it draws,
// and the arguments it calls it with; each prop the example leaves; each state; what the open
// example asks once opened; and, of a component it draws once, each input the copy cannot work out
// and each member that component's own view reads.

import type { IrComponent, IrExpr, IrNode, Rest } from '../ir.ts';
import { drawnLists, placesOf } from '../ir-walk.ts';
import {
  callKey,
  callSets,
  callsKey,
  each,
  expressions,
  IDENTIFIER,
  inputKey,
  type Loop,
  openMembers,
} from './names.ts';

/** The segment of a field's path that stands for each item of a list the view loops over. */
export const EACH = '[]';

export type CompiledRead = {
  member: string;
  /** The fields below the member the view reads, each as a path; empty: the value itself. */
  fields: string[][];
  /** The arguments the view calls it with at rest; null when the view does not call it. */
  args: Rest[] | null;
  /** The name its value is given under, in the drawn example's values and in the values file. */
  as: string;
  /**
   * Only for a member the view calls with an argument that is no literal: the run keeps each call
   * the package's own render makes of it on the example's component, what it returned under its
   * arguments as JSON, where both are data.
   */
  calls?: true;
  /**
   * Only for a read of a component the component's template draws (`nestedReads`): that
   * component's class. The run reads the member on its first instance in what the example drew.
   */
  on?: { name: string; from: string };
};

type Rooted = { from: 'open' | 'prop'; member: string; path: string[] };

/**
 * The open member or prop a chain of fields starts at, and the fields: `_box.size.wide`. The item
 * of a loop (`loops`, the outermost first) stands for each item of the list the loop reads, `[]`
 * in the path: `choice.label` in a loop of `choice` over `_choices` is `_choices`, `[]`, `label`.
 * A call of an open member stands for what it returns: the run asks the member by calling it.
 */
function rootedOf(expr: IrExpr, loops: readonly Loop[]): Rooted | null {
  if (expr.kind === 'member') {
    const inner = rootedOf(expr.object, loops);
    return inner === null ? null : { ...inner, path: [...inner.path, expr.name] };
  }
  if (expr.kind === 'call' && expr.callee.kind === 'read' && expr.callee.from === 'open')
    return { from: 'open', member: expr.callee.name, path: [] };
  if (expr.kind !== 'read') return null;
  if (expr.from === 'open' || expr.from === 'prop')
    return { from: expr.from, member: expr.name, path: [] };
  for (let at = loops.length - 1; expr.from === 'local' && at >= 0; at -= 1) {
    const loop = loops[at];
    if (loop === undefined || loop.item !== expr.name) continue;
    const list = rootedOf(loop.of, loops.slice(0, at));
    return list === null ? null : { ...list, path: [...list.path, EACH] };
  }
  return null;
}

/**
 * The members the look calls with no argument on each part the component's code keeps
 * (`stand.queried`), by name: the copy's kept part has only what a draft gives it, so the run reads
 * each of these as a field of every part, a signal called (`measuredKept`).
 */
export function keptCalls(component: IrComponent): Set<string> {
  const kept = component.stand.queried?.member;
  const names = new Set<string>();
  for (const { expr, look, loops } of expressions(component)) {
    if (!look || kept === undefined) continue;
    each(expr, (inner) => {
      if (inner.kind !== 'call' || inner.args.length > 0 || inner.callee.kind !== 'member') return;
      const on = rootedOf(inner.callee.object, loops);
      if (on?.from === 'open' && on.member === kept && on.path.join('.') === EACH)
        names.add(inner.callee.name);
    });
  }
  return names;
}

/** The paths of `list` once each, in their order, but for one inside a longer one. */
function outermost(list: string[][]): string[][] {
  const once = [...new Map(list.map((path) => [path.join('.'), path])).values()];
  return once.filter(
    (path) =>
      !once.some(
        (other) => other.length > path.length && path.every((name, at) => other[at] === name),
      ),
  );
}

/**
 * The fields the look reads on each open member or each prop (`from`), by name, and those the view
 * gives a directive of, which the measured value answers too; none a listener reads: a path inside a longer one is left out, and a method called on a value is no field,
 * but for one called on each part the component's code keeps (`keptCalls`).
 */
export function fieldsOf(component: IrComponent, from: Rooted['from']): Map<string, string[][]> {
  const paths = new Map<string, string[][]>();
  const add = (member: string, path: string[]): void => {
    paths.set(member, [...(paths.get(member) ?? []), path]);
  };
  for (const { expr, look, given, loops } of expressions(component)) {
    if (!look && !given) continue;
    const methods = new Set<IrExpr>();
    each(expr, (inner) => {
      if (inner.kind === 'call') methods.add(inner.callee);
      const read = inner.kind === 'member' && methods.has(inner) ? null : rootedOf(inner, loops);
      if (read !== null && read.from === from && read.path.length > 0) add(read.member, read.path);
    });
  }
  const kept = component.stand.queried?.member;
  if (from === 'open' && kept !== undefined)
    for (const name of keptCalls(component)) add(kept, [EACH, name]);
  return new Map([...paths].map(([member, own]) => [member, outermost(own)]));
}

/**
 * What the drawing of each component the template draws reads of an input it is given, by the open
 * member or prop the given value starts at (`rootedOf`): the nested component's own fields of that
 * input (`fieldsOf`), below the value's path. A list of class objects is then asked as data with
 * those fields. One level deep: what the nested component hands on is its own.
 */
function handedOf(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): Map<string, string[][]> {
  const loopsOf = new Map(expressions(component).map(({ expr, loops }) => [expr, loops]));
  const handed = new Map<string, string[][]>();
  for (const node of placesOf(component).keys()) {
    const nested = node.kind === 'component' ? all.get(node.name) : undefined;
    if (node.kind !== 'component' || nested === undefined) continue;
    const fields = fieldsOf(nested, 'prop');
    for (const binding of node.bound) {
      const input = nested.props.find((prop) => prop.source === binding.name);
      const paths = binding.target === 'property' && input ? fields.get(input.name) : undefined;
      const root = paths && rootedOf(binding.value, loopsOf.get(binding.value) ?? []);
      if (!paths || !root) continue;
      const below = paths.map((path) => [...root.path, ...path]);
      handed.set(root.member, [...(handed.get(root.member) ?? []), ...below]);
    }
  }
  return handed;
}

/**
 * One entry for each open member the look reads, in open order: the fields read on it
 * (`fieldsOf`), and the arguments it is called with. A member called with several sets of
 * arguments has an entry for each, under its call (`callKey`); one called with an argument that is
 * no literal cannot be asked by a call, so its entry asks for the calls the package's own render
 * makes of it (`calls`, under `callsKey`).
 */
export function readsOf(component: IrComponent): CompiledRead[] {
  const paths = fieldsOf(component, 'open');
  const sets = callSets(component);
  const members = component.open.filter((entry) => entry.look && IDENTIFIER.test(entry.name));
  return [...new Set(members.map((entry) => entry.name))].flatMap((member): CompiledRead[] => {
    const fields = paths.get(member) ?? [];
    const called = sets.get(member);
    if (called === undefined) return [{ member, fields, args: null, as: member }];
    if (called === null)
      return [{ member, fields: [], args: null, as: callsKey(member), calls: true }];
    return called.map((args) => ({
      member,
      fields,
      args,
      as: called.length > 1 ? callKey(member, args) : member,
    }));
  });
}

/**
 * What an example asks beyond `asked`: each state the view reads and does not call, though the
 * compiler reads it at its value at rest, since the package's code may set it before the first
 * draw (the skeleton then starts it at the value every example held, `behaviourOf`). The open
 * example (`open`) asks each other member the view reads and does not call too: the copy's open
 * state answers each by that value (`openedOf`). Each with the fields the view reads on it
 * (`fieldsOf`); one that is no data (a function, an object of a class) and whose fields the view
 * does not read gets no entry from the run, so the behaviour answers it.
 */
function moreReads(component: IrComponent, asked: CompiledRead[], open: boolean): CompiledRead[] {
  const known = new Set(asked.map((read) => read.member));
  const paths = fieldsOf(component, 'open');
  return [...openMembers(component)].flatMap(([member, { called, rest }]): CompiledRead[] =>
    called || known.has(member) || (!open && rest === undefined)
      ? []
      : [{ member, fields: paths.get(member) ?? [], args: null, as: member }],
  );
}

/**
 * The open members of a component whose value a parent that draws it can read on its instance and
 * its copy can answer inside that parent: each one its view reads and does not call, and each one
 * its look calls with no argument only, what its class works out from what it is given. By name,
 * with whether the view calls it.
 */
export function heldInside(component: IrComponent): Map<string, boolean> {
  const sets = callSets(component);
  return new Map(
    [...openMembers(component)].flatMap(([member, { called }]): [string, boolean][] => {
      const bare = JSON.stringify(sets.get(member)) === '[[]]';
      return called && !bare ? [] : [[member, called]];
    }),
  );
}

/** Each value `expr` calls a method of that is null where the component stands alone. */
export function calledOnNull(expr: IrExpr): Extract<IrExpr, { kind: 'literal' }>[] {
  const found: Extract<IrExpr, { kind: 'literal' }>[] = [];
  each(expr, (inner) => {
    const object =
      inner.kind === 'call' && inner.callee.kind === 'member' ? inner.callee.object : null;
    if (object?.kind === 'literal' && object.value === null) found.push(object);
  });
  return found;
}

/**
 * What the run reads on the components the template draws once, in no loop, no fragment and no view
 * of a directive, on that component's instance, each under `inputKey`: each input it gives it whose
 * value calls a method of a value that is null where the component stands alone (one the package's
 * own app gives it), which the copy cannot work out; and each member of that component its copy can
 * answer there (`heldInside`), states too, which its code may set from what it is given there
 * (`withinOf`).
 */
function nestedReads(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): CompiledRead[] {
  const count = new Map<string, number>();
  const once: Extract<IrNode, { kind: 'component' }>[] = [];
  const walk = (list: IrNode[], repeated: boolean): void => {
    for (const node of list) {
      if (node.kind === 'component') {
        count.set(node.name, (count.get(node.name) ?? 0) + 1);
        if (!repeated) once.push(node);
      }
      const again = repeated || ['for', 'fragment', 'views'].includes(node.kind);
      for (const children of drawnLists(node)) walk(children, again);
    }
  };
  walk(component.template, false);
  return once.flatMap((node): CompiledRead[] => {
    const nested = all.get(node.name);
    if (nested === undefined || count.get(node.name) !== 1) return [];
    const on = { name: nested.name, from: nested.stand.from };
    const given = node.bound.flatMap((binding): CompiledRead[] => {
      const input = nested.props.find((prop) => prop.source === binding.name);
      const none = calledOnNull(binding.value).length === 0;
      if (binding.target !== 'property' || input === undefined || none) return [];
      const as = inputKey(nested.name, input.name);
      return [{ member: input.name, fields: [], args: null, as, on }];
    });
    const members = heldInside(nested);
    const asked = readsOf(nested);
    const own = [...asked, ...moreReads(nested, asked, false)].flatMap((read): CompiledRead[] =>
      members.has(read.member) ? [{ ...read, as: inputKey(nested.name, read.member), on }] : [],
    );
    return [...given, ...own];
  });
}

/**
 * What an example asks of the mounted component: the open members the look reads; each prop
 * nothing in `set` gives that the source gives, under the prop's own name, as the package may give
 * it at run time a value the source does not say; each state (`moreReads`), and in an open example
 * (`open`) each other member the view reads, the package's own word on the open state. Each with
 * the fields the look reads on it and those the components it is given to read (`handedOf`). Last,
 * what it asks of the components its template draws (`nestedReads`).
 */
export function readsFor(
  component: IrComponent,
  set: ReadonlySet<string>,
  open: boolean,
  all: ReadonlyMap<string, IrComponent>,
): CompiledRead[] {
  const fields = fieldsOf(component, 'prop');
  const left = component.props.flatMap(({ name }): CompiledRead[] =>
    set.has(name) || !Object.hasOwn(component.stand.gives, name)
      ? []
      : [{ member: name, fields: fields.get(name) ?? [], args: null, as: name }],
  );
  const asked = [...readsOf(component), ...left];
  const handed = handedOf(component, all);
  const reads = [...asked, ...moreReads(component, asked, open)].map((read) => ({
    ...read,
    fields: outermost([...read.fields, ...(handed.get(read.member) ?? [])]),
  }));
  return [...reads, ...nestedReads(component, all)];
}
