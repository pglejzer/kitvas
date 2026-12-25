// A bound text of a template (`{{ … }}` between literal pieces) as IR nodes, for `template.ts`.

import type { AST } from '@angular/compiler';
import type { IrNode } from '../../../ir.ts';
import { part, toExpr, type Use } from '../names.ts';
import { plain, sourced } from '../outlets.ts';
import type { Walk } from '../template.ts';

/**
 * A bound text: its literal pieces and the values between them. A blank piece stays at an end of
 * the text too, as the framework keeps one: a box the sheet draws after the text shows it.
 */
export function textOf(walk: Walk, value: AST, use: Use): IrNode[] {
  const { inner, source } = sourced(walk, value);
  const valueNode = (expr: AST): IrNode =>
    part<IrNode>(walk.reading, () => ({
      kind: 'value',
      expr: toExpr(expr, source, walk.reading, use),
    }));
  if (!(inner instanceof walk.parser.Interpolation)) return [valueNode(value)];
  return inner.strings.flatMap((piece, index): IrNode[] => {
    const expr = inner.expressions[index];
    return [
      ...(piece === '' ? [] : [plain<IrNode>(walk, { kind: 'text', value: piece })]),
      ...(expr === undefined ? [] : [valueNode(expr)]),
    ];
  });
}
