// Native listeners on a host element, as Vue adds them.
// The invoker and the reading of a name are adapted from Vue's runtime-dom (MIT, (c) 2018-present
// Yuxi (Evan) You and Vue contributors).
import type { Values } from '../instance/instance.ts';

/** A prop Vue takes for a listener: `on`, then anything but a small letter. */
export const isListener = (name: string): boolean => /^on[^a-z]/.test(name);

/** An element's own handler, `onclick`: a function is set on it as a property, text as an attribute. */
export const isHandler = (name: string): boolean => /^on[a-z]/.test(name);

const MODIFIER = /(Once|Passive|Capture)$/;
const MODIFIER_ALONE = /^on:?(?:Once|Passive|Capture)$/;

function parse(name: string): { event: string; options: AddEventListenerOptions } {
  let rest = name;
  const options: AddEventListenerOptions = {};
  for (let found = MODIFIER.exec(rest); found && !MODIFIER_ALONE.test(rest); ) {
    rest = rest.slice(0, -found[0].length);
    options[found[0].toLowerCase() as 'once' | 'passive' | 'capture'] = true;
    found = MODIFIER.exec(rest);
  }
  const event =
    rest[2] === ':'
      ? rest.slice(3)
      : rest
          .slice(2)
          .replace(/\B([A-Z])/g, (letter) => `-${letter}`)
          .toLowerCase();
  return { event, options };
}

type Invoker = ((event: Event) => void) & { value: unknown };

const invokers = new WeakMap<Element, Map<string, Invoker>>();

function invokerOf(value: unknown): Invoker {
  const attached = Date.now();
  const invoker: Invoker = Object.assign(
    (event: Event & { _vts?: number }) => {
      // The first listener stamps an event; one attached after that does not hear it.
      if (event._vts === undefined) event._vts = Date.now();
      else if (event._vts <= attached) return;
      let stopped = false;
      const stop = event.stopImmediatePropagation;
      event.stopImmediatePropagation = () => {
        stopped = true;
        stop.call(event);
      };
      for (const handler of [invoker.value].flat()) {
        if (stopped) break;
        if (typeof handler === 'function') handler(event);
      }
    },
    { value },
  );
  return invoker;
}

export function patchListeners(el: Element, now: Values | null, before: Values | null): void {
  const held = invokers.get(el) ?? new Map<string, Invoker>();
  invokers.set(el, held);
  for (const name of Object.keys({ ...before, ...now })) {
    if (!isListener(name) || name.startsWith('onVnode')) continue;
    const value = now?.[name];
    const invoker = held.get(name);
    if (invoker && value) {
      invoker.value = value;
    } else if (value) {
      const { event, options } = parse(name);
      const made = invokerOf(value);
      held.set(name, made);
      el.addEventListener(event, made, options);
    } else if (invoker) {
      const { event, options } = parse(name);
      held.delete(name);
      el.removeEventListener(event, invoker, options);
    }
  }
}
