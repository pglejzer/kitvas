// The text of `components/compiled.ts`: the few helpers every compiled view reads. They hold the
// source's own rules for a bound class, attribute, property, style and text, so a view is only the
// source's elements.

// The file's imports are strings of their own: a line of this file that starts with `import` is
// read as this file's import by the guard that keeps src/compile free of packages.
const HEAD = [
  '// Written by the compiler on every run; do not edit.',
  "import { Children, Fragment, createElement, isValidElement, useLayoutEffect, useRef, useState } from 'react';",
  "import type { CSSProperties, ElementType, ReactElement, ReactNode } from 'react';",
  "import { createPortal } from 'react-dom';",
];

/** The shared helpers' file, written once into each compiled kit. */
export const RUNTIME = `${HEAD.join('\n')}

/** The tags that hold nothing: what the source puts inside one is not drawn. */
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

/**
 * An element by its tag, a custom one too. A textarea's text is its first value, and an element the
 * person types in holds what React draws in it.
 */
export function el(tag: string, given: Record<string, unknown> | null, ...children: ReactNode[]): ReactElement {
  if (VOID.has(tag)) return createElement(tag, given);
  if (tag === 'textarea') return createElement(tag, { ...given, defaultValue: children.map(text).join('') });
  return createElement(tag, given?.contentEditable ? { ...given, suppressContentEditableWarning: true } : given, ...children);
}

/**
 * An element HTML moves out of the table part it stands in (\`refused\`). React draws only a template
 * there, and the element stands beside it, made here, with what React draws inside it: React owns
 * only that inside, so a later render or an unmount never meets a node moved under it.
 */
export function beside(refused: boolean, tag: string, given: Record<string, unknown> | null, ...children: ReactNode[]): ReactElement {
  return refused ? createElement(Beside, { tag, given }, ...children) : el(tag, given, ...children);
}

/** The attribute each of React's names of one is. */
const ATTRIBUTE: Record<string, string> = { className: 'class', htmlFor: 'for' };

function Beside({ tag, given, children }: { tag: string; given: Record<string, unknown> | null; children?: ReactNode }): ReactElement {
  const anchor = useRef<HTMLTemplateElement>(null);
  const [made, setMade] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const at = anchor.current;
    if (at === null) return undefined;
    const element = at.ownerDocument.createElement(tag);
    setMade(element);
    return () => element.remove();
  }, [tag]);
  // On each render: beside the template, with the attributes of this render only.
  useLayoutEffect(() => {
    const at = anchor.current;
    if (made === null || at === null) return;
    if (made.nextSibling !== at) at.before(made);
    for (const name of made.getAttributeNames()) made.removeAttribute(name);
    for (const [name, value] of Object.entries(given ?? {})) {
      if (name === 'style' && typeof value === 'object' && value !== null) {
        for (const [key, one] of Object.entries(value))
          made.style.setProperty(key.startsWith('--') ? key : key.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase()), String(one));
      } else if (value !== null && value !== undefined && value !== false && typeof value !== 'function')
        made.setAttribute(ATTRIBUTE[name] ?? name, value === true ? '' : String(value));
    }
  });
  return frag(null, createElement('template', { ref: anchor }), made === null ? null : createPortal(children, made));
}

/** Another component of the kit, with the values the source binds on it. */
export function part<P>(component: (props: P) => ReactNode, given: Record<string, unknown>, ...children: ReactNode[]): ReactElement {
  return createElement(component as ElementType, given, ...children);
}

export function frag(key: number | null, ...children: ReactNode[]): ReactElement {
  return createElement(Fragment, key === null ? null : { key }, ...children);
}

/** The class names that hold. */
export function cx(...parts: unknown[]): string {
  return parts.filter((one): one is string => typeof one === 'string' && one !== '').join(' ');
}

/** A class bound to a value: there while the value holds. */
export const when = (value: unknown, name: string): string => (value ? name : '');

/** The attributes that are on by being there: in a page any text switches one on, \`false\` too. */
const SWITCHES = new Set(['disabled', 'checked', 'readOnly', 'required', 'multiple', 'selected', 'hidden', 'inert', 'open', 'autoFocus', 'noValidate']);

/** Bound attributes: null and undefined leave the attribute out, anything else is its text. */
export function attrs(bound: Record<string, unknown>): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const [name, value] of Object.entries(bound))
    if (value !== null && value !== undefined) out[name] = SWITCHES.has(name) ? true : String(value);
  return out;
}

/** The names the source's own table gives a bound property. */
const PROPERTY: Record<string, string> = { for: 'htmlFor', class: 'className', readonly: 'readOnly', tabindex: 'tabIndex' };

/** The text of the attribute a fresh element of \`tag\` holds once its property \`name\` is set to \`value\`. */
function attributeAfter(tag: string, name: string, value: unknown): string | undefined {
  const made = document.createElement(tag);
  Reflect.set(made, name, value);
  return made.attributes[0]?.value;
}

/**
 * Bound properties of the element; \`ariaLabel\` is the attribute \`aria-label\`. A name the element
 * does not have is an input of a directive on it, which draws nothing here. \`false\` where a fresh
 * element holds \`false\` already changes nothing and is left out, but for the switches React sets
 * itself: React writes any other name as an attribute, and refuses a boolean there. A bound \`checked\`
 * or \`value\` comes with an empty \`onChange\`; a \`value\` that holds nothing is the empty text.
 */
export function props(tag: string, bound: Record<string, unknown>): Record<string, unknown> {
  const element = document.createElement(tag);
  const out: Record<string, unknown> = {};
  for (const [given, bare] of Object.entries(bound)) {
    const name = PROPERTY[given] ?? given;
    // A bound value that holds nothing is the empty text, as the page writes null: the field stays
    // controlled when the value comes later. The source sets any other one too, and the element
    // keeps the attribute it turns it into (the text \`undefined\`, a tab order of 0), or none.
    const value = bare !== null && bare !== undefined ? bare : given === 'value' ? '' : attributeAfter(tag, name, bare);
    if (value === undefined) continue;
    const unchanged = value === false && !SWITCHES.has(name) && Reflect.get(element, name) === false;
    if (/^aria[A-Z]/.test(name)) out[\`aria-\${name.slice(4).toLowerCase()}\`] = value;
    else if (name in element && !unchanged) out[name] = value;
  }
  // A field whose state is bound has its change heard elsewhere: a handler of the view's own, spread
  // after this, replaces the empty one that keeps React from calling the field read-only.
  if ('checked' in out || 'value' in out) out.onChange = () => undefined;
  return out;
}

/**
 * Bound styles, by their CSS names. The empty name binds the whole style: an object of properties,
 * or the text of declarations.
 */
export function styles(bound: Record<string, unknown>): CSSProperties {
  const out: Record<string, string> = {};
  const set = (name: string, value: unknown): void => {
    if (value !== null && value !== undefined)
      out[name.startsWith('--') ? name : name.replace(/-(\\w)/g, (_all, letter: string) => letter.toUpperCase())] = String(value);
  };
  for (const [name, value] of Object.entries(bound)) {
    if (name !== '') set(name, value);
    else if (typeof value === 'string')
      for (const one of value.split(';')) {
        const at = one.indexOf(':');
        if (at > 0) set(one.slice(0, at).trim(), one.slice(at + 1).trim());
      }
    else if (typeof value === 'object' && value !== null) for (const [key, one] of Object.entries(value)) set(key, one);
  }
  return out as CSSProperties;
}

/**
 * What an outlet holds, drawn: an object the class built that names a class of \`copies\` (each with
 * its copy) draws that copy; any other one that is no node draws nothing.
 */
export function held(value: unknown, copies: readonly (readonly [unknown, ElementType])[] = []): ReactNode {
  if (typeof value === 'function') return null;
  if (typeof value !== 'object' || value === null || Array.isArray(value) || isValidElement(value)) return value as ReactNode;
  const named = Object.values(value);
  const copy = copies.find(([made]) => named.includes(made));
  return copy === undefined ? null : createElement(copy[1]);
}

/** A value written into text: null and undefined are nothing. */
export const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

export const get = (object: unknown, name: unknown): unknown =>
  object === null || object === undefined ? undefined : (object as Record<string, unknown>)[name as string];

export const call = (fn: unknown, ...args: unknown[]): unknown =>
  typeof fn === 'function' ? (fn as (...given: unknown[]) => unknown)(...args) : undefined;

/** A method called on its receiver; undefined when the receiver has no such method. */
export const send = (object: unknown, name: string, ...args: unknown[]): unknown => {
  const method = get(object, name);
  return typeof method === 'function' ? (method as (...given: unknown[]) => unknown).apply(object, args) : undefined;
};

export const list = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : value === null || value === undefined ? [] : Array.from(value as Iterable<unknown>);

/** The props of each child that is an element of \`type\`: the parts a parent's code finds in it. */
export const partsIn = (children: ReactNode, type: unknown): Record<string, unknown>[] =>
  Children.toArray(children).flatMap((child) => (isValidElement(child) && child.type === type ? [child.props as Record<string, unknown>] : []));

export const add = (a: unknown, b: unknown): unknown => (a as string) + (b as string);

/** The source's loose comparison: null and undefined are the same, a number and its text too. */
export const loose = (a: unknown, b: unknown): boolean =>
  a === b ||
  ((a === null || a === undefined) && (b === null || b === undefined)) ||
  ((typeof a === 'number' || typeof b === 'number') && a !== null && b !== null && a !== undefined && b !== undefined && Number(a) === Number(b));

export function math(op: string, a: unknown, b: unknown): unknown {
  const x = a as number;
  const y = b as number;
  if (op === '-') return x - y;
  if (op === '*') return x * y;
  if (op === '/') return x / y;
  if (op === '%') return x % y;
  if (op === '<') return x < y;
  if (op === '>') return x > y;
  if (op === '<=') return x <= y;
  if (op === '>=') return x >= y;
  return undefined;
}
`;
