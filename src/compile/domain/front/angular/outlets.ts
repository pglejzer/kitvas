// Where a template draws what it does not spell out in place: an outlet. The parent's content (rule
// 10), the node a value holds (a template the component's user gives too, with the context it is
// called with), and the template's own `<ng-template #name>`, by its name or with a context. With
// the two small helpers the walk of a template shares with them, the views a template makes, and
// its own named parts with where each name is seen.

import type {
  AST,
  LiteralMap,
  TmplAstBoundAttribute,
  TmplAstNode,
  TmplAstTemplate,
  TmplAstTextAttribute,
} from '@angular/compiler';
import { CONTEXT, type IrExpr, type IrNode } from '../../ir.ts';
import type { AngularParser } from '../../source.ts';
import { isTemplate, parsed, part, type Reading, type Scope, toExpr, type Use } from './names.ts';
import type { Walk } from './template.ts';

/** What a template's variable is where nothing gives it a value. */
export const NO_VALUE: IrExpr = { kind: 'literal', value: null };

/** The framework's outlets that draw the value they hold: a template's, and a component's. */
export const FRAMEWORK_OUTLETS = ['ngTemplateOutlet', 'ngComponentOutlet'];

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

/**
 * The text an expression was parsed from, and the expression inside its wrapper. A binding written
 * on a container's own line (`*outlet="name; context: value"`) holds its expression's text cut out
 * of that line while its places are counted from the line's start: its text is put back there.
 */
export function sourced(walk: Walk, ast: AST): { inner: AST; source: string } {
  const { ASTWithSource } = walk.parser;
  if (!(ast instanceof ASTWithSource)) return { inner: ast, source: '' };
  const { start, end } = ast.ast.span;
  const source = ast.source ?? '';
  const cut = source.length < end;
  return { inner: ast.ast, source: cut ? `${' '.repeat(start)}${source}` : source };
}

/** What a node of a template holds: nodes of the view it stands in, and each view it makes. */
export function heldBy(
  parser: AngularParser,
  node: TmplAstNode,
): { same: TmplAstNode[]; views: TmplAstNode[][] } {
  if (node instanceof parser.TmplAstElement) return { same: node.children, views: [] };
  if (node instanceof parser.TmplAstTemplate || node instanceof parser.TmplAstContent)
    return { same: [], views: [node.children] };
  if (node instanceof parser.TmplAstForLoopBlock)
    return { same: [], views: [node.children, node.empty?.children ?? []] };
  if (node instanceof parser.TmplAstIfBlock)
    return { same: [], views: node.branches.map((branch) => branch.children) };
  if (node instanceof parser.TmplAstSwitchBlock)
    return { same: [], views: node.groups.map((group) => group.children) };
  return { same: [], views: [] };
}

/** Every node of a template, at any depth, in its order. */
const everyNode = (parser: AngularParser, nodes: TmplAstNode[]): TmplAstNode[] =>
  nodes.flatMap((node) => {
    const { same, views } = heldBy(parser, node);
    return [node, ...everyNode(parser, [...same, ...views.flat()])];
  });

/** The nodes of the view `nodes` stand in, inside its elements too: none of a view inside it. */
export const viewNodes = (parser: AngularParser, nodes: TmplAstNode[]): TmplAstNode[] =>
  nodes.flatMap((node) => [node, ...viewNodes(parser, heldBy(parser, node).same)]);

/**
 * Each `<ng-template #name>` among `nodes`, by name: one with an export name reads a directive on
 * the template, never the template.
 */
const namedAmong = (parser: AngularParser, nodes: TmplAstNode[]): [string, TmplAstTemplate][] =>
  nodes.flatMap((node): [string, TmplAstTemplate][] =>
    node instanceof parser.TmplAstTemplate && node.tagName === 'ng-template'
      ? node.references.filter((one) => one.value === '').map((one) => [one.name, node])
      : [],
  );

/** Every `<ng-template #name>` of a template, at any depth, by name. */
export const fragmentsOf = (
  parser: AngularParser,
  nodes: TmplAstNode[],
): Map<string, TmplAstTemplate> => new Map(namedAmong(parser, everyNode(parser, nodes)));

