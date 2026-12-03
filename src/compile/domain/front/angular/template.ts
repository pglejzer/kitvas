// A template and a host through the source's own parser (`parseTemplate`, from the parser the front
// end is handed) into IR nodes. A part that is not understood is an `unknown` node with its source.

import type {
  AST,
  TmplAstBoundAttribute,
  TmplAstBoundEvent,
  TmplAstElement,
  TmplAstNode,
  TmplAstTemplate,
} from '@angular/compiler';
import type { IrBinding, IrComponent, IrExpr, IrListener, IrNode } from '../../ir.ts';
import type { AngularParser } from '../../source.ts';
import {
  miss,
  part,
  quoted,
  type Reading,
  type Scope,
  toExpr,
  type Use,
  withNames,
} from './names.ts';
import { inPlace, onlyParts } from './parts.ts';

/** The static classes and attributes the hosts of the directives on an element give it. */
type HostStatics = { classes: string[]; attributes: Record<string, string> };

/** What the package's selectors make of an element of a template. */
export type Matchers = {
  /** The component an element is, by its tag and attribute names; null for a plain element. */
  componentOf(tag: string, attributes: string[]): string | null;
  /** Whether a directive the element matches has the input `name`, and if its host reads it. */
  directiveInput(tag: string, attributes: string[], name: string): 'look' | 'behaviour' | null;
  /** Rule 10: a directive matched by the attribute `name` whose class injects ViewContainerRef. */
  outlet(tag: string, name: string): boolean;
  /**
   * The static host classes and attributes of the directives an element matches, once each, but
   * one their host binds too: that binding decides it, and host bindings stay out.
   */
  hostOf(tag: string, attributes: string[]): HostStatics;
};

type Slots = IrComponent['slots'];
type Walk = {
  reading: Reading;
  parser: AngularParser;
  matchers: Matchers;
  slots: Slots;
  /** The names of the template's own `<ng-template #name>` parts. */
  fragments: ReadonlySet<string>;
};

const LOOP_LOCALS = ['$index', '$first', '$last', '$even', '$odd', '$count'];
const NO_LOCALS: Scope = new Map();
/** What a part's context variable is where the compiler draws the part: nothing gives it a value. */
const NO_VALUE: IrExpr = { kind: 'literal', value: null };
/** A host is read on its own: none of its attributes is a component, a directive or an outlet. */
const NO_MATCHERS: Matchers = {
  componentOf: () => null,
  directiveInput: () => null,
  outlet: () => false,
  hostOf: () => ({ classes: [], attributes: {} }),
};

function sourceOf(node: TmplAstNode): string {
  const { start, end } = node.sourceSpan;
  return start.file.content.slice(start.offset, end.offset);
}

/** `:svg:path` is `path`. */
const tagOf = (name: string): string => name.replace(/^:[a-z]+:/, '');

function unknownNode(walk: Walk, node: TmplAstNode, use: Use): IrNode {
  const source = sourceOf(node);
  walk.reading.parts += 1;
  miss(walk.reading, source.slice(0, 60), source, use);
  return { kind: 'unknown', source };
}

/** A written part with no expression of its own: an element, a text, a slot. */
function plain<T>(walk: Walk, made: T): T {
  walk.reading.parts += 1;
  walk.reading.written += 1;
  return made;
}

/** The text an expression was parsed from, and the expression inside its wrapper. */
function sourced(walk: Walk, ast: AST): { inner: AST; source: string } {
  const { ASTWithSource } = walk.parser;
  return ast instanceof ASTWithSource
    ? { inner: ast.ast, source: ast.source ?? '' }
    : { inner: ast, source: '' };
}

