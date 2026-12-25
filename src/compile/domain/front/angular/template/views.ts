// A template that stands on a directive of the package, or of a base, whose class draws views in
// its place (`<ng-container *shown="value; let item">`, `<ng-template [shown]="value">…`): which
// views show, and with which context, is that class's to say, so the node keeps the directive, what
// it is given and the template, and the copy makes the directive there.

import type { AST, TmplAstTemplate } from '@angular/compiler';
import type { IrExpr, IrNode } from '../../../ir.ts';
import { pattern } from '../members.ts';
import { part, type Scope, toExpr, type Use } from '../names.ts';
import { fromContext, plain, sourced } from '../outlets.ts';
import type { Walk } from '../template.ts';

/** The tag a directive's selector is held against on a template, whatever element it is written on. */
const TAG = 'ng-template';

/**
 * The node of a template one directive stands on, alone, that draws in its place; `draw` reads what
 * the template holds with the names its context gives. A named template of the component an input
 * reads is handed as the function that draws it. Null for any other: one with an input that is not
 * the directive's, one that holds nothing, and one that hands a template with names or attributes of
 * its own, which that function cannot draw.
 */
export function viewsOf(
  walk: Walk,
  node: TmplAstTemplate,
  use: Omit<Use, 'readBy'>,
  draw: (scope: Scope) => IrNode[],
): IrNode | null {
  // Written on an element's own line, the rest on that element is the element's.
  const onLine = node.templateAttrs.length > 0;
  const all = onLine ? node.templateAttrs : [...node.attributes, ...node.inputs];
  const more = onLine ? 0 : node.references.length + node.outputs.length;
  if (node.children.length === 0 || more > 0) return null;
  const names = all.map((each) => each.name);
  const texts = all.flatMap((each) => ('type' in each ? [] : [[each.name, each.value] as const]));
  const directives = walk.matchers.directivesOf(TAG, names, Object.fromEntries(texts));
  const [only, another] = Object.entries(directives);
  if (only === undefined || another !== undefined || !walk.matchers.outlet(TAG, ...names))
    return null;
  const bound: { member: string; inner: AST; source: string }[] = [];
  for (const each of all) {
    if (!('type' in each)) continue;
    const taken = walk.matchers.directiveInput(TAG, names, each.name);
    if (taken === null) return null;
    bound.push({ member: taken.member, ...sourced(walk, each.value) });
  }
  const handed = [...walk.fragments].filter(([name]) => {
    const read = new RegExp(`(?<![\\w$.])${pattern(name)}(?![\\w$])`);
    return bound.some(({ source }) => read.test(source));
  });
  if (handed.some(([, one]) => [one.variables, one.attributes, one.inputs].flat().length > 0))
    return null;

  const [directive, inputs] = only;
  const own = handed.map(([name]): [string, IrExpr] => [
    name,
    { kind: 'read', from: 'local', name: `$${name}` },
  ]);
  const at: Use = { ...use, readBy: 'text', locals: new Map([...own, ...use.locals]) };
  for (const { member, inner, source } of bound)
    inputs[member] = part(walk.reading, () => toExpr(inner, source, walk.reading, at));
  const given = `$given${node.sourceSpan.start.offset}$`;
  return plain<IrNode>(walk, {
    kind: 'views',
    directive,
    inputs,
    given,
    fragments: handed.map(([name]) => name),
    children: draw(fromContext(use.locals, node, given)),
  });
}