/** `locals` with each of `names` read as the template's own `<ng-template #name>`. */
const asTemplates = (locals: Scope, names: string[]): Scope =>
  new Map([
    ...locals,
    ...names.map((name): [string, IrExpr] => [name, { kind: 'read', from: 'template', name }]),
  ]);

/**
 * `outer` with the name of each `<ng-template #name>` of the view `nodes` stand in: it is seen
 * anywhere in that view, also before the template, and in the views inside it, never in one around
 * it.
 */
export const inView = (parser: AngularParser, outer: Scope, nodes: TmplAstNode[]): Scope =>
  asTemplates(
    outer,
    namedAmong(parser, viewNodes(parser, nodes)).map(([name]) => name),
  );

/**
 * The template's own `<ng-template #name>` each outlet of `nodes` may draw, at any depth: by name
 * alone, seen there or not, as one too many is only drawn as a function (`drawsItself`).
 */
function outletsIn(walk: Walk, nodes: TmplAstNode[]): string[] {
  const { TmplAstElement, TmplAstTemplate } = walk.parser;
  const all = asTemplates(new Map(), [...walk.fragments.keys()]);
  return everyNode(walk.parser, nodes).flatMap((node) => {
    const bound: (TmplAstBoundAttribute | TmplAstTextAttribute)[] =
      node instanceof TmplAstTemplate
        ? [...node.templateAttrs, ...node.inputs]
        : node instanceof TmplAstElement
          ? node.inputs
          : [];
    return bound.flatMap((each) => {
      if (!('type' in each) || each.name !== 'ngTemplateOutlet') return [];
      const { inner } = sourced(walk, each.value);
      const choice = choiceOf(walk, inner, all);
      const values = choice === null ? [inner] : [choice.yes, choice.no];
      return values.flatMap((value) => ownFragment(walk, value, all) ?? []);
    });
  });
}

/**
 * Each `<ng-template #name>` with `let-` names that an outlet of the template draws and that a view
 * query of its class asks for by name (`asked`): its code may draw it with a context of its own.
 */
export const keptIn = (walk: Walk, nodes: TmplAstNode[], asked: string[]): Set<string> =>
  new Set(
    outletsIn(walk, nodes).filter(
      (name) => asked.includes(name) && walk.fragments.get(name)?.variables.length !== 0,
    ),
  );

/**
 * Whether drawing `<ng-template #name>` reaches an outlet of it again, through the templates of its
 * own it draws by name too. The framework draws such a template anew at each outlet, with that
 * outlet's context: the copy draws it as a function of its context, called by each. So does one the
 * class keeps (`keptIn`), whose code calls it too.
 */
function drawsItself(walk: Walk, name: string): boolean {
  if (walk.kept.has(name)) return true;
  const seen = new Set<string>();
  const reaches = (from: string): boolean => {
    seen.add(from);
    return outletsIn(walk, walk.fragments.get(from)?.children ?? []).some(
      (to) => to === name || (!seen.has(to) && reaches(to)),
    );
  };
  return reaches(name);
}

/**
 * `locals` with each `let-` name of a template read as its key (`$implicit` for a name given none)
 * of the context the local `context` holds where the template is drawn.
 */
export const fromContext = (locals: Scope, node: TmplAstTemplate, context: string): Scope =>
  new Map([
    ...locals,
    ...node.variables.map((variable): [string, IrExpr] => [
      variable.name,
      {
        kind: 'member',
        object: { kind: 'read', from: 'local', name: context },
        name: variable.value || '$implicit',
      },
    ]),
  ]);

/**
 * `locals` with the variables of `<ng-template #name>`: one that draws itself (`drawsItself`) reads
 * them from the context it is called with; any other's have no value where it stands
 * (`withVariables`).
 */
export const variablesOf = (walk: Walk, locals: Scope, node: TmplAstTemplate): Scope =>
  drawsItself(walk, node.references[0]?.name ?? '')
    ? fromContext(locals, node, CONTEXT)
    : withVariables(locals, node);

type SlotNode = Extract<IrNode, { kind: 'slot' }>;

/**
 * An outlet's slot node, its directive's attribute, how many slots stood before it, and whether its
 * directive is given values there (`<ng-template nodeOutlet [data]="item">`).
 */
export type Outlet = { attribute: string; node: SlotNode; at: number; given: boolean };

