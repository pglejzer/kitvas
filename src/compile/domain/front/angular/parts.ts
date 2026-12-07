// A template that is only parts its class draws somewhere else (a panel, a row of actions): what
// tells one, and its parts drawn where the component stands, as they are all it has to show. And
// a container that holds only definitions another part draws (a column's cells), and a template
// its directive hands on to be drawn somewhere else (a panel attached elsewhere once open).

import type { TmplAstElement, TmplAstNode, TmplAstTemplate } from '@angular/compiler';
import type { IrNode } from '../../ir.ts';
import { drawnFragments } from '../../ir-walk.ts';
import type { AngularParser } from '../../source.ts';
import type { Scope } from './names.ts';
import { plain, withVariables } from './outlets.ts';
import type { Walk } from './template.ts';

/** True when a directive one of `names` matches on a template draws it where it stands. */
const drawnHere = (walk: Walk, tag: string, names: string[]): boolean =>
  names.some((name) => name === 'ngTemplateOutlet' || walk.matchers.outlet(tag, name));

/**
 * True when a container carries one attribute (a directive's) and nothing else, and holds only
 * templates each given a directive that draws nothing in place (`drawnHere`): definitions, such
 * as a column's cells, the part that queries them draws. The container draws nothing where it
 * stands.
 */
export function definitionsOnly(walk: Walk, node: TmplAstElement): boolean {
  const more = node.inputs.length + node.outputs.length + node.references.length;
  if (node.attributes.length !== 1 || more > 0 || node.children.length === 0) return false;
  return node.children.every(
    (child) =>
      child instanceof walk.parser.TmplAstTemplate &&
      child.templateAttrs.length > 0 &&
      !drawnHere(
        walk,
        child.tagName ?? '',
        child.templateAttrs.map((each) => each.name),
      ),
  );
}

/**
 * The definitions a container holds (`definitionsOnly`), each a part named by the attribute its
 * directive stands on, holding what its template holds as `read` reads it. No template draws one
 * by name, so nothing stands where the container does; a copy that stands for the column draws
 * the one it is asked for.
 */
export function definitionsOf(
  walk: Walk,
  node: TmplAstElement,
  locals: Scope,
  read: (held: TmplAstNode[], scope: Scope) => IrNode[],
): IrNode[] {
  return node.children.flatMap((child): IrNode[] => {
    if (!(child instanceof walk.parser.TmplAstTemplate)) return [];
    const children = read(child.children, withVariables(locals, child));
    return [plain(walk, { kind: 'fragment', name: child.templateAttrs[0]?.name ?? '', children })];
  });
}

/**
 * True when a directive the package or its bases declare matches an `<ng-template>` (by its
 * attributes alone too), each of its bindings is an input of such a directive, and none of those
 * draws it where it stands (`drawnHere`): one hands it on to be drawn somewhere else, and its
 * bindings and listeners are that directive's. It draws nothing where it stands. One a directive no
 * source declares stays unread.
 */
export function drawnElsewhere(walk: Walk, node: TmplAstTemplate): boolean {
  const names = [...node.attributes, ...node.inputs].map((each) => each.name);
  const known = (name: string): boolean =>
    walk.matchers.directiveInput('ng-template', names, name) !== null;
  return (
    Object.keys(walk.matchers.directivesOf('ng-template', names, {})).length > 0 &&
    node.inputs.every((input) => known(input.name)) &&
    !drawnHere(walk, 'ng-template', names)
  );
}

/**
 * True when the whole template is `<ng-template>`s given no value. The variables a part takes from
 * the context its class draws it with are no value given: the part reads them, nothing sets them.
 */
export function onlyParts(parser: AngularParser, nodes: TmplAstNode[]): boolean {
  const given = (node: TmplAstTemplate): number =>
    node.templateAttrs.length + node.inputs.length + node.attributes.length;
  const parts = nodes.filter(
    (node) => !(node instanceof parser.TmplAstText && node.value.trim() === ''),
  );
  return (
    parts.length > 0 &&
    parts.every(
      (node) =>
        node instanceof parser.TmplAstTemplate &&
        node.tagName === 'ng-template' &&
        given(node) === 0,
    )
  );
}

/** The parts the template never draws by name, drawn where the component stands. */
export function inPlace(nodes: IrNode[]): IrNode[] {
  const drawn = drawnFragments(nodes);
  return nodes.flatMap((node) =>
    node.kind === 'fragment' && !drawn.has(node.name) ? node.children : [node],
  );
}
