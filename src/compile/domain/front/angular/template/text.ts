// A bound text of a template (`{{ … }}` between literal pieces) as IR nodes, for `template.ts`.

import type { AST } from '@angular/compiler';
import type { IrNode } from '../../../ir.ts';
import { part, toExpr, type Use } from '../names.ts';
import { plain, sourced } from '../outlets.ts';
import type { Walk } from '../template.ts';

/**
 * A bound text: its literal pieces and the values between them. A blank piece at an end of the text
 * with no node beside it there (`beside`: before the text, after it) shows nothing in the page and
 * is left out.
 */
export function textOf(
  walk: Walk,
  value: AST,
  use: Use,
  beside: readonly [boolean, boolean],
): IrNode[] {
  const { inner, source } = sourced(walk, value);
  const valueNode = (expr: AST): IrNode =>
    part<IrNode>(walk.reading, () => ({
      kind: 'value',
      expr: toExpr(expr, source, walk.reading, use),
    }));
  if (!(inner instanceof walk.parser.Interpolation)) return [valueNode(value)];
  const last = inner.strings.length - 1;
  return inner.strings.flatMap((piece, index): IrNode[] => {
    const expr = inner.expressions[index];
    const shows = (index > 0 || beside[0]) && (index < last || beside[1]);
    const kept = piece !== '' && (shows || piece.trim() !== '');
    return [
      ...(kept ? [plain<IrNode>(walk, { kind: 'text', value: piece })] : []),
      ...(expr === undefined ? [] : [valueNode(expr)]),
    ];
  });
}
