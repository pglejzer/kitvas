// What a view reads of its copy's carried class, as the class runtime (`runtime.ts`) answers it:
// each member the instance answers, or what the package's own render measured where the instance
// cannot, and a value of carried code shielded so a function of it that throws gives undefined; what
// a name the template gives reads is the element or the instance itself; and what a listener of the
// view writes, set on the instance.
// Part of the runtime's one script: `checked`, `lost`, `changed`, `guarded`, `kept`,
// `referenced` and `SIGNAL` are the runtime's.

/** The answers' part of the class runtime's script. */
export const ANSWERS = `/** A class is made, never called: it is handed on as it is. */
const isClass = (value) => Object.getOwnPropertyDescriptor(value, 'prototype')?.writable === false;

/** A value of carried code as the view may use it: a function of it that throws gives undefined. */
function shielded(value) {
  if (typeof value === 'function' && !isClass(value))
    return (...args) => {
      try {
        return value(...args);
      } catch {
        return undefined;
      }
    };
  if (value === null || typeof value !== 'object') return value;
  const kind = Object.getPrototypeOf(value);
  if (kind === Object.prototype || kind === Array.prototype || kind === null) return value;
  if (!shields.has(value)) shields.set(value, shieldOf(value));
  return shields.get(value);
}

/** The shield of each object, one for good: what is handed it at each drawing is handed the same. */
const shields = new WeakMap();
const shieldOf = (value) =>
  new Proxy(value, {
    get(target, key) {
      const member = Reflect.get(target, key);
      const own = Object.getOwnPropertyDescriptor(target, key);
      if (typeof member !== 'function' || isClass(member) || (own !== undefined && !own.configurable && own.writable === false)) return member;
      return (...args) => {
        try {
          return member.apply(target, args);
        } catch {
          return undefined;
        }
      };
    },
  });

/** A member read: a signal's value, a method bound to its instance, or the value it holds. */
function valueOf(instance, name) {
  const member = instance[name];
  if (typeof member !== 'function') return member;
  return SIGNAL in member ? member() : member.bind(instance);
}

/**
 * A member the instance holds nothing in, which the run saw holding a value, was set by code outside
 * the class (the one that opens it, a parent, a service), which the copy does not run: the value the
 * run measured stands for it. Never for an input the copy was given: nothing there is what the class
 * was given, or cleared.
 */
const orMeasured = (own, measured, given) => (own === undefined && !given ? measured : own);

/**
 * Each member of fallback as the instance answers it, or as fallback holds it (what the package's
 * render measured) when the instance did not start, its code threw, it read a lost member, or it
 * holds nothing there (orMeasured). A call from the page (not a render) draws the copies again.
 */
export function carry(instance, fallback) {
  if (instance === null) return fallback;
  const { last } = kept.get(instance);
  const answers = {};
  for (const [name, measured] of Object.entries(fallback)) {
    answers[name] =
      typeof measured === 'function'
        ? (...args) => {
            const got = checked(
              () => {
                const member = instance[name];
                if (typeof member !== 'function') throw lost();
                return member.apply(instance, args);
              },
              () => measured(...args),
            );
            changed();
            return shielded(got);
          }
        : // What a name the template gives reads is the element or the instance itself, as in a
          // loop (named): the same at each drawing, so what is bound to it is not told again.
          (referenced(instance, name, 0) ??
          orMeasured(shielded(checked(() => valueOf(instance, name), () => measured)), measured, name in last));
  }
  return answers;
}

/**
 * A member of the instance set from the page (a listener of the view writes it): its setter runs
 * where it has one, and the copies draw again. Nothing is set where the instance did not start.
 */
export function write(instance, name, value) {
  if (instance === null) return;
  guarded(() => {
    instance[name] = value;
  });
  changed();
}`;
