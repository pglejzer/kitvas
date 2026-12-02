// The names the back end gives: a prop's and an event's React name, an attribute's React spelling,
// and the open members and the look's props a component reads. One place, so the view, the
// examples and the originals agree.

import type { IrComponent, IrExpr, IrNode } from '../ir.ts';

/** The IR component of a name a template draws; a component's name in the kit is its IR name. */
export type Catalog = { component(name: string): IrComponent | undefined };

/** Words a prop cannot be as a local name: the language's, its modifiers, and the view's own. */
const RESERVED = new Set(
  [
    'class for default new switch case if else return function var let const this true false null',
    'void typeof delete in of with yield import export enum interface type as async await static',
    'readonly public private protected package tag children className rest self given',
  ]
    .join(' ')
    .split(' '),
);

/** The React prop of each input, by its class member: the member's name without its underscores. */
export function propNames(component: IrComponent): Map<string, string> {
  const names = new Map<string, string>();
  const taken = new Set<string>();
  for (const prop of component.props) {
    const bare = prop.name.replace(/^_+/, '');
    const name = bare === '' || RESERVED.has(bare) || taken.has(bare) ? `${prop.name}Value` : bare;
    taken.add(name);
    names.set(prop.name, name);
  }
  return names;
}

/** `item-change` is `itemChange`; `separators` are the characters a word starts after. */
const camel = (text: string, separators: RegExp): string =>
  text.replace(separators, (_all, letter: string) => letter.toUpperCase());

/** `selectionChange` is `onSelectionChange`. */
export const eventName = (source: string): string =>
  `on${source.charAt(0).toUpperCase()}${camel(source.slice(1), /[-.:](\w)/g)}`;

/** The identifier a named slot is as a prop. */
export const slotProp = (name: string): string => (RESERVED.has(name) ? `${name}Slot` : name);

const SVG = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'ellipse',
  'defs',
  'use',
  'text',
  'mask',
  'clipPath',
  'linearGradient',
  'stop',
]);
const HTML: Record<string, string> = {
  tabindex: 'tabIndex',
  for: 'htmlFor',
  readonly: 'readOnly',
  maxlength: 'maxLength',
  minlength: 'minLength',
  autocomplete: 'autoComplete',
  autofocus: 'autoFocus',
  colspan: 'colSpan',
  rowspan: 'rowSpan',
  spellcheck: 'spellCheck',
  novalidate: 'noValidate',
  contenteditable: 'contentEditable',
};

/** An attribute's name as React takes it on that tag. */
export function reactAttribute(tag: string, name: string): string {
  if (name.startsWith('aria-') || name.startsWith('data-')) return name;
  const lower = name.toLowerCase();
  if (HTML[lower] !== undefined) return HTML[lower];
  if (SVG.has(tag)) return camel(name, /[-:](\w)/g);
  return lower;
}

const EVENTS: Record<string, string> = {
  click: 'onClick',
  dblclick: 'onDoubleClick',
  keydown: 'onKeyDown',
  keyup: 'onKeyUp',
  focus: 'onFocus',
  blur: 'onBlur',
  focusin: 'onFocus',
  focusout: 'onBlur',
  input: 'onInput',
  change: 'onChange',
  mousedown: 'onMouseDown',
  mouseup: 'onMouseUp',
  mouseenter: 'onMouseEnter',
  mouseleave: 'onMouseLeave',
  mousemove: 'onMouseMove',
  pointerdown: 'onPointerDown',
  pointerup: 'onPointerUp',
  touchstart: 'onTouchStart',
  animationstart: 'onAnimationStart',
  animationend: 'onAnimationEnd',
  transitionend: 'onTransitionEnd',
  scroll: 'onScroll',
  submit: 'onSubmit',
  paste: 'onPaste',
  contextmenu: 'onContextMenu',
};

/** The React handler of a DOM event; null for one React has no prop for (a key filter, a window). */
export const reactEvent = (event: string): string | null => EVENTS[event] ?? null;

