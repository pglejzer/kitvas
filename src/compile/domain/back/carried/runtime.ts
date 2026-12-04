// The class runtime of a compiled kit: `components/carried/runtime.js`, what the package's own class
// code carried into the copies (`IrComponent.carried`) stands on in place of its framework. It is
// plain script, so the kit's type check never reads the carried code (which has no types) and
// reads only what its types file says of the runtime (`types.ts`).
//
// A copy keeps one instance of its class across its renders. A field whose first value fails, and
// what a step of a constructor or hook that fails may set, is lost: reading it gives undefined and
// marks the check under way, so the view draws the value the package's own render measured; a
// signal stays, its value marked lost until it is set. What the kit could not carry is `$absent`:
// using it throws.

import { DIRECTIVES } from './directives.ts';
import { ELEMENT } from './element.ts';
import { QUERIES } from './queries.ts';
import { VALUES } from './values.ts';
import { VIEW_QUERIES } from './view-queries.ts';

// The file's imports are strings of their own: a line of this file that starts with `import` is
// read as this file's import by the guard that keeps src/compile free of packages.
const HEAD = [
  '// Written by the compiler on every run; do not edit.',
  "import { cloneElement, createContext, createElement, useContext, useLayoutEffect, useRef, useState } from 'react';",
];

/** The class runtime's script, written once into a kit whose copies carry a class. */
export const CLASS_RUNTIME = `${HEAD.join('\n')}

const lost = () => new Error('not carried by the kit');
const refuse = () => {
  throw lost();
};

/** What stands for a value the kit could not carry: using it throws. A class may extend it. */
export const $absent = new Proxy(function absent() {}, {
  get: (target, key) => (key === 'prototype' ? target.prototype : refuse()),
  apply: refuse,
  construct: refuse,
  has: refuse,
  set: refuse,
});

/** The checks under way, the innermost last: each marks whether its code read a lost member. */
const frames = [];
const markRead = () => {
  const top = frames[frames.length - 1];
  if (top !== undefined) top.read = true;
};

/** What work gives, or what fallback gives when work threw or read a lost member. */
function checked(work, fallback) {
  const frame = { read: false };
  frames.push(frame);
  let value;
  let failed = false;
  try {
    value = work();
  } catch {
    failed = true;
  } finally {
    frames.pop();
  }
  return failed || frame.read ? fallback() : value;
}

/** The fields of each instance whose first value failed: lost once it has started. */
const pending = new WeakMap();

/** A field's first value; when it fails, the field is lost once its instance has started. */
export function $field(self, name, make) {
  return checked(make, () => {
    const names = pending.get(self) ?? new Set();
    names.add(name);
    pending.set(self, names);
    return undefined;
  });
}

/** A value at a module's top, or a static or private field's: $absent when it fails. */
export const $value = (make) => checked(make, () => $absent);

/**
 * Each of names an instance holds itself (or lacks) lost: reading it gives undefined and marks the
 * check under way; setting it gives it a value again. A signal it holds stays, its value marked lost
 * until it is set (LOST), so code that sets it later still can. A method or an accessor of its
 * class stays.
 */
function lose(self, names) {
  for (const name of names) {
    const own = Object.getOwnPropertyDescriptor(self, name);
    const kept = own === undefined ? name in self : !('value' in own) || !own.configurable;
    if (kept) continue;
    if (typeof own?.value === 'function' && LOST in own.value) {
      own.value[LOST] = true;
      continue;
    }
    Object.defineProperty(self, name, {
      configurable: true,
      enumerable: true,
      get() {
        markRead();
        return undefined;
      },
      set(value) {
        Object.defineProperty(self, name, { configurable: true, enumerable: true, writable: true, value });
      },
    });
  }
}

/** Loses the fields of an instance whose first value failed. */
export function $settle(self) {
  const names = pending.get(self);
  if (names === undefined) return;
  pending.delete(self);
  lose(self, names);
}

/** A step of a constructor or a hook starts. */
export function $step() {
  frames.push({ read: false, failed: false });
}

/** The step under way threw. */
export function $fail() {
  const top = frames[frames.length - 1];
  if (top !== undefined) top.failed = true;
}

/** The step under way ends: when it threw or read a lost member, what it may set is lost. */
export function $done(self, names) {
  const top = frames.pop();
  if (top !== undefined && (top.read || top.failed)) lose(self, names);
}

/** A token a class asks for; the root makes its value with factory when nothing else gives one. */
export class Token {
  constructor(description, options) {
    this.description = description;
    this.factory = options === undefined || options === null ? undefined : options.factory;
  }
  toString() {
    return 'Token ' + this.description;
  }
}

/** The element a copy stands for (a detached one of its tag), the handle that draws it again, its page. */
export const HOST = new Token('host');
export const REDRAW = new Token('redraw');
export const PAGE = new Token('page');

/** Runs work once what runs now has ended. */
const later = (work) => {
  Promise.resolve().then(work);
};

/** Each copy that carries a class: drawn again once carried code changes something. */
const holders = new Set();
let drawing = false;
let queued = false;
function changed() {
  if (drawing || queued) return;
  queued = true;
  later(() => {
    queued = false;
    for (const holder of holders) holder.redraw();
  });
}
const HANDLE = { markForCheck: changed, detectChanges: changed, detach() {}, reattach() {}, checkNoChanges() {} };

/** How the root makes what it gives, by token; what it made; what it is making. */
const offers = new Map();
const made = new Map();
const making = new Set();
let registered = false;
/** Where a class starts: the copy's host and the effects it adds; ROOT for what the root makes. */
let context = null;
const ROOT = { host: null, effects: null };

/** How a provider ({ provide, use… }) makes what it gives; null for one that gives nothing. */
const makerOf = (provider) =>
  'useValue' in provider
    ? () => provider.useValue
    : provider.useClass
      ? () => new provider.useClass()
      : provider.useFactory
        ? () => provider.useFactory(...(provider.deps ?? []).map((dep) => reach(dep)))
        : 'useExisting' in provider
          ? () => reach(provider.useExisting)
          : null;

function add(provider) {
  if (Array.isArray(provider)) {
    for (const one of provider) add(one);
    return;
  }
  if (typeof provider === 'function') {
    offers.set(provider, () => new provider());
    return;
  }
  if (provider === null || typeof provider !== 'object' || !('provide' in provider)) return;
  const make = makerOf(provider);
  if (make === null) return;
  const before = offers.get(provider.provide);
  const many = provider.multi === true;
  offers.set(provider.provide, many && before !== undefined ? () => [...before(), make()] : many ? () => [make()] : make);
}

/** What the root of every copy gives, once: each provider that fails gives nothing. */
function register(providers) {
  if (registered) return;
  registered = true;
  for (const given of providers) {
    try {
      add(given());
    } catch {
      // A provider the kit could not carry gives nothing.
    }
  }
}

const missing = (options) => {
  if (options !== undefined && options !== null && options.optional === true) return null;
  throw lost();
};

/** The instances of the copies a copy stands in, the nearest first. */
const PARENTS = createContext([]);
/**
 * Each instance's holder: its line (itself, then the instances of the copies its copy stands in),
 * its host and the element its copy draws (asParent).
 */
const kept = new WeakMap();

/**
 * What a parent's own providers (its declaration's, $providers) give for token; undefined when
 * none of them gives it, or they cannot be worked out.
 */
function declared(parent, token) {
  const own = parent.constructor.$providers;
  if (typeof own !== 'function') return undefined;
  let found;
  try {
    found = [own()].flat(Number.POSITIVE_INFINITY).find((one) => one !== null && typeof one === 'object' && one.provide === token);
  } catch {
    return undefined;
  }
  const make = found === undefined ? null : makerOf(found);
  return make === null ? undefined : make();
}

/**
 * What a class asks for as it starts: the host, the handle, the page, the nearest copy it stands
 * in that is of the class asked for or whose own providers give the token, or what the root gives.
 */
export function reach(token, options) {
  if (context === null || token === $absent) throw lost();
  if (token === HOST) return context.host ?? missing(options);
  if (token === REDRAW) return context === ROOT ? missing(options) : HANDLE;
  if (token === PAGE) return typeof document === 'undefined' ? missing(options) : document;
  for (const parent of context.parents ?? []) {
    if (typeof token === 'function' && parent instanceof token) return parent;
    const given = declared(parent, token);
    if (given !== undefined) return given;
  }
  if (made.has(token)) return made.get(token);
  const make = offers.get(token) ?? (token instanceof Token ? token.factory : undefined);
  if (make === undefined || making.has(token)) return missing(options);
  making.add(token);
  const before = context;
  context = ROOT;
  try {
    const value = make();
    if (value !== null && typeof value === 'object') $settle(value);
    made.set(token, value);
    return value;
  } catch (error) {
    if (options !== undefined && options !== null && options.optional === true) return null;
    throw error;
  } finally {
    context = before;
    making.delete(token);
  }
}

${VALUES}

${QUERIES}

${VIEW_QUERIES}

/** An effect: run once its copy is drawn (one the root makes, once now). */
export function after(run) {
  const once = () => {
    try {
      run(() => undefined);
    } catch {
      // An effect that fails changes nothing.
    }
  };
  const effects = context === null ? null : context.effects;
  if (effects === null) later(once);
  else effects.push(once);
  return { destroy() {} };
}

/** An input's text as a switch, and as a number. */
export const flag = (value) => (typeof value === 'boolean' ? value : value !== null && value !== undefined && value !== 'false');
export const count = (value, fallback = Number.NaN) =>
  !Number.isNaN(Number.parseFloat(value)) && !Number.isNaN(Number(value)) ? Number(value) : fallback;

const guarded = (work) => {
  try {
    work();
  } catch {
    // The package's code failed here: what its steps set is lost.
  }
};

function run(instance, name, args) {
  const hook = instance[name];
  if (typeof hook === 'function') guarded(() => hook.apply(instance, args));
}

/**
 * The copy's props given to the instance, each that changed, then the changes hook. A prop never
 * takes the place of a method of its class (the copy's own prop of its open state may share one's name).
 */
function giveInputs(holder, inputs, first) {
  const changes = {};
  for (const [name, value] of Object.entries(inputs)) {
    if (value === undefined || (!first && Object.is(holder.last[name], value))) continue;
    changes[name] = { previousValue: holder.last[name], currentValue: value, firstChange: first, isFirstChange: () => first };
    holder.last[name] = value;
    guarded(() => {
      const instance = holder.instance;
      const member = instance[name];
      if (typeof member === 'function' && SET in member) member[SET](value);
      else if (typeof member !== 'function' || Object.hasOwn(instance, name)) instance[name] = value;
    });
  }
  if (Object.keys(changes).length > 0) run(holder.instance, holder.carried.hooks.changes, [changes]);
}

/** Each output of the instance (or a model's change) handed the copy's callback prop. */
function connect(instance, events) {
  for (const [name, callback] of Object.entries(events)) {
    guarded(() => {
      const own = instance[name];
      const model = name.endsWith('Change') ? instance[name.slice(0, -6)] : undefined;
      if (own instanceof Emitter) own[TO] = callback;
      else if (typeof model === 'function' && TO in model) model[TO] = callback;
    });
  }
}

function started(carried, element, inputs, redraw, parents) {
  const host = element === null ? null : { nativeElement: element };
  const holder = { carried, instance: null, last: {}, effects: [], redraw, ref: host, host: host?.nativeElement ?? null, node: null, forward: null, drawn: [], classes: new Set(), refs: new Map(), fresh: false };
  holder.attach = attacher(holder);
  register(carried.providers);
  const before = context;
  context = { host, effects: holder.effects, parents };
  try {
    const instance = carried.make();
    lists(instance);
    $settle(instance);
    holder.line = [instance, ...parents];
    kept.set(instance, holder);
    holder.instance = instance;
  } catch {
    holder.instance = null;
  } finally {
    context = before;
  }
  if (holder.instance === null) return holder;
  giveInputs(holder, inputs, true);
  for (const hook of carried.hooks.start) run(holder.instance, hook, []);
  return holder;
}

/**
 * The instance of a copy's carried class, made on its first render with a detached element of the
 * copy's tag as its host, inside the copies it stands in (asParent), and kept: each render gives it
 * the props that changed and hands its outputs the callbacks, and after it what the class wrote on
 * its host is put on the copy's element (mirror) and its view queries find what its view marks
 * (refreshView); once drawn it is given to the queries of the copies it stands in (found, viewed),
 * its hooks and effects run, and as the copy ends, its end hook.
 * Null when it could not start.
 */
export function useCarried(carried, tag, inputs, events) {
  const [, setTick] = useState(0);
  const own = useRef(null);
  drawing = true;
  const parents = useContext(PARENTS);
  const content = useContext(CONTENT);
  if (own.current === null) own.current = started(carried, typeof document === 'undefined' ? null : document.createElement(tag), inputs, () => setTick((tick) => tick + 1), parents);
  else if (own.current.instance !== null) giveInputs(own.current, inputs, false);
  const holder = own.current;
  if (holder.instance !== null) connect(holder.instance, events);
  useLayoutEffect(() => {
    drawing = false;
    refreshView(holder);
    mirror(holder);
  });
  useLayoutEffect(() => {
    holders.add(holder);
    const instance = holder.instance;
    if (instance !== null) {
      found(instance, holder.line.slice(1), content);
      viewed(instance, holder.line.slice(1), content);
      for (const hook of carried.hooks.shown) run(instance, hook, []);
      for (const effect of holder.effects) effect();
      // Its code may write on the element of any copy: a part's too.
      for (const one of holders) mirror(one);
      // And on the class of a copy drawn before it, as a part that registers with its parent: the
      // copies draw again once, as the framework checks a view after its content has started.
      changed();
    }
    return () => {
      holders.delete(holder);
      if (instance !== null) run(instance, carried.hooks.end, []);
    };
  }, []);
  return holder.instance;
}

${ELEMENT}

${DIRECTIVES}

/** A class is made, never called: it is handed on as it is. */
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
  return new Proxy(value, {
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
}

/** A member read: what a name the template gives reads, a signal's value, a method bound to its instance, or the value it holds. */
function valueOf(instance, name) {
  const reference = referenced(instance, name);
  if (reference !== undefined) return reference;
  const member = instance[name];
  if (typeof member !== 'function') return member;
  return SIGNAL in member ? member() : member.bind(instance);
}

/**
 * Each member of fallback as the instance answers it, or as fallback holds it (what the package's
 * render measured) when the instance did not start, its code threw, or it read a lost member. A
 * call from the page (not a render) draws the copies again.
 */
export function carry(instance, fallback) {
  if (instance === null) return fallback;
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
        : shielded(checked(() => valueOf(instance, name), () => measured));
  }
  return answers;
}
`;
