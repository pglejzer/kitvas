// A template that is only parts its class draws somewhere else (a panel, a row of actions): what
// tells one, and its parts drawn where the component stands, as they are all it has to show.

import type { TmplAstNode, TmplAstTemplate } from '@angular/compiler';
import type { IrNode } from '../../ir.ts';
import { childLists } from '../../ir.ts';
import type { AngularParser } from '../../source.ts';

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
  const drawn = new Set<string>();
  const visit = (list: IrNode[]): void => {
    for (const node of list) {
      if (node.kind === 'draw') drawn.add(node.fragment);
      for (const children of childLists(node)) visit(children);
    }
  };
  visit(nodes);
  return nodes.flatMap((node) =>
    node.kind === 'fragment' && !drawn.has(node.name) ? node.children : [node],
  );
}
