// The functions that walk the component IR (`ir.ts` holds its types): the lists of nodes a node
// holds, what a template draws or makes, the inputs a view reads, the place of each node, and a
// component's state.

import type { IrComponent, IrExpr, IrNode, IrState } from './ir.ts';

/** The lists of nodes a node holds. */
export function childLists(node: IrNode): IrNode[][] {
  if (
    node.kind === 'element' ||
    node.kind === 'component' ||
    node.kind === 'fragment' ||
    node.kind === 'views'
  )
    return [node.children];
  if (node.kind === 'if') return node.branches.map((branch) => branch.children);
  if (node.kind === 'switch') return node.cases.map((one) => one.children);
  if (node.kind === 'for') return [node.children, node.empty];
  if (node.kind === 'slot') return [node.fallback];
  return [];
}

/** The lists of nodes a node holds that may draw where it stands: none of a template shown elsewhere. */
export const drawnLists = (node: IrNode): IrNode[][] =>
  node.kind === 'views' && node.elsewhere !== undefined ? [] : childLists(node);

/** Whether a template holds one shown elsewhere, wherever it stands. */
export const showsElsewhere = (nodes: IrNode[]): boolean =>
  nodes.some(
    (node) =>
      (node.kind === 'views' && node.elsewhere !== undefined) ||
      childLists(node).some(showsElsewhere),
  );

/** The classes of the directives the elements of a template make, and those its templates stand on. */
function directivesIn(nodes: IrNode[]): string[] {
  return nodes.flatMap((node) => [
    ...(node.kind === 'element' || node.kind === 'component'
      ? Object.keys(node.directives ?? {})
      : []),
    ...(node.kind === 'views'
      ? [node.directive, ...Object.keys(node.elsewhere?.beside ?? {})]
      : []),
    ...childLists(node).flatMap(directivesIn),
  ]);
}

/**
 * The classes of the directives a component's copy makes, once each: those on its host first, as
 * the framework makes them before the rest, those one of its tags brings among them, then those the
 * elements of its template make; then the pipes its view uses, which it makes too.
 */
export const directivesMade = (component: IrComponent): string[] => [
  ...new Set([
    ...Object.keys(component.host.directives ?? {}),
    ...Object.values(component.host.onTag ?? {}).flat(),
    ...directivesIn(component.template),
    ...(component.pipes ?? []),
  ]),
];

/** The names a template gives its elements, components and directives, wherever they stand. */
export function refsIn(nodes: IrNode[]): string[] {
  return nodes.flatMap((node) => [
    ...(node.kind === 'element' || node.kind === 'component'
      ? [...(node.ref === undefined ? [] : [node.ref]), ...Object.keys(node.reads ?? {})]
      : []),
    ...(node.kind === 'views' ? Object.keys(node.elsewhere?.reads ?? {}) : []),
    ...childLists(node).flatMap(refsIn),
  ]);
}

/** The names a template gives the instances of its components, wherever they stand. */
export const partRefs = (nodes: IrNode[]): string[] =>
  nodes.flatMap((node) => [
    ...(node.kind === 'component' && node.ref !== undefined ? [node.ref] : []),
    ...childLists(node).flatMap(partRefs),
  ]);

/** The inputs a component's host and template read, by name, each with whether they write it too. */
export function inputsRead(component: IrComponent): Map<string, boolean> {
  const inputs = new Set(component.props.map((prop) => prop.name));
  const found = new Map<string, boolean>();
  const visit = (part: unknown): void => {
    if (typeof part !== 'object' || part === null) return;
    const expr = part as IrExpr;
    if (expr.kind === 'read' && expr.from === 'prop' && inputs.has(expr.name))
      found.set(expr.name, found.get(expr.name) ?? false);
    for (const inner of Object.values(part)) visit(inner);
    if (expr.kind === 'binary' && expr.op === '=' && found.has(expr.member ?? ''))
      found.set(expr.member ?? '', true);
  };
  visit([component.host, component.template]);
  return found;
}

/** The inputs a component's template reads a member of (`items.length`), by name. */
export function inputsAsked(component: IrComponent): Set<string> {
  const found = new Set<string>();
  const visit = (part: unknown): void => {
    if (typeof part !== 'object' || part === null) return;
    const expr = part as IrExpr;
    if (expr.kind === 'member' && expr.object.kind === 'read' && expr.object.from === 'prop')
      found.add(expr.object.name);
    for (const inner of Object.values(part)) visit(inner);
  };
  visit(component.template);
  return found;
}

/**
 * The names of the fragments a template draws by name, hands a directive to draw, or reads as a
 * value.
 */
export function drawnFragments(nodes: IrNode[]): Set<string> {
  const drawn = new Set<string>();
  const visit = (part: unknown): void => {
    if (typeof part !== 'object' || part === null) return;
    const one = part as IrNode | IrExpr;
    if (one.kind === 'draw') drawn.add(one.fragment);
    if (one.kind === 'views') for (const name of one.fragments) drawn.add(name);
    if (one.kind === 'read' && one.from === 'template') drawn.add(one.name);
    for (const inner of Object.values(part)) visit(inner);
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

/**
 * The place of each node of a template drawn where the component stands, in its order from 1: 0 is
 * the component's host.
 */
export function placesOf(component: IrComponent): Map<IrNode, number> {
  const places = new Map<IrNode, number>();
  const walk = (list: IrNode[]): void => {
    for (const node of list) {
      places.set(node, places.size + 1);
      for (const children of drawnLists(node)) walk(children);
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
