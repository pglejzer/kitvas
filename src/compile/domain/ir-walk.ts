// The functions that walk the component IR (`ir.ts` holds its types): the lists of nodes a node
// holds, what a template draws or makes, the place of each node, and a component's state.

import type { IrComponent, IrNode, IrState } from './ir.ts';

/** The lists of nodes a node holds. */
export function childLists(node: IrNode): IrNode[][] {
  if (node.kind === 'element' || node.kind === 'component' || node.kind === 'fragment')
    return [node.children];
  if (node.kind === 'if') return node.branches.map((branch) => branch.children);
  if (node.kind === 'switch') return node.cases.map((one) => one.children);
  if (node.kind === 'for') return [node.children, node.empty];
  if (node.kind === 'slot') return [node.fallback];
  return [];
}

/** The classes of the directives the elements of a template make (`directives`). */
function directivesIn(nodes: IrNode[]): string[] {
  return nodes.flatMap((node) => [
    ...(node.kind === 'element' ? Object.keys(node.directives ?? {}) : []),
    ...childLists(node).flatMap(directivesIn),
  ]);
}

/**
 * The classes of the directives a component's copy makes, once each: those on its host first, as
 * the framework makes them before the rest, then those the elements of its template make; then the
 * pipes its view uses, which it makes too.
 */
export const directivesMade = (component: IrComponent): string[] => [
  ...new Set([
    ...Object.keys(component.host.directives ?? {}),
    ...directivesIn(component.template),
    ...(component.pipes ?? []),
  ]),
];

/** The names a template gives its elements and components (`#name`), wherever they stand. */
export function refsIn(nodes: IrNode[]): string[] {
  return nodes.flatMap((node) => [
    ...((node.kind === 'element' || node.kind === 'component') && node.ref !== undefined
      ? [node.ref]
      : []),
    ...childLists(node).flatMap(refsIn),
  ]);
}

/** The names of the fragments a template draws by name, wherever it draws them. */
export function drawnFragments(nodes: IrNode[]): Set<string> {
  const drawn = new Set<string>();
  const visit = (list: IrNode[]): void => {
    for (const node of list) {
      if (node.kind === 'draw') drawn.add(node.fragment);
      for (const children of childLists(node)) visit(children);
    }
  };
  visit(nodes);
  return drawn;
}

/** What the fragment `name` of a template holds, wherever it stands; undefined when it has none. */
export function fragmentNamed(list: IrNode[], name: string): IrNode[] | undefined {
  for (const node of list) {
    if (node.kind === 'fragment' && node.name === name) return node.children;
    for (const children of childLists(node)) {
      const found = fragmentNamed(children, name);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/** The place of each node of a template, in its order from 1: 0 is the component's host. */
export function placesOf(component: IrComponent): Map<IrNode, number> {
  const places = new Map<IrNode, number>();
  const walk = (list: IrNode[]): void => {
    for (const node of list) {
      places.set(node, places.size + 1);
      for (const children of childLists(node)) walk(children);
    }
  };
  walk(component.template);
  return places;
}

export function stateOf(component: IrComponent): IrState {
  const [root, ...others] = component.template;
  if (component.why !== null || (root?.kind === 'unknown' && others.length === 0))
    return 'not-compiled';
  if (component.open.length === 0) return 'done';
  return component.open.some((entry) => entry.look) ? 'look' : 'behaviour';
}
