// The slots of a template: which `<ng-content>` is given the content, decided from the template
// alone, and the name of the slot each asks for.

import type { TmplAstContent, TmplAstNode } from '@angular/compiler';
import type { IrComponent } from '../../../ir.ts';
import type { AngularParser } from '../../../source.ts';
import { heldBy, viewNodes } from '../outlets.ts';

/** Each `<ng-content>` view by view: a view's own, then those of each view inside it, depth first. */
function contentsOf(parser: AngularParser, nodes: TmplAstNode[]): TmplAstContent[] {
  const own = viewNodes(parser, nodes);
  const views = own.flatMap((node) => heldBy(parser, node).views);
  return [
    ...own.filter((node): node is TmplAstContent => node instanceof parser.TmplAstContent),
    ...views.flatMap((view) => contentsOf(parser, view)),
  ];
}

/**
 * The `<ng-content>`s of a template that are given content, drawn or not: of those with one selector
 * the first (`contentsOf`), of those with none the last. Any other draws only its fallback.
 */
export function filledIn(parser: AngularParser, nodes: TmplAstNode[]): Set<TmplAstNode> {
  const takes = new Map<string, TmplAstNode>();
  for (const one of contentsOf(parser, nodes))
    if (one.selector === '*' || !takes.has(one.selector)) takes.set(one.selector, one);
  return new Set(takes.values());
}

/**
 * The name of the slot `<ng-content select>` draws: its selector's first word, or the attribute it
 * asks of a tag (`div[title]`), once in `taken`.
 */
function slotName(select: string, taken: IrComponent['slots']): string {
  const asked = select.replace(/^(?::not\([^)]*\)|[A-Za-z][\w-]*(?=\[))/, '');
  const word = /[A-Za-z][\w-]*/.exec(asked)?.[0] ?? 'slot';
  const camel = word.replace(/-+(\w)/g, (_all, letter: string) => letter.toUpperCase());
  let name = camel;
  for (let n = 2; taken.some((slot) => slot.name === name); n += 1) name = `${camel}${n}`;
  return name;
}

/** The name of the slot of `slots` an `<ng-content>` asks for, added to them when it is new. */
export function slotOf(selector: string, slots: IrComponent['slots']): string | null {
  const select = selector === '*' ? null : selector;
  const known = slots.find((slot) => slot.select === select);
  if (known !== undefined) return known.name;
  const name = select === null ? null : slotName(select, slots);
  slots.push({ name, select });
  return name;
}
