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

import { ANSWERS } from './answers.ts';
import { DIRECTIVES } from './directives.ts';
import { ELEMENT } from './element.ts';
import { INPUTS } from './inputs.ts';
import { ITEMS } from './items.ts';
import { QUERIES } from './queries.ts';
import { REACH } from './reach.ts';
import { REDRAWS } from './redraws.ts';
import { TEMPLATES } from './templates.ts';
import { VALUES } from './values.ts';
import { VIEW_QUERIES } from './view-queries.ts';
import { VIEWS } from './views.ts';

// The file's imports are strings of their own: a line of this file that starts with `import` is
// read as this file's import by the guard that keeps src/compile free of packages.
const HEAD = [
  '// Written by the compiler on every run; do not edit.',
  "import { Fragment, cloneElement, createContext, createElement, isValidElement, useContext, useLayoutEffect, useRef, useState } from 'react';",
  "import { createPortal, flushSync } from 'react-dom';",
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

/** A module the code loads when it asks: not carried, so the load never settles. */
export const $import = () => new Promise(() => {});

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

/** The framework's handle of an element: a class asks for it to reach the element its copy stands for. */
export class HOST {
  constructor(nativeElement) {
    this.nativeElement = nativeElement;
  }
}
/** The tag of that element, in small letters. */
export const TAG = new Token('tag');
/** The handle that draws a copy again, and its page. */
export const REDRAW = new Token('redraw');
export const PAGE = new Token('page');
/** The end of a class (endsOf); what the root makes never ends. */
export const ENDS = new Token('ends', { factory: () => ({ destroyed: false, onDestroy: () => () => {} }) });
/**
 * The framework's template: a view query that asks for it gets the template of its copy's view, a
 * class that asks for it as it starts the template it stands on (partOf). And the place a class's
 * views are drawn in.
 */
export const TEMPLATE = new Token('template');
export const PLACE = new Token('place');

/** Runs work once what runs now has ended. */
const later = (work) => {
  Promise.resolve().then(work);
};

${REDRAWS}

/** The instances of the copies a copy stands in, the nearest first. */
const PARENTS = createContext([]);
/**
 * Each instance's holder: its line (itself, then the instances of the copies its copy stands in),
 * its host and the element its copy draws (asParent).
 */
const kept = new WeakMap();

${REACH}

${VALUES}

${QUERIES}

${VIEW_QUERIES}

/** How many times in a row an effect runs again: one that writes what it reads stops there. */
const AGAIN = 10;

/**
 * An effect: run once its class is made, before the parts its view draws start (one the root makes,
 * once now), and again at a drawing of its copy after a signal it read in its last run has changed
 * (again), AGAIN times in a row at most.
 */
export function after(run) {
  let read = new Map();
  let runs = 0;
  const once = () => {
    try {
      watched((read = new Map()), () => run(() => undefined));
    } catch {
      // An effect that fails changes nothing.
    }
  };
  once.again = () => {
    if (runs < AGAIN && [...read].some(([signal, version]) => signal[VERSION] !== version)) {
      runs += 1;
      once();
      return;
    }
    // At rest, or stopped: what it read stands as read now.
    runs = 0;
    for (const signal of read.keys()) read.set(signal, signal[VERSION]);
  };
  const effects = context === null ? null : context.effects;
  if (effects === null) later(once);
  else effects.push(once);
  return { destroy() {} };
}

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

${INPUTS}

${ITEMS}

function started(carried, element, inputs, redraw, parents) {
  const host = element === null ? null : new HOST(element);
  const holder = { carried, instance: null, last: {}, effects: [], redraw, ref: host, node: null, forward: null, early: [], refs: new Map(), fresh: false, shown: false, directives: [], within: new Set(), view: null, drawers: new Set(), slotted: new Set(), ends: new Set() };
  register(carried.providers);
  const before = context;
  const own = { host, effects: holder.effects, parents, place: null, holder, type: carried.type, hosted: hostedOn(carried, element, redraw, parents, holder.effects) };
  context = own;
  try {
    const instance = itemed(new carried.type());
    $settle(instance);
    holder.line = [instance, ...parents];
    kept.set(instance, holder);
    holder.instance = instance;
    templated(holder);
  } catch {
    holder.instance = null;
  } finally {
    context = before;
  }
  // The place its class asked for as it was made; null when it asked for none.
  holder.place = own.place;
  if (holder.instance === null) return holder;
  giveInputs(holder, inputs, true);
  // A list query holds its list once the first inputs are given, as the framework's does: a setter that waits for the list starts nothing before the class has started.
  guarded(() => lists(holder.instance));
  for (const hook of [...carried.hooks.start, carried.hooks.check]) run(holder.instance, hook, []);
  return holder;
}

/**
 * The class of holder ends: its end hook runs, then what its code asked to run then (ENDS). A query
 * that holds its instance gives its place to the next part it finds (gone).
 */
function ended(holder) {
  holder.ended = true;
  if (holder.instance !== null) run(holder.instance, holder.carried.hooks.end, []);
  for (const work of holder.ends) guarded(work);
}

/** What a class asks for to run work once it ends; the work taken back by what onDestroy returns. */
const endsOf = (holder) => ({
  get destroyed() {
    return holder.ended === true;
  },
  onDestroy(work) {
    holder.ends.add(work);
    return () => holder.ends.delete(work);
  },
});

/** Where the copy being drawn keeps its element while its class waits for it; null when it does not wait (asParent). */
let unmade = null;
/** The copies whose class was made in the drawing under way, until their hooks run (arrive). */
const arrived = [];

/**
 * The later hooks of each copy whose class was just made, and its host directives' hooks and first
 * effects, once every part drawn inside them has its own: a part's before those of the copy it stands
 * in; its own effects, which ran as it was made, run again where they need to (again). Their code may
 * write on the class of a copy drawn before, as a part that registers with its parent: the copies
 * draw again once, as the framework checks a view after its content has started.
 */
function arrive() {
  for (const holder of arrived.splice(0).sort((a, b) => b.line.length - a.line.length)) {
    // Its view queries hold what its view marks by now, whatever drew it, before its hooks read them.
    refreshView(holder);
    for (const hook of holder.carried.hooks.shown) run(holder.instance, hook, []);
    // From now on each later drawing of its copy checks it again (rechecked).
    holder.shown = true;
    for (const effect of holder.effects) (effect.again ?? effect)();
  }
  changed();
}

/**
 * The instance of a copy's carried class, kept. On a page it is made once the copy's element is
 * drawn, with that element as its host: the first render draws the element alone (asParent), the
 * class is made inside the copies it stands in and given to their queries (found, viewed), and the
 * copy draws again with what it draws inside, so each part's class is made after its parent's.
 * Where nothing is drawn (no window: a server's render) it is made on the first render, its host
 * what the document there gives. Each render gives it the props that changed and hands its outputs
 * the callbacks (giveInputs, connect), and after it its view queries find what its view marks
 * (refreshView) and, at a later drawing of a class that has started, its checks run (rechecked); as
 * the copy ends, its end hook runs. Null until it is made, and when it could not start.
 */
export function useCarried(carried, tag, inputs, events) {
  const [, setTick] = useState(0);
  const own = useRef(null);
  const drawn = useRef(null);
  began();
  const parents = useContext(PARENTS);
  const content = useContext(CONTENT);
  const start = (element) => started(carried, element, inputs, () => setTick((tick) => tick + 1), parents);
  if (own.current === null) {
    if (typeof window === 'undefined') own.current = start(typeof document === 'undefined' ? null : document.createElement(tag));
  } else if (own.current.instance !== null) giveInputs(own.current, inputs, false);
  const holder = own.current;
  // What the slots of its view draw is noted anew at each drawing (projected).
  holder?.slotted.clear();
  unmade = holder === null ? drawn : null;
  if (holder !== null && holder.instance !== null) connect(holder.instance, events);
  useLayoutEffect(() => {
    drawing = false;
    if (holder !== null) {
      refreshView(holder);
      contained(holder, content);
      // A class made in the drawing before may not have started its hooks yet (arrive).
      if (holder.shown) rechecked(holder.instance, carried.hooks);
      // Its effects run again on what changed since they last read it; a host directive's run once.
      for (const effect of holder.effects) effect.again?.();
      // What draws its view's template somewhere else draws it again.
      for (const redraw of holder.drawers) redraw();
      return;
    }
    // A copy that draws something else in place of its element (an opened panel) has its class
    // made on a detached element of its tag, as where nothing is drawn.
    const node = drawn.current;
    if (node !== null) keepClasses(node);
    const made = start(node ?? document.createElement(tag));
    own.current = made;
    if (made.instance !== null) {
      if (node !== null) {
        // What its code wrote on the element as it started: kept when the copy draws what is inside.
        noted(node);
        made.early = [...node.childNodes];
        instances.set(node, made.instance);
      }
      found(made.instance, parents, content);
      viewed(made.instance, parents, content);
      // Its own effects first run now, before the parts its view draws start: the framework runs a
      // class's effects as it checks its view, before that view's parts start.
      for (const effect of made.effects) if (effect.again) effect();
      if (arrived.push(made) === 1) later(arrive);
    }
    made.redraw();
  });
  useLayoutEffect(() => {
    const made = own.current;
    holders.add(made);
    return () => {
      holders.delete(made);
      ended(made);
      for (const pipe of pipes.get(made.instance)?.values() ?? []) ended(pipe);
    };
  }, []);
  return holder === null ? null : holder.instance;
}

${ELEMENT}

${DIRECTIVES}

${TEMPLATES}

${VIEWS}

${ANSWERS}
`;