/**
 * Rule 10: an outlet with nothing else on it (`<ng-container cellOutlet>`, a nameless
 * `<ng-template portalOutlet>`) but values of its directive's inputs (`inputs`) is where the
 * parent's content is drawn: a slot, marked as an outlet, as what stands inside the element is
 * never drawn there (`outletSlots`). It is a directive's attribute, whose class injects
 * ViewContainerRef. Null for anything else.
 */
export function outletSlot(
  walk: Walk,
  tag: string,
  attributes: string[],
  inputs: TmplAstBoundAttribute[],
  more: number,
): IrNode[] | null {
  const [only] = attributes;
  if (more > 0 || attributes.length !== 1 || only === undefined) return null;
  if (!walk.matchers.outlet(tag, only)) return null;
  const names = [only, ...inputs.map((each) => each.name)];
  if (inputs.some((each) => walk.matchers.directiveInput(tag, names, each.name) === null))
    return null;
  const node = plain<SlotNode>(walk, { kind: 'slot', name: null, fallback: [] });
  walk.outlets.push({ attribute: only, node, at: walk.slots.length, given: inputs.length > 0 });
  return [node];
}

/**
 * The slots of the outlets of a template read whole. The outlets of one directive are the default
 * slot, where the first stands, unless the content took it before; of several, so are those given
 * values, which draw the parts of the content. Any other is a slot of its own, named for its
 * directive's attribute, as each draws only what the parent builds there.
 */
export function outletSlots(walk: Walk): void {
  const firsts = walk.outlets.filter(
    (one, at) => walk.outlets.findIndex((other) => other.attribute === one.attribute) === at,
  );
  const own = firsts.length === 1 ? firsts[0] : firsts.find((one) => one.given);
  for (const one of walk.outlets)
    if (one.attribute !== own?.attribute) one.node.name = one.attribute;
  // From the last, so each earlier place stays where it was.
  for (const one of firsts.reverse()) {
    const taken = one === own ? walk.slots.findIndex((slot) => slot.name === null) : -1;
    if (taken >= 0 && taken < one.at) continue;
    if (taken >= 0) walk.slots.splice(taken, 1);
    const name = one === own ? null : one.attribute;
    walk.slots.splice(one.at, 0, { name, select: null, outlet: true });
  }
}

/**
 * An outlet that draws the node a value holds, its one input and nothing else on it (`others` is
 * 0): a template outlet, or a directive's attribute whose class injects ViewContainerRef, bound to
 * a value: a member the class builds (`<ng-template [portalOutlet]="_header">`), so the member is
 * open and look; an input (`[ngTemplateOutlet]="prefix()"`); a member of one of the template's own
 * values (`[ngTemplateOutlet]="item.content"`). A template outlet may have its context too when
 * its template is such a value, none of the template's own: the value is drawn, empty or not. A
 * context written as an object goes with a value that may be a template the component's user gives
 * (`fromUser`), which a function given there is called with; it gives any other value nothing.
 * `inputs` are the outlet's bindings, in the bound form or on the container's own line; one a
 * directive that draws nothing in place takes is that directive's, and leaves what the outlet draws
 * as it is. Null for anything else, an outlet bound to a literal too.
 */
export function heldOutlet(
  walk: Walk,
  tag: string,
  inputs: TmplAstBoundAttribute[],
  others: number,
  use: Omit<Use, 'readBy'>,
): IrNode[] | null {
  const context = inputs.find((each) => each.name === 'ngTemplateOutletContext');
  const names = inputs.map((each) => each.name);
  const directed = (each: TmplAstBoundAttribute): boolean =>
    !walk.matchers.outlet(tag, each.name) &&
    walk.matchers.directiveInput(tag, names, each.name) !== null;
  const [input, more] = inputs.filter((each) => each !== context && !directed(each));
  if (input === undefined || more !== undefined || others > 0) return null;
  const given = input.name === 'ngTemplateOutlet' && fragmentName(walk, input, use.locals) === null;
  if (context !== undefined && !given) return null;
  const { inner, source } = sourced(walk, input.value);
  const outlet = FRAMEWORK_OUTLETS.includes(input.name) || walk.matchers.outlet(tag, input.name);
  if (!outlet || inner instanceof walk.parser.LiteralPrimitive) return null;
  return [heldNode(walk, input.value, source, context, use)];
}

