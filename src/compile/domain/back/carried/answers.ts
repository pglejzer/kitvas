// What a view reads of its copy's carried class, as the class runtime (`runtime.ts`) answers it:
// each member the instance answers, or what the package's own render measured where the instance
// cannot, and a value of carried code shielded so a function of it that throws gives undefined; what
// a name the template gives reads is the element or the instance itself; and what a listener of the
// view writes, set on the instance, or sends, sent by the instance's output.
// Part of the runtime's one script: `checked`, `lost`, `changed`, `guarded`, `kept`,
// `referenced`, `Emitter` and `SIGNAL` are the runtime's.

/** The answers' part of the class runtime's script. */
export const ANSWERS = `/** A class is made, never called. */
const isClass = (value) => Object.getOwnPropertyDescriptor(value, 'prototype')?.writable === false;
/** What is handed on as it is: a class, and a signal, read and set by its own members. */
const isWhole = (value) => isClass(value) || isSignal(value);

/** A value of carried code as the view may use it: a function of it that throws gives undefined. */
function shielded(value) {
  if (typeof value === 'function' && !isWhole(value)) {
    if (!shields.has(value))
      shields.set(value, (...args) => {
        try {
          return value(...args);
        } catch {
          return undefined;
        }
      });
    return shields.get(value);
  }
  if (value === null || typeof value !== 'object') return value;
  const kind = Object.getPrototypeOf(value);
  if (kind === Object.prototype || kind === Array.prototype || kind === null) return value;
  if (!shields.has(value)) shields.set(value, shieldOf(value));
  return shields.get(value);
}

/** The shield of each object and function, one for good: what is handed it at each drawing is handed the same. */
const shields = new WeakMap();
const shieldOf = (value) =>
  new Proxy(value, {
    get(target, key) {
      const member = Reflect.get(target, key);
      const own = Object.getOwnPropertyDescriptor(target, key);
      if (typeof member !== 'function' || isWhole(member) || (own !== undefined && !own.configurable && own.writable === false)) return member;
      return (...args) => {
        try {
          return member.apply(target, args);
        } catch {
          return undefined;
        }
      };
    },
  });

/** A member read: a signal's value, a method bound to its instance, or the value it holds, a function a field holds too. */
function valueOf(instance, name) {
  const member = instance[name];
  if (typeof member !== 'function') return member;
  if (SIGNAL in member) return member();
  return Object.hasOwn(instance, name) ? member : member.bind(instance);
}

/**
 * A member the instance holds nothing in, which the run saw holding a value, was set by code outside
 * the class (the one that opens it, a parent, a service), which the copy does not run: the value the
 * run measured stands for it, in a field of the class as well, unless a query fills that field: what
 * its code counts or drops is what its view draws. Never for an input the copy was given: nothing
 * there is what the class was given, or cleared; and never null, which says that no value is known:
 * the class's own nothing is undefined.
 */
function orMeasured(own, measured, given, instance, name) {
  if (own !== undefined || given || measured === null) return own;
  if (Object.hasOwn(instance, name) && instance[name] === undefined && !allQueries(instance).some((query) => query.propertyName === name))
    instance[name] = measured;
  return measured;
}

/** What a field holds: a signal with a value of its own by that value, for the signal itself stays the same. */
const plainOf = (held) => (isSignal(held) && HELD in held ? held[HELD]() : held);

/**
 * Whether no code of the class of holder has set its field name since the class was made: it, or the
 * signal it holds, holds the plain value it held then (made), or a list with nothing in it. One it once set is its own from
 * then on, and so is an object it holds, whose methods its code calls, and what it answers by code
 * (an accessor), which may fail where nothing opened it.
 */
function untouched({ instance, made }, name) {
  if (!Object.hasOwn(made, name)) return false;
  const own = plainOf(instance[name]);
  const plain = Array.isArray(own) ? own.length === 0 : Object(own) !== own;
  if (plain && Object.is(own, made[name])) return true;
  delete made[name];
  return false;
}

/**
 * Each member of fallback as the instance answers it, or as fallback holds it (what the package's
 * render measured) when the instance did not start, its code threw, it read a lost member, or it
 * holds nothing there (orMeasured). A call from the page (not a render) draws the copies again.
 * What the code that opens it sets (opened: measured, for a copy drawn open with no such code)
 * stands for each member the class has not set (untouched).
 */
export function carry(instance, fallback, opened = {}) {
  if (instance === null) return { ...fallback, ...opened };
  const holder = kept.get(instance);
  const { last } = holder;
  const answers = {};
  for (const [name, measured] of Object.entries({ ...fallback, ...opened })) {
    answers[name] = name in opened && untouched(holder, name) ? measured :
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
          orMeasured(shielded(checked(() => valueOf(instance, name), () => measured)), measured, name in last, instance, name));
  }
  return answers;
}

/**
 * A member of on, the instance or a value it holds (a list, an item), set from the page (a listener
 * of the view writes it): its setter runs where it has one, and the copies draw again. Nothing is
 * set where the instance did not start or holds no such value.
 */
export function write(on, name, value) {
  if (on === null) return;
  guarded(() => {
    on[name] = value;
  });
  changed();
}

/** A listener of the view ran a function a value of its class holds (an item's own): what it set is drawn. */
export function drawsAgain() {
  changed();
}

/**
 * An output of the instance a listener of the view sends value through: all that hear it do, the
 * copy's callback prop (connect) and the classes that subscribed. The callback alone where the
 * instance holds no such output.
 */
export function emits(instance, name, callback, value) {
  const own = instance?.[name];
  if (!(own instanceof Emitter)) return callback?.(value);
  changed();
  own.emit(value);
}`;
