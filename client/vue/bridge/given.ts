// What a React page gives a Vue component, as Vue takes it: props, listeners and slots. The page
// that draws a copy and the page where Vue draws the original both read an example with it.

import { isValidElement } from 'react';
import { type ComponentOptions, camelize, capitalize, isVNode, toHandlerKey } from 'vue';
import { kebab } from '../../../src/shared/values/board.ts';
import type { Values } from '../instance/instance.ts';
import { optionsOf } from '../instance/options.ts';

/** The style properties React takes as plain numbers; to any other number it adds `px`. */
const UNITLESS = new Set(
  (
    'animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth ' +
    'columnCount columns fillOpacity flex flexGrow flexShrink floodOpacity fontWeight gridArea ' +
    'gridColumn gridColumnEnd gridColumnStart gridRow gridRowEnd gridRowStart lineClamp ' +
    'lineHeight opacity order orphans scale stopOpacity strokeDasharray strokeDashoffset ' +
    'strokeMiterlimit strokeOpacity strokeWidth tabSize widows WebkitLineClamp zIndex zoom'
  ).split(' '),
);

/** React's names of the browser's events that hold more than one word. */
const COMPOUND_EVENT =
  /^on(?:(?:Key|Mouse|Drag|Touch|Pointer|GotPointer|LostPointer|Composition|Animation|Transition)[A-Z]|ContextMenu|AuxClick|DoubleClick)/;

function styleOf(style: unknown): Values {
  return Object.fromEntries(
    Object.entries((style ?? {}) as Values).map(([name, value]) => [
      name,
      typeof value === 'number' && !name.startsWith('--') && !UNITLESS.has(name)
        ? `${value}px`
        : value,
    ]),
  );
}

type ReactRef = ((el: unknown) => unknown) | { current: unknown };

/** A ref of React as one of Vue: it gets the element, of a component its root. */
function refOf(ref: ReactRef | null | undefined): ((held: unknown) => void) | null | undefined {
  if (!ref) return ref;
  return (held) => {
    const el = (held as { $el?: unknown } | null)?.$el ?? held;
    if (typeof ref === 'function') ref(el);
    else ref.current = el;
  };
}

/** `onMouseEnter` as `onMouseenter`: Vue takes the event's name from it letter by letter. */
function eventOf(name: string): string {
  const [, event = '', capture = ''] = /^on(.+?)((?<!Pointer)Capture)?$/.exec(name) ?? [];
  const own = event === 'DoubleClick' ? 'dblclick' : event.toLowerCase();
  return `on${capitalize(own)}${capture}`;
}

/** What every element of React takes, in Vue's name and form; any other name as it is. */
export function passedOn(name: string, value: unknown): [string, unknown] {
  if (name === 'className') return ['class', value];
  if (name === 'htmlFor') return ['for', value];
  if (name === 'style') return ['style', styleOf(value)];
  if (name === 'ref') return ['ref', refOf(value as ReactRef | null | undefined)];
  return [COMPOUND_EVENT.test(name) ? eventOf(name) : name, value];
}

/** `onUpdate:modelValue` as `onUpdateModelValue`. */
const reactName = (name: string): string =>
  name.replace(/:(.)/g, (_, letter: string) => letter.toUpperCase());

const NAMES = new WeakMap<ComponentOptions, Map<string, string>>();

/** The React name of each declared prop and event, to the name Vue has for it. */
function namesOf(type: ComponentOptions): Map<string, string> {
  const known = NAMES.get(type);
  if (known) return known;
  const { props, emits } = optionsOf(type);
  const own = [...[...emits].map((event) => toHandlerKey(camelize(event))), ...Object.keys(props)];
  const names = new Map(own.map((name) => [reactName(name), name]));
  NAMES.set(type, names);
  return names;
}

const isElement = (value: unknown): boolean => isValidElement(value) || isVNode(value);

/** Whether a value under a name the component does not declare is content. */
function isContent(name: string, value: unknown): boolean {
  if (typeof value === 'function') return name !== 'ref' && !/^on[A-Z]/.test(name);
  return isElement(value) || (Array.isArray(value) && value.some(isElement));
}

export function givenOf(
  type: ComponentOptions,
  props: Values,
  node: (child: unknown) => unknown,
): { props: Values; slots: Record<string, (scope?: unknown) => unknown> } {
  const names = namesOf(type);
  const out: Values = {};
  const slots: Record<string, (scope?: unknown) => unknown> = {};
  const fill = (name: string, value: unknown): void => {
    slots[name] = (scope) =>
      node(typeof value === 'function' ? (value as (scope: unknown) => unknown)(scope) : value);
  };
  for (const [name, value] of Object.entries(props)) {
    const declared = names.get(name);
    if (name === 'children') {
      if (value !== undefined) fill('default', value);
    } else if (declared === undefined ? isContent(name, value) : isElement(value)) {
      fill(name, value);
      fill(kebab(name), value);
    } else {
      const [passed, kept] = passedOn(name, value);
      out[declared ?? passed] = kept;
    }
  }
  return { props: out, slots };
}
