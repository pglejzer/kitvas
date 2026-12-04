// A template that is only parts its class draws somewhere else (a panel, a row of actions): what
// tells one, and its parts drawn where the component stands, as they are all it has to show. And
// a container that holds only definitions another part draws (a column's cells).

import type { TmplAstElement, TmplAstNode, TmplAstTemplate } from '@angular/compiler';
import type { IrNode } from '../../ir.ts';
import { drawnFragments } from '../../ir.ts';
import type { AngularParser } from '../../source.ts';
import type { Walk } from './template.ts';

/**
 * True when a container carries one attribute (a directive's) and nothing else, and holds only
 * templates each given a directive that draws nothing in place (none takes the view container
 * there): definitions, such as a column's cells, the part that queries them draws. The container
 * draws nothing where it stands.
 */
export function definitionsOnly(walk: Walk, node: TmplAstElement): boolean {
  const more = node.inputs.length + node.outputs.length + node.references.length;
  if (node.attributes.length !== 1 || more > 0 || node.children.length === 0) return false;
  return node.children.every(
    (child) =>
      child instanceof walk.parser.TmplAstTemplate &&
      child.templateAttrs.length > 0 &&
      !child.templateAttrs.some((each) => walk.matchers.outlet(child.tagName ?? '', each.name)),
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
