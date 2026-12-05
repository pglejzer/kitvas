// Where a template draws what it does not spell out in place: an outlet. The parent's content (rule
// 10), the node a value holds, and the template's own `<ng-template #name>`, by its name or with a
// context. With the two small helpers the walk of a template shares with them, and the name of the
// slot a parent's content is drawn in.

import type {
  AST,
  TmplAstBoundAttribute,
  TmplAstElement,
  TmplAstNode,
  TmplAstTemplate,
} from '@angular/compiler';
import type { IrComponent, IrExpr, IrNode } from '../../ir.ts';
import { part, type Scope, toExpr, type Use } from './names.ts';
import type { Walk } from './template.ts';

/** What a template's variable is where nothing gives it a value. */
export const NO_VALUE: IrExpr = { kind: 'literal', value: null };

/**
 * `locals` with the variables a template takes from the context its class draws it with, each with
 * no value: read where the template stands, it has none.
 */
export const withVariables = (locals: Scope, node: TmplAstTemplate): Scope =>
  new Map([
    ...locals,
    ...node.variables.map((variable): [string, IrExpr] => [variable.name, NO_VALUE]),
  ]);

/** A written part with no expression of its own: an element, a text, a slot. */
export function plain<T>(walk: Walk, made: T): T {
  walk.reading.parts += 1;
  walk.reading.written += 1;
  return made;
}

/** The text an expression was parsed from, and the expression inside its wrapper. */
export function sourced(walk: Walk, ast: AST): { inner: AST; source: string } {
  const { ASTWithSource } = walk.parser;
  return ast instanceof ASTWithSource
    ? { inner: ast.ast, source: ast.source ?? '' }
    : { inner: ast, source: '' };
}

/** The name of the slot `<ng-content select>` draws: its selector's first word, once in `taken`. */
export function slotName(select: string, taken: IrComponent['slots']): string {
  const word = /[A-Za-z][\w-]*/.exec(select.replace(/^:not\([^)]*\)/, ''))?.[0] ?? 'slot';
  const camel = word.replace(/-+(\w)/g, (_all, letter: string) => letter.toUpperCase());
  let name = camel;
  for (let n = 2; taken.some((slot) => slot.name === name); n += 1) name = `${camel}${n}`;
  return name;
}

type SlotNode = Extract<IrNode, { kind: 'slot' }>;

/** An outlet's slot node, its directive's attribute, and how many slots stood before it. */
export type Outlet = { attribute: string; node: SlotNode; at: number };

/**
 * Rule 10: an outlet with nothing else on it (`<ng-container cellOutlet>`, a nameless
 * `<ng-template portalOutlet>`) is where the parent's content is drawn: a slot, marked as an
 * outlet, as what stands inside the element is never drawn there (`outletSlots`). It is a
 * directive's attribute, no input of it is bound there, and its class injects ViewContainerRef.
 * Null for anything else.
 */
export function outletSlot(
  walk: Walk,
  tag: string,
  attributes: string[],
  more: number,
): IrNode[] | null {
  const [only] = attributes;
  if (more > 0 || attributes.length !== 1 || only === undefined) return null;
  if (!walk.matchers.outlet(tag, only)) return null;
  const node = plain<SlotNode>(walk, { kind: 'slot', name: null, fallback: [] });
  walk.outlets.push({ attribute: only, node, at: walk.slots.length });
  return [node];
}

/**
 * The slots of the outlets of a template read whole. The outlets of one directive are the default
 * slot, where the first stands, unless the content took it before. The outlets of several are each
 * a slot of its own, named for its directive's attribute, as each draws only what the parent
 * builds there.
 */
export function outletSlots(walk: Walk): void {
  const [first] = walk.outlets;
  if (first === undefined) return;
  const firsts = walk.outlets.filter(
    (one, at) => walk.outlets.findIndex((other) => other.attribute === one.attribute) === at,
  );
  if (firsts.length === 1) {
    const taken = walk.slots.findIndex((slot) => slot.select === null);
    if (taken >= 0 && taken < first.at) return;
    if (taken >= 0) walk.slots.splice(taken, 1);
    walk.slots.splice(first.at, 0, { name: null, select: null, outlet: true });
    return;
  }
  for (const one of walk.outlets) one.node.name = one.attribute;
  // From the last, so each earlier place stays where it was.
  for (const { attribute, at } of firsts.reverse())
    walk.slots.splice(at, 0, { name: attribute, select: null, outlet: true });
}