function bindingOf(
  walk: Walk,
  input: TmplAstBoundAttribute,
  tag: string,
  names: string[],
  isComponent: boolean,
  use: Omit<Use, 'readBy'>,
): IrBinding {
  const { BindingType } = walk.parser;
  const { source } = sourced(walk, input.value);
  return part(walk.reading, () => {
    // `sets` is the class or the attribute the binding sets: rule 11 asks the sheets for it.
    const at = (readBy: Use['readBy'], sets?: string): Use =>
      sets === undefined ? { ...use, readBy } : { ...use, readBy, sets };
    const value = (by: Use): IrBinding['value'] => toExpr(input.value, source, walk.reading, by);
    if (input.type === BindingType.Class)
      return { target: 'class', name: input.name, value: value(at('class', input.name)) };
    if (input.type === BindingType.Attribute)
      return { target: 'attribute', name: input.name, value: value(at('attribute', input.name)) };
    if (input.type === BindingType.Style) {
      const styled = value(at('style'));
      const unit = input.unit;
      return {
        target: 'style',
        name: input.name,
        value: unit
          ? { kind: 'binary', op: '+', left: styled, right: { kind: 'literal', value: unit } }
          : styled,
      };
    }
    if (input.type !== BindingType.Property) {
      // An animation or a two-way binding: no place in the IR.
      miss(walk.reading, input.name, source, at('property'));
      return { target: 'property', name: input.name, value: { kind: 'unknown', source } };
    }
    // `[class]="…"` and `[style]="…"` set the whole value.
    if (input.name === 'class' || input.name === 'style')
      return { target: input.name, name: '', value: value(at(input.name)) };
    // The framework sets an `[aria-*]` property of an element as its attribute.
    if (!isComponent && input.name.startsWith('aria-'))
      return { target: 'attribute', name: input.name, value: value(at('attribute', input.name)) };
    // An attribute's spelling stands for the DOM property the registry maps it to (`tabindex` is
    // `tabIndex`), the name the IR keeps; a component's input keeps the name its parent writes.
    // A property the element does not have belongs to a directive on it. One its host does not
    // read changes the directive's behaviour only, never the look at rest (rule 3). It is listed
    // as `[name]`, which no member of the class can be named.
    const { registry } = walk.reading.tools;
    const mapped = registry.getMappedPropName(input.name);
    const own = isComponent || registry.hasProperty(tag, mapped, []);
    const directive = !own && walk.matchers.directiveInput(tag, names, input.name) === 'behaviour';
    const by = directive ? 'directive' : 'property';
    if (!own) miss(walk.reading, `[${input.name}]`, source, at(by, input.name));
    const name = isComponent || !own ? input.name : mapped;
    return { target: 'property', name, value: value(at(by, input.name)) };
  });
}

function listenerOf(walk: Walk, output: TmplAstBoundEvent, use: Omit<Use, 'readBy'>): IrListener {
  const { ParsedEventType } = walk.parser;
  const { source } = sourced(walk, output.handler);
  const event = output.target ? `${output.target}:${output.name}` : output.name;
  return part(walk.reading, () => {
    const at: Use = { ...use, readBy: 'listener', locals: withNames(use.locals, ['$event']) };
    if (output.type !== ParsedEventType.Regular) {
      miss(walk.reading, event, source, at);
      return { event, handler: { kind: 'unknown', source } };
    }
    return { event, handler: toExpr(output.handler, source, walk.reading, at) };
  });
}

/**
 * Rule 10: an outlet with nothing else on it (`<ng-container cellOutlet>`, a nameless
 * `<ng-template portalOutlet>`) is where the parent's content is drawn: the default slot, marked
 * as an outlet, as what stands inside the element is never drawn there. It is a directive's
 * attribute, no input of it is bound there, and its class injects ViewContainerRef. Null for
 * anything else.
 */
function outletSlot(walk: Walk, tag: string, attributes: string[], more: number): IrNode[] | null {
  const [only] = attributes;
  if (more > 0 || attributes.length !== 1 || only === undefined) return null;
  if (!walk.matchers.outlet(tag, only)) return null;
  if (!walk.slots.some((slot) => slot.select === null))
    walk.slots.push({ name: null, select: null, outlet: true });
  return [plain(walk, { kind: 'slot', name: null, fallback: [] })];
}

/**
 * An outlet bound to a member of the class (`<ng-template [portalOutlet]="_header">`) draws the
 * node the member holds, which the class builds: the member is open and look. Its one input is a
 * directive's attribute whose class injects ViewContainerRef, and `others` (what else is on it)
 * is 0. Null for anything else, an outlet bound to a literal too.
 */
function memberOutlet(
  walk: Walk,
  tag: string,
  inputs: TmplAstBoundAttribute[],
  others: number,
  use: Omit<Use, 'readBy'>,
): IrNode[] | null {
  const [input] = inputs;
  if (input === undefined || inputs.length !== 1 || others > 0) return null;
  const { PropertyRead, ImplicitReceiver } = walk.parser;
  const { inner, source } = sourced(walk, input.value);
  const member = inner instanceof PropertyRead && inner.receiver instanceof ImplicitReceiver;
  if (!member || !walk.matchers.outlet(tag, input.name)) return null;
  const read: Use = { ...use, readBy: 'text' };
  const expr = part(walk.reading, () => toExpr(input.value, source, walk.reading, read));
  return [{ kind: 'outlet', expr }];
}

