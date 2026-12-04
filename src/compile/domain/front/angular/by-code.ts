// Components only the package's code draws. One whose template draws nothing, whose class's code
// hands another component of the package to a call, gains an open state that draws that component,
// opened as one whose template is parts (`opened`). The part a definition holds, and a component no
// template draws that the code of an opened one hands to a call, or that one's code draws by
// default, stand within the first component that draws them so. And a component a service of the package draws (`serviceOf`) gains the open
// state the service draws it in. Read from the classes' code and the declared types: nothing of the
// package runs.

import { childLists, type IrComponent, type IrNode } from '../../ir.ts';
import type { Declared, DeclaredService } from './read-package.ts';
import { serviceOf } from './service.ts';
import { callOf, type Declarations, opened, served, triggerOf } from './trigger.ts';

/** A call whose first argument is a name: `new Portal(Panel, this)` hands `Panel`. */
const HANDED = /([\w$]+)\(\s*([\w$]+)\s*[,)]/g;
/** A call whose first argument falls back on a name: `new Portal(this.given || Header)`. */
const DEFAULTED = /[\w$]+\([^(),]*\|\|\s*([\w$]+)\s*[,)]/g;
/** The functions that take a class to inject it or to query for it, never to draw it. */
const TAKES = new Set(['inject', 'contentChild', 'contentChildren', 'viewChild', 'viewChildren']);

/**
 * The names a declaration's code (its class's, then its bases') hands to a call as the first
 * argument: not what it injects, nor what a query of it asks for.
 */
function handedBy(declared: Declared): Set<string> {
  const asked = new Set(declared.queries.flatMap(({ predicate }) => predicate ?? []));
  return new Set(
    [...declared.bodies.join('\n').matchAll(HANDED)].flatMap(([, callee = '', name = '']) =>
      TAKES.has(callee) || asked.has(name) ? [] : [name],
    ),
  );
}

/** The names a declaration's code hands to a call as the fallback of its first argument. */
const defaultedBy = (declared: Declared): Set<string> =>
  new Set([...declared.bodies.join('\n').matchAll(DEFAULTED)].map(([, name = '']) => name));

/** The names of the components the templates draw. */
function drawnByTemplates(components: readonly IrComponent[]): Set<string> {
  const names = new Set<string>();
  const walk = (nodes: IrNode[]): void => {
    for (const node of nodes) {
      if (node.kind === 'component') names.add(node.name);
      for (const children of childLists(node)) walk(children);
    }
  };
  for (const one of components) walk(one.template);
  return names;
}

/** The node that draws `part` by its own tag, given nothing. */
const nodeOf = (part: IrComponent): IrNode => ({
  kind: 'component',
  name: part.name,
  tag: part.host.tags[0] ?? 'div',
  attributes: {},
  bound: [],
  listeners: [],
  children: [],
});

/**
 * `made`, the package's drawn declarations (`drawn`) as the IR in the same order, with what only
 * the package's code draws: the open state of a component whose template draws nothing, when a
 * trigger opens it (unchanged when none does), the service that draws a component nothing else
 * opens, and the component another's code draws stands within: the first that defines it as the
 * part of its definition, or, for a component no template draws, the first opened one whose code
 * hands it to a call, or the first whose code hands it as the fallback of a call's first argument
 * (it draws that one by default). The run finds such a part in what that one drew.
 */
export function openedByCode(
  made: readonly IrComponent[],
  drawn: readonly Declared[],
  services: readonly DeclaredService[],
  declarations: Declarations,
): IrComponent[] {
  const templated = drawnByTemplates(made);
  const components = made.filter((one) => one.origin.kind === 'component');
  const handed = drawn.map(handedBy);
  const opening = made.map((one, at): IrComponent => {
    const declared = drawn[at];
    if (one.origin.kind !== 'component' || declared === undefined || one.stand.trigger) return one;
    const code = handed[at] ?? new Set<string>();
    const part = components.find((other) => other !== one && code.has(other.name));
    if (one.template.length === 0 && part !== undefined) {
      const call = callOf(declared.className, declarations);
      const trigger = triggerOf(declared, drawn, declarations, call !== undefined);
      const open = opened({ ...one, template: [nodeOf(part)] }, trigger, call);
      return open.stand.trigger ? open : one;
    }
    const service = serviceOf(declared.className, services, declarations);
    return service === null ? one : served(one, service);
  });
  const defaulted = drawn.map(defaultedBy);
  // Drawn by another's code: the code that draws a definition's part, an opened one's, or one
  // that draws it by default.
  const standsIn = (one: IrComponent, other: IrComponent, at: number): boolean =>
    other.stand.defines?.part === one.name ||
    (one.origin.kind === 'component' &&
      !templated.has(one.name) &&
      ((Boolean(other.stand.trigger) && handed[at]?.has(one.name) === true) ||
        defaulted[at]?.has(one.name) === true));
  return opening.map((one) => {
    if (one.stand.trigger) return one;
    const parent = opening.find((other, at) => other !== one && standsIn(one, other, at));
    return parent === undefined ? one : { ...one, stand: { ...one.stand, within: parent.name } };
  });
}
