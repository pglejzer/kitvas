// A template and a host through the source's own parser (`parseTemplate`) into IR nodes. A part that
// is not understood is an `unknown` node with its source.

import type {
  TmplAstBoundAttribute,
  TmplAstBoundEvent,
  TmplAstElement,
  TmplAstNode,
  TmplAstTemplate,
} from '@angular/compiler';
import type { IrBinding, IrComponent, IrExpr, IrListener, IrMotion, IrNode } from '../../ir.ts';
import type { AngularParser } from '../../source.ts';
import { type HostStatics, NO_MEMBERS, withHost } from './host.ts';
import {
  miss,
  newReading,
  part,
  quoted,
  type Reading,
  type Scope,
  toExpr,
  type Use,
  withNames,
  written,
} from './names.ts';
import {
  bareIn,
  contextOf,
  FRAMEWORK_OUTLETS,
  fragmentName,
  fragmentsOf,
  heldOutlet,
  keptIn,
  type Outlet,
  outletSlot,
  outletSlots,
  plain,
  slotName,
  sourced,
  variablesOf,
} from './outlets.ts';
import { definitionsOf, definitionsOnly, inPlace, onlyParts } from './parts.ts';
import { MOTION_SIDES, type Motion, motionOf, statedMotion } from './template/motion.ts';
import { textOf } from './template/text.ts';
import { type DirectiveMatchers, namesOf, viewsOf } from './template/views.ts';

type DirectiveInput = { looks: Record<string, string>; member: string; directive: string };
/** A binding to a directive's input; `looks`, its host's bindings that read it, or a part's own. */
type Given = { directive: string; member: string; value: IrExpr; looks: IrBinding[] };
type Directives = Record<string, Record<string, IrExpr>>;

/** What the package's selectors make of an element of a template. */
export type Matchers = DirectiveMatchers & {
  /** The component an element is, by its tag, attribute names and plain attributes' values. */
  componentOf(tag: string, attributes: string[], held: Record<string, string>): string | null;
  /**
   * The directive the element matches that has the input `name`: its host's bindings that read it,
   * the input's member, and the directive's class.
   */
  directiveInput(tag: string, attributes: string[], name: string): DirectiveInput | null;
  /** The directives, the package's and its bases', an element's attributes match, by class: each
   * given the text of each plain attribute (`plain`) named for one of its inputs. */
  directivesOf(tag: string, attributes: string[], plain: Record<string, string>): Directives;
  /** Whether a directive gives by its own providers a token the class of `component` takes. */
  feeds(directive: string, component: string): boolean;
  /** Rule 10: a directive matched by the attributes `names` whose class injects ViewContainerRef. */
  outlet(tag: string, ...names: string[]): boolean;
  /**
   * The static host classes and attributes of the directives an element matches, once each, but
   * one their host binds too: that binding decides it, and host bindings stay out.
   */
  hostOf(tag: string, attributes: string[]): HostStatics;
};

type Slots = IrComponent['slots'];
export type Walk = {
  reading: Reading;
  parser: AngularParser;
  matchers: Matchers;
  slots: Slots;
  /** Its outlets, in reading order; their slots are made once it is read (`outletSlots`). */
  outlets: Outlet[];
  /** The template's own `<ng-template #name>` parts, by name. */
  fragments: ReadonlyMap<string, TmplAstTemplate>;
  /** Those of them the class keeps and may draw itself (`keptIn`). */
  kept: ReadonlySet<string>;
};