/** The lists of nodes a node holds. */
export function childLists(node: IrNode): IrNode[][] {
  if (node.kind === 'element' || node.kind === 'component' || node.kind === 'fragment')
    return [node.children];
  if (node.kind === 'if') return node.branches.map((branch) => branch.children);
  if (node.kind === 'switch') return node.cases.map((one) => one.children);
  if (node.kind === 'for') return [node.children, node.empty];
  if (node.kind === 'slot') return [node.fallback];
  return [];
}

/** Every expression of a component with how it is read: `look` is false inside a listener. */
export function expressions(component: IrComponent): { expr: IrExpr; look: boolean }[] {
  const found: { expr: IrExpr; look: boolean }[] = [];
  const bound = (item: { bound: { value: IrExpr }[]; listeners: { handler: IrExpr }[] }): void => {
    for (const binding of item.bound) found.push({ expr: binding.value, look: true });
    for (const listener of item.listeners) found.push({ expr: listener.handler, look: false });
  };
  const walk = (nodes: IrNode[]): void => {
    for (const node of nodes) {
      if (node.kind === 'element' || node.kind === 'component') {
        bound(node);
        walk(node.children);
      } else if (node.kind === 'value') found.push({ expr: node.expr, look: true });
      else if (node.kind === 'if')
        for (const branch of node.branches) {
          if (branch.test !== null) found.push({ expr: branch.test, look: true });
          walk(branch.children);
        }
      else if (node.kind === 'switch') {
        found.push({ expr: node.on, look: true });
        for (const one of node.cases) {
          if (one.test !== null) found.push({ expr: one.test, look: true });
          walk(one.children);
        }
      } else if (node.kind === 'for') {
        found.push({ expr: node.of, look: true });
        walk([...node.children, ...node.empty]);
      } else if (node.kind === 'slot') walk(node.fallback);
      else if (node.kind === 'fragment') walk(node.children);
    }
  };
  bound(component.host);
  walk(component.template);
  return found;
}

/** Calls `visit` on an expression and on every expression inside it. */
export function each(expr: IrExpr, visit: (expr: IrExpr) => void): void {
  visit(expr);
  if (expr.kind === 'member') each(expr.object, visit);
  else if (expr.kind === 'call') {
    each(expr.callee, visit);
    for (const arg of expr.args) each(arg, visit);
  } else if (expr.kind === 'unary') each(expr.arg, visit);
  else if (expr.kind === 'binary') {
    each(expr.left, visit);
    each(expr.right, visit);
  } else if (expr.kind === 'conditional') {
    each(expr.test, visit);
    each(expr.yes, visit);
    each(expr.no, visit);
  }
}

export type OpenMember = { called: boolean; rest?: string | number | boolean | null };

/** A name that can stand as a member of an object. */
export const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/**
 * The open members a view reads, with whether one is called and, for a state, its value at rest.
 * A name that is no identifier is no member.
 */
export function openMembers(component: IrComponent): Map<string, OpenMember> {
  const members = new Map<string, OpenMember>();
  for (const { expr } of expressions(component))
    each(expr, (inner) => {
      const read = inner.kind === 'call' ? inner.callee : inner;
      if (read.kind !== 'read' || read.from !== 'open' || !IDENTIFIER.test(read.name)) return;
      const known = members.get(read.name);
      const called = (known?.called ?? false) || inner.kind === 'call';
      members.set(read.name, read.rest === undefined ? { called } : { called, rest: read.rest });
    });
  return members;
}

/** For each prop a look expression reads: the string values it is compared with. */
export function lookProps(component: IrComponent): Map<string, Set<string>> {
  const read = new Map<string, Set<string>>();
  for (const { expr, look } of expressions(component)) {
    if (!look) continue;
    each(expr, (inner) => {
      if (inner.kind === 'read' && inner.from === 'prop' && !read.has(inner.name))
        read.set(inner.name, new Set());
      if (inner.kind !== 'binary' || !['===', '==', '!==', '!='].includes(inner.op)) return;
      for (const [one, other] of [
        [inner.left, inner.right],
        [inner.right, inner.left],
      ] as const)
        if (
          one.kind === 'read' &&
          one.from === 'prop' &&
          other.kind === 'literal' &&
          typeof other.value === 'string'
        ) {
          const values = read.get(one.name) ?? new Set<string>();
          values.add(other.value);
          read.set(one.name, values);
        }
    });
  }
  return read;
}