/** The fragment a `[ngTemplateOutlet]` names, when it is one of the template's own. */
function fragmentName(walk: Walk, outlet: TmplAstBoundAttribute): string | null {
  const { PropertyRead, ImplicitReceiver } = walk.parser;
  const { inner } = sourced(walk, outlet.value);
  const own = inner instanceof PropertyRead && inner.receiver instanceof ImplicitReceiver;
  return own && walk.fragments.has(inner.name) ? inner.name : null;
}

function containerOf(walk: Walk, node: TmplAstElement, locals: Scope, where: string): IrNode[] {
  const outlet = node.inputs.find((input) => input.name === 'ngTemplateOutlet');
  const drawn = outlet === undefined ? null : fragmentName(walk, outlet);
  if (drawn !== null && node.inputs.length === 1 && node.attributes.length === 0)
    return [plain(walk, { kind: 'draw', fragment: drawn })];
  // A bare container only groups: its children stand in its place.
  if (node.inputs.length + node.attributes.length + node.outputs.length === 0)
    return nodesOf(walk, node.children, locals, where);
  const attributes = node.attributes.map((each) => each.name);
  const more =
    node.inputs.length + node.outputs.length + node.references.length + node.children.length;
  const others = more - node.inputs.length + attributes.length;
  const placed =
    outletSlot(walk, 'ng-container', attributes, more) ??
    memberOutlet(walk, 'ng-container', node.inputs, others, { where, locals });
  return placed ?? [unknownNode(walk, node, { where, locals, readBy: 'property' })];
}

/**
 * An element's own attributes with what the hosts of its directives give it: each attribute it
 * lacks, and the classes after its own class, once each.
 */
function withHost(attributes: Record<string, string>, host: HostStatics): Record<string, string> {
  const joined = { ...attributes };
  for (const [name, value] of Object.entries(host.attributes)) joined[name] ??= value;
  const own = (attributes.class ?? '').split(/\s+/).filter(Boolean);
  const added = host.classes.filter((name) => !own.includes(name));
  if (added.length > 0) joined.class = [...own, ...added].join(' ');
  return joined;
}

function elementOf(walk: Walk, node: TmplAstElement, locals: Scope): IrNode[] {
  const tag = tagOf(node.name);
  const attributes = Object.fromEntries(
    node.attributes.map((each) => [each.name, each.value] as const),
  );
  const firstClass = (attributes.class ?? '').split(/\s+/)[0];
  const where = firstClass ? `${tag}.${firstClass}` : tag;
  if (tag === 'ng-container') return containerOf(walk, node, locals, where);
  const use = { where, locals };
  const names = [...node.attributes, ...node.inputs].map((each) => each.name);
  const component = walk.matchers.componentOf(tag, names);
  const element = plain(walk, {
    tag,
    attributes: withHost(attributes, walk.matchers.hostOf(tag, names)),
    bound: node.inputs.map((input) => bindingOf(walk, input, tag, names, component !== null, use)),
    listeners: node.outputs.map((output) => listenerOf(walk, output, use)),
    children: nodesOf(walk, node.children, locals, where),
  });
  return [
    component === null
      ? { kind: 'element', ...element }
      : { kind: 'component', name: component, ...element },
  ];
}

function slotName(select: string, taken: Slots): string {
  const word = /[A-Za-z][\w-]*/.exec(select.replace(/^:not\([^)]*\)/, ''))?.[0] ?? 'slot';
  const camel = word.replace(/-+(\w)/g, (_all, letter: string) => letter.toUpperCase());
  let name = camel;
  for (let n = 2; taken.some((slot) => slot.name === name); n += 1) name = `${camel}${n}`;
  return name;
}