/** The node `value` holds where an outlet draws it, given `context` as `heldOutlet` says. */
function heldNode(
  walk: Walk,
  value: AST,
  source: string,
  context: TmplAstBoundAttribute | undefined,
  use: Omit<Use, 'readBy'>,
): IrNode {
  const read: Use = { ...use, readBy: 'text' };
  const expr = part(walk.reading, () => toExpr(value, source, walk.reading, read));
  const handed = context === undefined ? undefined : sourced(walk, context.value);
  if (handed === undefined || !fromUser(expr) || !(handed.inner instanceof walk.parser.LiteralMap))
    return { kind: 'outlet', expr };
  const by: Use = { ...use, readBy: 'property' };
  const given = part(walk.reading, () => toExpr(handed.inner, handed.source, walk.reading, by));
  return { kind: 'outlet', expr, context: given };
}

/** True when a value may be a template the component's user gives: a slot's, or a choice of such. */
function fromUser(expr: IrExpr): boolean {
  if (expr.kind === 'binary') return fromUser(expr.left) || fromUser(expr.right);
  if (expr.kind === 'conditional') return fromUser(expr.yes) || fromUser(expr.no);
  return expr.kind === 'read' && expr.from === 'slot';
}

/** The name of the template's own `<ng-template #name>` a value is, when `locals` see it as one. */
function ownFragment(walk: Walk, value: AST, locals: Scope): string | null {
  const { PropertyRead, ImplicitReceiver } = walk.parser;
  const own = value instanceof PropertyRead && value.receiver instanceof ImplicitReceiver;
  return own && isTemplate(locals, value.name) ? value.name : null;
}

/** The fragment a `[ngTemplateOutlet]` names, when it is one of the template's own. */
export const fragmentName = (
  walk: Walk,
  outlet: TmplAstBoundAttribute,
  locals: Scope,
): string | null => ownFragment(walk, sourced(walk, outlet.value).inner, locals);

/**
 * The choice a template outlet's value is, when one of the template's own `<ng-template #name>` is
 * a side of it: what it tests, what it draws while that holds, and what it draws else.
 * `one || other` and `one ?? other` draw `one` while there is one. Null for any other value.
 */
function choiceOf(walk: Walk, value: AST, locals: Scope): { test: AST; yes: AST; no: AST } | null {
  const { Binary, Conditional } = walk.parser;
  const own = (side: AST): boolean => ownFragment(walk, side, locals) !== null;
  const either = value instanceof Binary && ['||', '??'].includes(value.operation);
  const choice =
    value instanceof Conditional
      ? { test: value.condition, yes: value.trueExp, no: value.falseExp }
      : either
        ? { test: value.left, yes: value.left, no: value.right }
        : null;
  return choice !== null && (own(choice.yes) || own(choice.no)) ? choice : null;
}

type Draw = (children: TmplAstNode[], scope: Scope) => IrNode[];

/**
 * An outlet with its context, if it has one, and nothing else (`inputs` are those, in the bound
 * form or on the container's own line; `others` is 0). One of a template's own `<ng-template #name>`
 * with a context draws it in place (`drawnWith`). One of a choice (`choiceOf`) draws the side its
 * test picks: such a template, or any other value as the node it holds (`heldNode`). Null for
 * anything else.
 */
export function contextOf(
  walk: Walk,
  inputs: TmplAstBoundAttribute[],
  others: number,
  use: Omit<Use, 'readBy'>,
  draw: Draw,
): IrNode[] | null {
  const outlet = inputs.find((input) => input.name === 'ngTemplateOutlet');
  const context = inputs.find((input) => input.name === 'ngTemplateOutletContext');
  if (outlet === undefined || others > 0) return null;
  if (inputs.length !== (context === undefined ? 1 : 2)) return null;
  const { inner, source } = sourced(walk, outlet.value);
  const choice = choiceOf(walk, inner, use.locals);
  if (choice === null) {
    const name = ownFragment(walk, inner, use.locals);
    if (name === null || context === undefined) return null;
    return drawnWith(walk, name, context, use, draw);
  }
  const drawn = (side: AST): IrNode[] | null => {
    const name = ownFragment(walk, side, use.locals);
    if (name === null) return [heldNode(walk, side, source, context, use)];
    if (context === undefined) return [plain(walk, { kind: 'draw', fragment: name })];
    return drawnWith(walk, name, context, use, draw);
  };
  const by: Use = { ...use, readBy: 'condition' };
  const test = part(walk.reading, () => toExpr(choice.test, source, walk.reading, by));
  const yes = drawn(choice.yes);
  const no = drawn(choice.no);
  if (yes === null || no === null) return null;
  const branches = [
    { test, children: yes },
    { test: null, children: no },
  ];
  return [{ kind: 'if', branches }];
}