const LOOP_LOCALS = ['$index', '$first', '$last', '$even', '$odd', '$count'];
const NO_LOCALS: Scope = new Map();
/** A host is read on its own: none of its attributes is a component, a directive or an outlet. */
const NO_MATCHERS: Matchers = {
  componentOf: () => null,
  directiveInput: () => null,
  directiveOutput: () => null,
  directiveNamed: () => null,
  exportsAs: () => false,
  drawing: () => null,
  directivesOf: () => ({}),
  feeds: () => false,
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

function bindingOf(
  walk: Walk,
  input: TmplAstBoundAttribute,
  tag: string,
  names: string[],
  component: string | null,
  use: Omit<Use, 'readBy'>,
): IrBinding | Given | Motion {
  const { BindingType } = walk.parser;
  const { source } = sourced(walk, input.value);
  return part<IrBinding | Given | Motion>(walk.reading, () => {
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
        // The parser marks a custom property with the page's namespace, which is none by default.
        name: input.name.replace('%NS%', () => ''),
        value: unit
          ? { kind: 'binary', op: '+', left: styled, right: { kind: 'literal', value: unit } }
          : styled,
      };
    }
    // The classes the element takes as it enters or as it leaves.
    const side = MOTION_SIDES.get(input.name);
    if (input.type === BindingType.Animation && side !== undefined)
      return { motion: side, value: value(at('class')) };
    if (input.type !== BindingType.Property && input.type !== BindingType.TwoWay) {
      miss(walk.reading, input.name, source, at('property'));
      return { target: 'property', name: input.name, value: { kind: 'unknown', source } };
    }
    // `[class]="…"` and `[style]="…"` set the whole value.
    if (input.name === 'class' || input.name === 'style')
      return { target: input.name, name: '', value: value(at(input.name)) };
    // The framework sets an `[aria-*]` property of an element as its attribute.
    if (component === null && input.name.startsWith('aria-'))
      return { target: 'attribute', name: input.name, value: value(at('attribute', input.name)) };
    // An attribute's spelling stands for the DOM property the registry maps it to (`tabindex` is
    // `tabIndex`), the name the IR keeps. A component's input keeps the name its parent writes, and
    // a directive on its tag that declares it is given it too (alone where the component's class
    // needs that directive there: `feeds`). Any other the element does not have is a directive's: the
    // element holds its host's bindings of it, read with the bound value, unless they read another
    // name, which the class of the directive the copy makes there answers. One its host does not read
    // never changes the look at rest (rule 3). One none declares is listed as `[name]`, no member's.
    const { registry } = walk.reading.tools;
    const mapped = registry.getMappedPropName(input.name);
    const native = registry.hasProperty(tag, mapped, []);
    const plainly = native && component === null;
    const taken = plainly ? null : walk.matchers.directiveInput(tag, names, input.name);
    const fed = component !== null && walk.matchers.feeds(taken?.directive ?? '', component);
    const own = native || (component !== null && !fed);
    const unread = taken !== null && Object.keys(taken.looks).length === 0;
    const by = !own && unread ? 'directive' : 'property';
    const given = value(at(by, input.name));
    const name = own && component === null ? mapped : input.name;
    const binding: IrBinding = { target: 'property', name, value: given };
    if (taken === null) {
      if (!own) miss(walk.reading, `[${input.name}]`, source, at(by, input.name));
      return binding;
    }
    const { directive, member } = taken;
    if (own) return { directive, member, value: given, looks: [binding] };
    const alone = newReading(walk.reading.tools, NO_MEMBERS, walk.reading.sheets);
    const host = { properties: taken.looks, listeners: {} };
    const { bound } = readHost(host, tag, alone, new Map([[member, given]]));
    return { directive, member, value: given, looks: alone.misses === 0 ? bound : [] };
  });
}

function listenerOf(
  walk: Walk,
  output: TmplAstBoundEvent,
  use: Omit<Use, 'readBy'>,
): IrListener | Motion {
  const { ParsedEventType } = walk.parser;
  const { source } = sourced(walk, output.handler);
  const event = output.target ? `${output.target}:${output.name}` : output.name;
  return part<IrListener | Motion>(walk.reading, () => {
    const at: Use = { ...use, readBy: 'listener', locals: withNames(use.locals, ['$event']) };
    const read = [output.handler, source, walk.reading, at] as const;
    if (output.type === ParsedEventType.Regular) return { event, handler: toExpr(...read) };
    if (output.type === ParsedEventType.TwoWay) return { event, handler: written(...read) };
    // The handler called as the element enters or leaves.
    const side = MOTION_SIDES.get(output.name);
    if (output.type === ParsedEventType.Animation && side !== undefined)
      return { motion: side === 'enter' ? 'onEnter' : 'onLeave', value: toExpr(...read) };
    miss(walk.reading, event, source, at);
    return { event, handler: { kind: 'unknown', source } };
  });
}