function templateOf(walk: Walk, node: TmplAstTemplate, locals: Scope, where: string): IrNode[] {
  const bound = node.templateAttrs.length + node.inputs.length;
  // `<ng-template #name>` is a fragment the template draws by name. One with no name is a part
  // its class draws somewhere else (a menu's panel, a tab's body).
  if (node.tagName === 'ng-template' && bound + node.attributes.length === 0) {
    // Its variables come from the context its class draws it with; drawn here, it has none.
    const inner: Scope = new Map([
      ...locals,
      ...node.variables.map((variable): [string, IrExpr] => [variable.name, NO_VALUE]),
    ]);
    const children = nodesOf(walk, node.children, inner, where);
    return [plain(walk, { kind: 'fragment', name: node.references[0]?.name ?? '', children })];
  }
  // `*ngTemplateOutlet="name"` and `<ng-template [ngTemplateOutlet]="name">`: drawn in place.
  const outlet = [...node.templateAttrs, ...node.inputs].find(
    (each) => each.name === 'ngTemplateOutlet',
  );
  if (outlet !== undefined && 'type' in outlet && bound === 1) {
    const drawn = fragmentName(walk, outlet);
    if (drawn !== null) return [plain(walk, { kind: 'draw', fragment: drawn })];
  }
  if (node.tagName === 'ng-template' && node.references.length === 0) {
    const attributes = node.attributes.map((each) => each.name);
    const more = bound + node.outputs.length + node.variables.length + node.children.length;
    const others = more - node.inputs.length + attributes.length;
    const placed =
      outletSlot(walk, 'ng-template', attributes, more) ??
      memberOutlet(walk, 'ng-template', node.inputs, others, { where, locals });
    if (placed !== null) return placed;
  }
  return [unknownNode(walk, node, { where, locals, readBy: 'property' })];
}

/** A bound text: its literal pieces and the values between them. */
function textOf(walk: Walk, value: AST, use: Use): IrNode[] {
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
      ...(piece.trim() === '' ? [] : [plain<IrNode>(walk, { kind: 'text', value: piece })]),
      ...(expr === undefined ? [] : [valueNode(expr)]),
    ];
  });
}

function nodesOf(walk: Walk, nodes: TmplAstNode[], outer: Scope, where: string): IrNode[] {
  const parser = walk.parser;
  let locals = outer;
  return nodes.flatMap((node): IrNode[] => {
    const use = { where, locals };
    if (node instanceof parser.TmplAstLetDeclaration) {
      // The name is read as its expression from here on, in this block and the blocks inside it.
      const at: Use = { ...use, readBy: 'condition' };
      const value = part(walk.reading, () => toExpr(node.value, '', walk.reading, at));
      locals = new Map([...locals, [node.name, value]]);
      return [];
    }
    if (node instanceof parser.TmplAstText)
      return node.value.trim() === '' ? [] : [plain(walk, { kind: 'text', value: node.value })];
    if (node instanceof parser.TmplAstBoundText)
      return textOf(walk, node.value, { ...use, readBy: 'text' });
    if (node instanceof parser.TmplAstElement) return elementOf(walk, node, locals);
    if (node instanceof parser.TmplAstContent) {
      const select = node.selector === '*' ? null : node.selector;
      const name = select === null ? null : slotName(select, walk.slots);
      if (!walk.slots.some((slot) => slot.select === select)) walk.slots.push({ name, select });
      const known = walk.slots.find((slot) => slot.select === select)?.name ?? name;
      const fallback = nodesOf(walk, node.children, locals, where);
      return [plain(walk, { kind: 'slot', name: known, fallback })];
    }
    if (node instanceof parser.TmplAstTemplate) return templateOf(walk, node, locals, where);
    if (node instanceof parser.TmplAstIfBlock) {
      const at: Use = { ...use, readBy: 'condition' };
      if (node.branches.some((branch) => branch.expressionAlias !== null))
        return [unknownNode(walk, node, at)];
      const branches = node.branches.map((branch) => {
        const test = branch.expression;
        return {
          test: test === null ? null : part(walk.reading, () => toExpr(test, '', walk.reading, at)),
          children: nodesOf(walk, branch.children, locals, where),
        };
      });
      return [{ kind: 'if', branches }];
    }
    if (node instanceof parser.TmplAstForLoopBlock) {
      // The loop's own values under their own names are listed too: only another name is kept.
      const named = Object.fromEntries(
        node.contextVariables
          .filter((each) => each.name !== each.value)
          .map((each) => [each.name, each.value]),
      );
      const inner = withNames(locals, [node.item.name, ...LOOP_LOCALS, ...Object.keys(named)]);
      const at: Use = { ...use, readBy: 'list' };
      return [
        {
          kind: 'for',
          item: node.item.name,
          of: part(walk.reading, () => toExpr(node.expression, '', walk.reading, at)),
          named,
          children: nodesOf(walk, node.children, inner, where),
          empty: node.empty === null ? [] : nodesOf(walk, node.empty.children, locals, where),
        },
      ];
    }
    if (node instanceof parser.TmplAstSwitchBlock) {
      const at: Use = { ...use, readBy: 'condition' };
      const on = part(walk.reading, () => toExpr(node.expression, '', walk.reading, at));
      const cases = node.groups.flatMap((group) => {
        const children = nodesOf(walk, group.children, locals, where);
        return group.cases.map((one) => {
          const test = one.expression;
          return {
            test: test === null ? null : toExpr(test, sourceOf(one), walk.reading, at),
            children,
          };
        });
      });
      return [{ kind: 'switch', on, cases }];
    }
    // `@let`, `@defer`, an unknown block, an ICU message.
    return [unknownNode(walk, node, { ...use, readBy: 'property' })];
  });
}