/**
 * An outlet that draws the node a value holds, its one input and nothing else on it (`others` is
 * 0): a template outlet, or a directive's attribute whose class injects ViewContainerRef, bound to
 * a value: a member the class builds (`<ng-template [portalOutlet]="_header">`), so the member is
 * open and look; an input (`[ngTemplateOutlet]="prefix()"`); a member of one of the template's own
 * values (`[ngTemplateOutlet]="item.content"`). A template outlet may have its context too when
 * its template is such a value, none of the template's own: the value is drawn, empty or not, and
 * the context gives it nothing. Null for anything else, an outlet bound to a literal too.
 */
export function heldOutlet(
  walk: Walk,
  tag: string,
  inputs: TmplAstBoundAttribute[],
  others: number,
  use: Omit<Use, 'readBy'>,
): IrNode[] | null {
  const context = inputs.find((each) => each.name === 'ngTemplateOutletContext');
  const [input, more] = inputs.filter((each) => each !== context);
  if (input === undefined || more !== undefined || others > 0) return null;
  const given = input.name === 'ngTemplateOutlet' && fragmentName(walk, input) === null;
  if (context !== undefined && !given) return null;
  const { inner, source } = sourced(walk, input.value);
  const outlet = input.name === 'ngTemplateOutlet' || walk.matchers.outlet(tag, input.name);
  if (!outlet || inner instanceof walk.parser.LiteralPrimitive) return null;
  const read: Use = { ...use, readBy: 'text' };
  const expr = part(walk.reading, () => toExpr(input.value, source, walk.reading, read));
  return [{ kind: 'outlet', expr }];
}

/** The fragment a `[ngTemplateOutlet]` names, when it is one of the template's own. */
export function fragmentName(walk: Walk, outlet: TmplAstBoundAttribute): string | null {
  const { PropertyRead, ImplicitReceiver } = walk.parser;
  const { inner } = sourced(walk, outlet.value);
  const own = inner instanceof PropertyRead && inner.receiver instanceof ImplicitReceiver;
  return own && walk.fragments.has(inner.name) ? inner.name : null;
}

/**
 * A container with an outlet of one of the template's own `<ng-template #name>` and its context
 * (`{ key: value }`), and nothing else, draws that template where it stands, as the framework
 * does: each of its `let-` names reads the context's value under its key, and nothing where the
 * context gives none. Its name, children and scope; null for anything else, and for a template
 * that is being drawn so already (one that draws itself).
 */
export function contextOf(
  walk: Walk,
  node: TmplAstElement,
  use: Omit<Use, 'readBy'>,
): { name: string; children: TmplAstNode[]; scope: Scope } | null {
  const outlet = node.inputs.find((input) => input.name === 'ngTemplateOutlet');
  const context = node.inputs.find((input) => input.name === 'ngTemplateOutletContext');
  if (outlet === undefined || context === undefined) return null;
  if (node.inputs.length !== 2 || node.attributes.length > 0) return null;
  const name = fragmentName(walk, outlet) ?? '';
  const template = walk.fragments.get(name);
  const { inner, source } = sourced(walk, context.value);
  if (template === undefined || walk.drawing.has(name)) return null;
  if (!(inner instanceof walk.parser.LiteralMap)) return null;
  const given = new Map(
    inner.keys.flatMap((key, at): [string, AST][] => {
      const value = inner.values[at];
      return key.kind === 'property' && value !== undefined ? [[key.key, value]] : [];
    }),
  );
  const read: Use = { ...use, readBy: 'property' };
  const scope: Scope = new Map([
    ...use.locals,
    ...template.variables.map((variable): [string, IrExpr] => {
      const value = given.get(variable.value);
      if (value === undefined) return [variable.name, NO_VALUE];
      return [variable.name, part(walk.reading, () => toExpr(value, source, walk.reading, read))];
    }),
  ]);
  return { name, children: template.children, scope };
}