/**
 * The template's own `<ng-template #name>` drawn where an outlet with a context stands, as the
 * framework does: each of its `let-` names reads the context's value under its key, and nothing
 * where the context gives none. The context is an object written there (`{ key: value }`), or a
 * call of a member that only returns one (`returnedObject`); null for any other. What `draw` makes
 * of its children in that scope; a template that draws itself (`drawsItself`) is called instead,
 * given those values by their keys, so each outlet of it draws it again.
 */
function drawnWith(
  walk: Walk,
  name: string,
  context: TmplAstBoundAttribute,
  use: Omit<Use, 'readBy'>,
  draw: Draw,
): IrNode[] | null {
  const template = walk.fragments.get(name);
  const { inner, source } = sourced(walk, context.value);
  if (template === undefined) return null;
  const read: Use = { ...use, readBy: 'property' };
  const map =
    inner instanceof walk.parser.LiteralMap
      ? { object: inner, source, locals: use.locals }
      : returnedObject(inner, source, walk.reading, read);
  if (map === null) return null;
  const { object } = map;
  const given = new Map(
    object.keys.flatMap((key, at): [string, AST][] => {
      const value = object.values[at];
      return key.kind === 'property' && value !== undefined ? [[key.key, value]] : [];
    }),
  );
  const at: Use = { ...read, locals: map.locals };
  // Each `let-` name, its key (`$implicit` for a name given none) and the value the context gives.
  const values = template.variables.map((variable): [string, string, IrExpr] => {
    const key = variable.value || '$implicit';
    const value = given.get(key);
    if (value === undefined) return [variable.name, key, NO_VALUE];
    const valued = part(walk.reading, () => toExpr(value, map.source, walk.reading, at));
    return [variable.name, key, valued];
  });
  if (drawsItself(walk, name)) {
    const entries = Object.fromEntries(values.map(([, key, value]) => [key, value]));
    return [plain(walk, { kind: 'draw', fragment: name, context: { kind: 'object', entries } })];
  }
  const scope: Scope = new Map([
    ...use.locals,
    ...values.map(([variable, , value]): [string, IrExpr] => [variable, value]),
  ]);
  return draw(template.children, scope);
}

/**
 * A call of a member that only returns an object (`rowsOf(rows, kind)`, `ctx()`): that object, the
 * text it is read from, and the names it is read with: each of the member's parameters stands for
 * the call's argument, read where the call stands (nothing when the call gives none). The member's
 * body sees no name of the template. Null for anything else.
 */
function returnedObject(
  call: AST,
  source: string,
  reading: Reading,
  use: Use,
): { object: LiteralMap; source: string; locals: Scope } | null {
  const { parser } = reading.tools;
  if (!(call instanceof parser.Call) || !(call.receiver instanceof parser.PropertyRead))
    return null;
  const { args } = call;
  const { receiver, name } = call.receiver;
  const own =
    receiver instanceof parser.ImplicitReceiver || receiver instanceof parser.ThisReceiver;
  const member = reading.members.returns.get(name);
  if (!own || use.locals.has(name) || member === undefined || !member.call) return null;
  const returned = parsed(member.expression, parser);
  const object = returned instanceof parser.ASTWithSource ? returned.ast : returned;
  if (!(object instanceof parser.LiteralMap)) return null;
  const locals: Scope = new Map(
    (member.params ?? []).map((param, at): [string, IrExpr] => {
      const given = args[at];
      return [param, given === undefined ? NO_VALUE : toExpr(given, source, reading, use)];
    }),
  );
  return { object, source: member.expression, locals };
}