/** The names of every `<ng-template #name>` of a template, at any depth. */
function fragmentNames(parser: AngularParser, nodes: TmplAstNode[], into: Set<string>): void {
  for (const node of nodes) {
    if (node instanceof parser.TmplAstTemplate && node.tagName === 'ng-template')
      for (const reference of node.references) into.add(reference.name);
    if (
      node instanceof parser.TmplAstElement ||
      node instanceof parser.TmplAstTemplate ||
      node instanceof parser.TmplAstContent ||
      node instanceof parser.TmplAstForLoopBlock
    )
      fragmentNames(parser, node.children, into);
    if (node instanceof parser.TmplAstForLoopBlock && node.empty !== null)
      fragmentNames(parser, node.empty.children, into);
    if (node instanceof parser.TmplAstIfBlock)
      for (const branch of node.branches) fragmentNames(parser, branch.children, into);
    if (node instanceof parser.TmplAstSwitchBlock)
      for (const group of node.groups) fragmentNames(parser, group.children, into);
  }
}

/** A template's nodes, or why the parser refused it (its message's first line). */
function parse(
  parser: AngularParser,
  template: string,
): { nodes: TmplAstNode[]; why: string | null } {
  try {
    const parsed = parser.parseTemplate(template, 'template.html', { preserveWhitespaces: false });
    return { nodes: parsed.nodes, why: parsed.errors?.[0]?.msg ?? null };
  } catch (error) {
    return { nodes: [], why: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * A template's nodes and slots, and whether it is only parts (`onlyParts`), which are then drawn
 * where the component stands. One the parser refuses is one unknown part, with `why`.
 */
export function readTemplate(
  template: string,
  reading: Reading,
  matchers: Matchers,
): { nodes: IrNode[]; slots: Slots; why: string | null; parts: boolean } {
  const { parser } = reading.tools;
  const { nodes, why } = parse(parser, template);
  if (why !== null) {
    reading.parts += 1;
    reading.misses += 1;
    const first = why.split('\n')[0] ?? why;
    return { nodes: [{ kind: 'unknown', source: template }], slots: [], why: first, parts: false };
  }
  const fragments = new Set<string>();
  fragmentNames(parser, nodes, fragments);
  const walk: Walk = { reading, parser, matchers, slots: [], fragments };
  const read = nodesOf(walk, nodes, NO_LOCALS, 'template');
  const parts = onlyParts(parser, nodes);
  return { nodes: parts ? inPlace(read) : read, slots: walk.slots, why: null, parts };
}

/** The host's bound properties and listeners, read as the attributes of one element. */
export function readHost(
  host: { properties: Record<string, string>; listeners: Record<string, string> },
  tag: string,
  reading: Reading,
): { bound: IrBinding[]; listeners: IrListener[] } {
  const { parser } = reading.tools;
  const attributes = [
    ...Object.entries(host.properties).map(([name, value]) => `[${name}]=${quoted(value)}`),
    ...Object.entries(host.listeners).map(([name, value]) => `(${name})=${quoted(value)}`),
  ];
  // The host may be a void element or none at all: its attributes are read on a `div`, and a
  // property is still held against the host's own tag.
  const parsed = parser.parseTemplate(`<div ${attributes.join(' ')}></div>`, 'host.html', {});
  const element = parsed.errors?.length ? undefined : parsed.nodes[0];
  const use = { where: 'host', locals: NO_LOCALS };
  if (!(element instanceof parser.TmplAstElement)) {
    reading.parts += 1;
    miss(reading, 'host', attributes.join(' '), { ...use, readBy: 'property' });
    return { bound: [], listeners: [] };
  }
  const walk: Walk = { reading, parser, matchers: NO_MATCHERS, slots: [], fragments: new Set() };
  const names = element.attributes.map((each) => each.name);
  return {
    bound: element.inputs.map((input) => bindingOf(walk, input, tag, names, false, use)),
    listeners: element.outputs.map((output) => listenerOf(walk, output, use)),
  };
}