function containerOf(walk: Walk, node: TmplAstElement, locals: Scope, where: string): IrNode[] {
  const outlet = node.inputs.find((input) => input.name === 'ngTemplateOutlet');
  const drawn = outlet === undefined ? null : fragmentName(walk, outlet);
  if (drawn !== null && node.inputs.length === 1 && node.attributes.length === 0)
    return [plain(walk, { kind: 'draw', fragment: drawn })];
  const use = { where, locals };
  const given = contextOf(walk, node.inputs, node.attributes.length, use, (held, scope) =>
    nodesOf(walk, held, scope, where),
  );
  if (given !== null) return given;
  if (definitionsOnly(walk, node))
    return definitionsOf(walk, node, locals, (held, scope) => nodesOf(walk, held, scope, where));
  const attributes = node.attributes.map((each) => each.name);
  // A bare container only groups: its children stand in its place. An attribute no directive
  // matches sets nothing on it.
  const directed = Object.keys(walk.matchers.directivesOf('ng-container', attributes, {})).length;
  if (node.inputs.length + node.outputs.length + directed === 0)
    return nodesOf(walk, node.children, locals, where);
  const more = node.outputs.length + node.references.length + node.children.length;
  const placed =
    outletSlot(walk, 'ng-container', attributes, node.inputs, more) ??
    heldOutlet(walk, 'ng-container', node.inputs, more + attributes.length, use);
  return placed ?? [unknownNode(walk, node, { ...use, readBy: 'property' })];
}

function elementOf(walk: Walk, node: TmplAstElement, locals: Scope): IrNode[] {
  const tag = tagOf(node.name);
  const { attributes, stated } = statedMotion(node.attributes);
  const firstClass = (attributes.class ?? '').split(/\s+/)[0];
  const where = firstClass ? `${tag}.${firstClass}` : tag;
  if (tag === 'ng-container') return containerOf(walk, node, locals, where);
  const use = { where, locals };
  const names = [...node.attributes, ...node.inputs].map((each) => each.name);
  const component = walk.matchers.componentOf(tag, names, attributes);
  const read = node.inputs.map((input) => bindingOf(walk, input, tag, names, component, use));
  const directives = walk.matchers.directivesOf(tag, names, attributes);
  for (const one of read)
    if ('directive' in one)
      directives[one.directive] = { ...directives[one.directive], [one.member]: one.value };
  const heard = node.outputs.map((output) => ({ output, listener: listenerOf(walk, output, use) }));
  const motion = motionOf([...read, ...heard.map((one) => one.listener), ...stated]);
  const element = plain(walk, {
    tag,
    attributes: withHost(attributes, walk.matchers.hostOf(tag, names)),
    bound: read.flatMap((one) => ('directive' in one ? one.looks : 'motion' in one ? [] : [one])),
    // A listener on an output of a directive the element makes is that directive's to hear.
    listeners: heard.flatMap(({ output, listener }) => {
      if ('motion' in listener) return [];
      const made = walk.matchers.directiveOutput(tag, names, output.name);
      return [made === null ? listener : { ...listener, output: made }];
    }),
    children: nodesOf(walk, node.children, locals, where),
    ...namesOf(walk, tag, names, component, node.references),
    ...(Object.keys(directives).length === 0 ? {} : { directives }),
    ...(motion === undefined ? {} : { motion }),
  });
  return [
    component === null
      ? { kind: 'element', ...element }
      : { kind: 'component', name: component, ...element },
  ];
}

