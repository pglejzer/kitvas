// The text of `components/compiled.ts`: the few helpers every compiled view reads. They hold the
// source's own rules for a bound class, attribute, property, style and text, and for how an element
// enters and leaves, so a view is only the source's elements.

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

/** What a handler of entering or leaving is given: the element, and a function that ends the motion. */
type MotionHandler = (event: { target: Element; animationComplete: () => void }) => void;

/** The longest a motion is waited for. */
const MOTION_LIMIT = 4000;

/** The elements whose entering has started: a ref called again on each drawing starts it once. */
const entered = new WeakSet<Element>();

/** The class names a bound value gives: a text of names, a list, or an object of names, each there while its value holds. */
const classNames = (value: unknown): string[] => {
  if (typeof value === 'string') return value.split(/\\s+/).filter(Boolean);
  if (Array.isArray(value)) return value.flatMap(classNames);
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([names, there]) => (there ? classNames(names) : []));
};

/** The longest animation or transition the element's sheets give it now, its delay in, in milliseconds. */
function motionLength(node: Element): number {
  const style = getComputedStyle(node);
  return Math.max(
    ...['animation', 'transition'].map((kind) => {
      const times = (name: string): number[] =>
        style.getPropertyValue(\`\${kind}-\${name}\`).split(',').map((one) => (Number.parseFloat(one) || 0) * 1000);
      const delays = times('delay');
      return Math.max(...times('duration').map((one, at) => (one === 0 ? 0 : one + (delays[at % delays.length] ?? 0))));
    }),
  );
}

/**
 * Runs \`done\` once the element's motion is over: at the end of an animation or a transition of its
 * own when none of its own still runs; at the next frame when its sheets give it none, else once the
 * longest they give it could have run, as code may start it some frames later; at MOTION_LIMIT at the
 * latest.
 */
function afterMotion(node: Element, done: () => void): void {
  const heard = new AbortController();
  const end = (): void => {
    heard.abort();
    done();
  };
  const settled = (): void => {
    if (!node.getAnimations().some((one) => one.playState === 'running')) end();
  };
  for (const name of ['animationend', 'transitionend'])
    node.addEventListener(
      name,
      (event) => {
        if (event.target === node) settled();
      },
      { signal: heard.signal },
    );
  requestAnimationFrame(() => {
    const length = motionLength(node);
    // In a frame: the page tells of an animation's end before it, late as a busy page may be.
    if (length > 0) setTimeout(() => requestAnimationFrame(settled), length + 50);
    else settled();
  });
  setTimeout(end, MOTION_LIMIT);
}

/**
 * An element leaves: with its leaving classes until its motion is over, or until its handler ends it,
 * whichever comes first where it has both.
 */
function leave(node: Element, { leave: classes, onLeave }: { leave?: unknown; onLeave?: MotionHandler }): void {
  const gone = (): void => node.remove();
  const names = classNames(classes);
  node.classList.add(...names);
  if (onLeave !== undefined) {
    node.addEventListener('animationend', gone, { once: true });
    setTimeout(gone, MOTION_LIMIT);
    onLeave({ target: node, animationComplete: gone });
  }
  if (names.length > 0) afterMotion(node, gone);
  else if (onLeave === undefined) gone();
}

/**
 * The ref of an element that enters and leaves with a motion, handing the element on to \`ref\`. Made,
 * it holds its entering classes until its motion is over, and its handler of entering is called: both
 * from the frame it is first painted in, once the hooks of all that was drawn with it have run, so
 * what measures itself in one has its own size, not the one its motion begins with. Once React takes
 * it off the page, it is put back where it stood, if that still stands, and leaves.
 */
export function moving(
  motion: { enter?: unknown; leave?: unknown; onEnter?: MotionHandler; onLeave?: MotionHandler },
  ref: unknown,
): (node: Element | null) => void {
  let at: Element | null = null;
  return (node) => {
    if (typeof ref === 'function') (ref as (node: Element | null) => void)(node);
    else if (typeof ref === 'object' && ref !== null) Reflect.set(ref, 'current', node);
    if (node !== null) {
      at = node;
      if (entered.has(node)) return;
      entered.add(node);
      requestAnimationFrame(() => {
        if (!node.isConnected) return;
        motion.onEnter?.({ target: node, animationComplete: () => undefined });
        const names = classNames(motion.enter);
        node.classList.add(...names);
        if (names.length > 0) afterMotion(node, () => node.classList.remove(...names));
      });
      return;
    }
    // A ref made anew on each drawing is let go each time too: only one off the page leaves.
    const left = at;
    const parent = left?.parentNode;
    if (left === null || !parent || (motion.leave === undefined && motion.onLeave === undefined)) return;
    const after: ChildNode[] = [];
    for (let next = left.nextSibling; next !== null; next = next.nextSibling) after.push(next);
    queueMicrotask(() => {
      if (left.isConnected || !parent.isConnected) return;
      parent.insertBefore(left, after.find((one) => one.parentNode === parent) ?? null);
      // The page works its styles out as it stood, so a class that moves it now starts a transition.
      left.getBoundingClientRect();
      leave(left, motion);
    });
  };
}

/** Another component of the kit, with the values the source binds on it. */
export function part<P>(component: (props: P) => ReactNode, given: Record<string, unknown>, ...children: ReactNode[]): ReactElement {
  return createElement(component as ElementType, given, ...children);
}

export function frag(key: number | null, ...children: ReactNode[]): ReactElement {
  return createElement(Fragment, key === null ? null : { key }, ...children);
}

/**
 * The class names that hold. What a whole class is bound to is a text, a list of names, or an
 * object of names, each there while its value holds.
 */
export function cx(...parts: unknown[]): string {
  return classNames(parts).join(' ');
}

/** A class bound to a value: there while the value holds. */
export const when = (value: unknown, name: string): string => (value ? name : '');

/** The attributes that are on by being there: in a page any text switches one on, \`false\` too. */
const SWITCHES = new Set(['disabled', 'checked', 'readOnly', 'required', 'multiple', 'selected', 'hidden', 'inert', 'open', 'autoFocus', 'noValidate']);

/**
 * Bound attributes: null and undefined leave the attribute out, anything else is its text. The text
 * of a \`style\` is given as React takes a style: an object of its declarations.
 */
export function attrs(bound: Record<string, unknown>): Record<string, string | boolean | CSSProperties> {
  const out: Record<string, string | boolean | CSSProperties> = {};
  for (const [name, value] of Object.entries(bound))
    if (value !== null && value !== undefined) out[name] = name === 'style' ? styles({ '': value }) : SWITCHES.has(name) ? true : String(value);
  return out;
}

/** The names the source's own table gives a bound property. */
const PROPERTY: Record<string, string> = { for: 'htmlFor', class: 'className', readonly: 'readOnly', tabindex: 'tabIndex' };

/**
 * The text of the attribute a fresh element of \`tag\` holds once its property \`name\` is set to
 * \`value\`: none where the element refuses the value (a field's size of 0).
 */
function attributeAfter(tag: string, name: string, value: unknown): string | undefined {
  const made = document.createElement(tag);
  try {
    Reflect.set(made, name, value);
  } catch {
    return undefined;
  }
  return made.attributes[0]?.value;
}

/**
 * Bound properties of the element; \`ariaLabel\` is the attribute \`aria-label\`. A name the element
 * does not have is an input of a directive on it, which draws nothing here. \`false\` where a fresh
 * element holds \`false\` already changes nothing and is left out, but for the switches React sets
 * itself: React writes any other name as an attribute, and refuses a boolean there. A bound \`checked\`
 * or \`value\` comes with an empty \`onChange\`; a \`value\` that holds nothing is the empty text, a
 * \`checked\` that holds nothing is \`false\`. A bound \`innerHTML\` is the element's markup.
 */
export function props(tag: string, bound: Record<string, unknown>): Record<string, unknown> {
  const element = document.createElement(tag);
  const out: Record<string, unknown> = {};
  for (const [given, bare] of Object.entries(bound)) {
    const name = PROPERTY[given] ?? given;
    // A bound value that holds nothing is the empty text, and a bound checked is off, as the page
    // writes null: the field stays controlled when the value comes later. The source sets any other
    // one too, and the element keeps the attribute it turns it into (the text \`undefined\`, a tab
    // order of 0), or none. A number that is not one (NaN) is turned into the property's default as
    // well: a tab order of 0.
    const holdsNothing = bare === null || bare === undefined || (typeof bare === 'number' && Number.isNaN(bare));
    const value = !holdsNothing ? bare : given === 'value' ? '' : given === 'checked' ? false : attributeAfter(tag, name, bare);
    if (value === undefined) continue;
    const unchanged = value === false && !SWITCHES.has(name) && Reflect.get(element, name) === false;
    if (/^aria[A-Z]/.test(name)) out[\`aria-\${name.slice(4).toLowerCase()}\`] = value;
    else if (name === 'innerHTML') out.dangerouslySetInnerHTML = { __html: String(value) };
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

/**
 * A handler of the source's own element, then the one the person gives that element for the same
 * event (\`rest\`), as the page calls two listeners of one element: never the second once the first
 * stops the event there, which React's event has no method for.
 */
export const thenGiven = (rest: object, name: string, own: (event: unknown) => void) => (event: unknown): void => {
  let stopped = false;
  const stopImmediatePropagation = (): void => {
    stopped = true;
    send(event, 'stopPropagation');
  };
  Object.assign(event as object, { stopImmediatePropagation });
  own(event);
  if (!stopped) call(get(rest, name), event);
};

/** The keys a filter calls by another name than the page does, and one it has two names for. */
const KEYS: Record<string, string> = { ' ': 'space', '.': 'dot', esc: 'escape' };

/** The keys held with another, each by its name in a filter, with the event's own mark of it. */
const HELD = { alt: 'altKey', control: 'ctrlKey', meta: 'metaKey', shift: 'shiftKey' };

/**
 * Whether a press is of the keys a listener names after its event (\`enter\`, \`shift.tab\`): its last
 * name is the key, or the key's place on the keyboard after \`code\`; the names before it are the keys
 * held then, and no other is.
 */
export function keyed(event: unknown, filter: string): boolean {
  const names = filter.toLowerCase().split('.');
  const key = (name: string): string => KEYS[name] ?? name;
  const asked = key(names.pop() ?? '');
  const pressed = key(text(get(event, names.includes('code') ? 'code' : 'key')).toLowerCase());
  return pressed === asked && Object.entries(HELD).every(([name, mark]) => name === pressed || get(event, mark) === names.includes(name));
}

/**
 * An object or a list a template writes, made anew at each drawing: a class it is given to takes
 * one that holds the same parts as the one it has (the class runtime's \`giveInputs\`).
 */
export const written = <T extends object>(value: T): T => Object.defineProperty(value, Symbol.for('written'), { value: true });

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