function templateOf(walk: Walk, node: TmplAstTemplate, locals: Scope, where: string): IrNode[] {
  const bound = node.templateAttrs.length + node.inputs.length;
  // `<ng-template #name>` is a fragment the template draws by name. One with no name is a part
  // its class draws somewhere else (a menu's panel, a tab's body).
  if (node.tagName === 'ng-template' && bound + node.attributes.length === 0) {
    const children = nodesOf(walk, node.children, variablesOf(walk, locals, node), where);
    return [plain(walk, { kind: 'fragment', name: node.references[0]?.name ?? '', children })];
  }
  // What is bound on it: a container's own line (`*ngTemplateOutlet="name; context: value"`)
  // binds as `<ng-template [ngTemplateOutlet]="name" [ngTemplateOutletContext]="value">` does.
  const use = { where, locals };
  const inputs = [...node.templateAttrs, ...node.inputs].filter(
    (each): each is TmplAstBoundAttribute => 'type' in each,
  );
  const beside = bound - inputs.length + node.attributes.length;
  const outlet = inputs.find((each) => FRAMEWORK_OUTLETS.includes(each.name));
  // A template outlet of one of the template's own parts: drawn in place.
  if (outlet?.name === 'ngTemplateOutlet' && bound === 1) {
    const drawn = fragmentName(walk, outlet);
    if (drawn !== null) return [plain(walk, { kind: 'draw', fragment: drawn })];
  }
  const given = contextOf(walk, inputs, beside, use, (held, scope) =>
    nodesOf(walk, held, scope, where),
  );
  if (given !== null) return given;
  if (node.tagName === 'ng-template' && node.references.length === 0) {
    const attributes = node.attributes.map((each) => each.name);
    const held = node.outputs.length + node.variables.length + node.children.length;
    const more = node.templateAttrs.length + held;
    const placed =
      outletSlot(walk, 'ng-template', attributes, node.inputs, more) ??
      heldOutlet(walk, 'ng-template', node.inputs, more + attributes.length, use);
    if (placed !== null) return placed;
  }
  // An outlet on a container's own line draws the node its value holds, as the bound form.
  if (outlet !== undefined && node.templateAttrs.includes(outlet)) {
    const placed = heldOutlet(walk, node.tagName ?? '', inputs, beside, use);
    if (placed !== null) return placed;
  }
  const listen = (output: TmplAstBoundEvent) => listenerOf(walk, output, use);
  const views = viewsOf(walk, node, use, listen, (scope) =>
    nodesOf(walk, node.children, scope, where),
  );
  return views ?? [unknownNode(walk, node, { ...use, readBy: 'property' })];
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
      const branches = node.branches.map((branch) => {
        const read = branch.expression;
        const test =
          read === null ? null : part(walk.reading, () => toExpr(read, '', walk.reading, at));
        // `as name` reads the test's value in its branch, as `@let` reads its expression.
        const alias = branch.expressionAlias;
        const inner = alias === null ? locals : new Map([...locals, [alias.name, test]]);
        return { test, children: nodesOf(walk, branch.children, inner, where) };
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
 * where the component stands. One the parser refuses is one unknown part, with `why`. `asked`: the
 * reference names the view queries of its class ask for.
 */
export function readTemplate(
  template: string,
  reading: Reading,
  matchers: Matchers,
  asked: string[],
): { nodes: IrNode[]; slots: Slots; why: string | null; parts: boolean } {
  const { parser } = reading.tools;
  const { nodes, why } = parse(parser, template);
  if (why !== null) {
    reading.parts += 1;
    reading.misses += 1;
    const first = why.split('\n')[0] ?? why;
    return { nodes: [{ kind: 'unknown', source: template }], slots: [], why: first, parts: false };
  }
  const walk: Walk = {
    reading,
    parser,
    matchers,
    slots: [],
    outlets: [],
    fragments: fragmentsOf(parser, nodes),
    kept: new Set(),
  };
  reading.templates = bareIn(walk);
  walk.kept = keptIn(walk, nodes, asked);
  const read = nodesOf(walk, nodes, NO_LOCALS, 'template');
  outletSlots(walk);
  const parts = onlyParts(parser, nodes);
  return { nodes: parts ? inPlace(read) : read, slots: walk.slots, why: null, parts };
}

/**
 * The host's bound properties and listeners, read as the attributes of one element, and the motion
 * those of entering and leaving give it; `locals`, the names read as the values they are given.
 */
export function readHost(
  host: { properties: Record<string, string>; listeners: Record<string, string> },
  tag: string,
  reading: Reading,
  locals: Scope = NO_LOCALS,
): { bound: IrBinding[]; listeners: IrListener[]; motion?: IrMotion } {
  const { parser } = reading.tools;
  const attributes = [
    ...Object.entries(host.properties).map(([name, value]) => `[${name}]=${quoted(value)}`),
    ...Object.entries(host.listeners).map(([name, value]) => `(${name})=${quoted(value)}`),
  ];
  // The host may be a void element or none at all: its attributes are read on a `div`, and a
  // property is still held against the host's own tag.
  const parsed = parser.parseTemplate(`<div ${attributes.join(' ')}></div>`, 'host.html', {});
  const element = parsed.errors?.length ? undefined : parsed.nodes[0];
  const use = { where: 'host', locals };
  if (!(element instanceof parser.TmplAstElement)) {
    reading.parts += 1;
    miss(reading, 'host', attributes.join(' '), { ...use, readBy: 'property' });
    return { bound: [], listeners: [] };
  }
  const walk: Walk = {
    reading,
    parser,
    matchers: NO_MATCHERS,
    slots: [],
    outlets: [],
    fragments: new Map(),
    kept: new Set(),
  };
  const names = element.attributes.map((each) => each.name);
  const read = element.inputs.map((input) => bindingOf(walk, input, tag, names, null, use));
  const heard = element.outputs.map((output) => listenerOf(walk, output, use));
  const motion = motionOf([...read, ...heard]);
  return {
    bound: read.flatMap((one) => ('directive' in one || 'motion' in one ? [] : [one])),
    listeners: heard.flatMap((one) => ('motion' in one ? [] : [one])),
    ...(motion === undefined ? {} : { motion }),
  };
}
