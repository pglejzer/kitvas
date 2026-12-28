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
import { CREATED } from './created.ts';
import { DIFFERS } from './differs.ts';
import { DIRECTIVES } from './directives.ts';
import { ELEMENT } from './element.ts';
import { INPUTS } from './inputs.ts';
import { ITEMS } from './items.ts';
import { MODELS } from './models.ts';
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
  "import { Children, Fragment, cloneElement, createContext, createElement, isValidElement, useContext, useLayoutEffect, useRef, useState } from 'react';",
  "import { createPortal, flushSync } from 'react-dom';",
  "import { createRoot } from 'react-dom/client';",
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
 * Each instance's holder, by the instance and by the handle of its element: its line (itself, then the instances of the copies its copy stands in),
 * its host and the element its copy draws (asParent).
 */
const kept = new WeakMap();

${REACH}
${DIFFERS}
${VALUES}

${QUERIES}

${VIEW_QUERIES}

/** How many times in a row an effect runs again: one that writes what it reads stops there. */
const AGAIN = 10;

/**
 * An effect: run once its class is made, before the parts its view draws start (one the root makes,
 * once now), and again at a drawing of its copy after a signal it read in its last run has changed
 * (again), AGAIN times in a row at most. at: when each run comes, once it is due (afterDrawing); the
 * framework's own options change nothing.
 */
export function after(run, { at = (work) => work() } = {}) {
  let read = new Map();
  let runs = 0;
  const once = () => {
    const now = (read = new Map());
    at(() => {
      try {
        watched(now, () => run(() => undefined));
      } catch {
        // An effect that fails changes nothing.
      }
    });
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
  put(once);
  return { destroy() {} };
}

/** The instance whose hook runs now: an effect the hook makes is one of its class (put). */
let hooked = null;

/**
 * Adds effect to those of the class being made. One a hook of a class makes first runs once the
 * drawing has ended, then stands with the others of its class; one the root makes runs once then.
 */
function put(effect) {
  if (context !== null && context.effects !== null) {
    context.effects.push(effect);
    return;
  }
  const own = context === null ? kept.get(hooked)?.effects : undefined;
  later(() => {
    effect();
    own?.push(effect);
  });
}

/** Runs work at each drawing of the copy whose class asks for it, its first too, until it is destroyed. */
export function everyDrawing(work) {
  let on = true;
  const each = () => {
    if (on) work();
  };
  each.again = each;
  put(each);
  return {
    destroy() {
      on = false;
    },
  };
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
  if (typeof hook !== 'function') return;
  const before = hooked;
  hooked = instance;
  guarded(() => hook.apply(instance, args));
  hooked = before;
}

${INPUTS}

${ITEMS}

/** The holder of a class just made, on element, inside parents, its later injects answered by injector when one is given: nothing given to it yet, no hook run (begun). */
function constructed(carried, element, redraw, parents, injector) {
  const host = element === null ? null : new HOST(element);
  // place: where its class's views are drawn, once it asks for it; from: where its class starts (context); first, into: of one made from code, the element it was made on and where it is drawn (createdIn).
  const holder = { carried, instance: null, place: null, from: null, last: {}, effects: [], redraw, ref: host, node: null, forward: null, early: [], refs: new Map(), reads: new Map(), shows: new Map(), fresh: false, shown: false, asked: false, taken: false, waiting: [], directives: [], within: new Set(), view: null, drawers: new Set(), slotted: new Set(), ends: new Set(), first: null, into: null };
  register(carried.providers);
  const before = context;
  holder.from = { host, effects: holder.effects, parents, holder, type: carried.type, provided: new Map(), injector };
  hostedOn(carried, element, redraw, parents, holder.effects);
  context = holder.from;
  try {
    const instance = itemed(new carried.type());
    $settle(instance);
    holder.line = [instance, ...parents];
    kept.set(instance, Object.assign(holder, { instance, made: Object.fromEntries(Object.entries(instance).map(([name, held]) => [name, plainOf(held)])) }));
    templated(holder);
  } catch {
    holder.instance = null;
  } finally {
    context = before;
  }
  if (holder.instance !== null && host !== null) {
    kept.set(host, holder);
    bring(holder, broughtTo(holder));
  }
  return holder;
}

/** The class of holder starts: given its first inputs, then its start hooks run. */
function begun(holder, inputs) {
  const { instance, carried } = holder;
  giveInputs(holder, inputs, true);
  // A list query holds its list once the first inputs are given, as the framework's does: a setter that waits for the list starts nothing before the class has started.
  guarded(() => lists(instance));
  for (const hook of [...carried.hooks.start, carried.hooks.check]) starts(holder, hook, []);
}

function started(carried, element, inputs, redraw, parents) {
  const holder = constructed(carried, element, redraw, parents);
  if (holder.instance !== null) begun(holder, inputs);
  return holder;
}

/**
 * The class of holder ends, once: its end hook runs, then what its code asked to run then (ENDS), and
 * what stands in its place leaves with it. A query that holds its instance gives its place to the next
 * part it finds (gone).
 */
function ended(holder) {
  if (holder.ended) return;
  holder.ended = true;
  if (holder.instance !== null) run(holder.instance, holder.carried.hooks.end, []);
  for (const work of holder.ends) guarded(work);
  holder.place?.clear();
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

/** The copy being drawn while its class waits for its element: where it keeps that (drawn), and its carried file; null when it does not wait (asParent). */
let unmade = null;

/**
 * The instance of a copy's carried class, kept. On a page it is made once the copy's element is
 * drawn, with that element as its host: the first render draws the element alone (asParent), the
 * class is made inside the copies it stands in and given to their queries (found, viewed), and the
 * copy draws again with what it draws inside, so each part's class is made after its parent's. A
 * prop a person gives the element of another copy is given that copy's instance, as a name of a
 * template on it stands for it (standing).
 * Where nothing is drawn (no window: a server's render) it is made on the first render, its host
 * what the document there gives. Each render gives it the props that changed and hands its outputs
 * the callbacks (giveInputs, connect), and after it its view queries find what its view marks
 * (refreshView) and, at a later drawing of a class that has started, its checks run (rechecked); as
 * the copy ends, its end hook runs. The copy that draws a class made from code keeps that one
 * (HANDED), which stands at once. One that makes components from code (opens) starts, and is given
 * its later props, once the drawing has ended. model: the props of a copy given a form's value, or
 * what hears it, which its class is told (modeled). Null until it is made, and when it could not start.
 */
export function useCarried(carried, tag, given, events, model) {
  const [, setTick] = useState(0);
  const own = useRef(null);
  const drawn = useRef(null);
  began();
  const parents = useContext(PARENTS);
  const content = useContext(CONTENT);
  // A person names a copy by its element (its ref); a copy's own view gives the element its class means.
  const inputs = parents.every((one) => content.includes(one)) ? Object.fromEntries(Object.entries(given).map(([name, value]) => [name, instances.get(value) ?? value])) : given;
  const redraw = () => setTick((tick) => tick + 1);
  const handed = useContext(HANDED);
  if (own.current === null) {
    if (typeof window === 'undefined') own.current = started(carried, typeof document === 'undefined' ? null : document.createElement(tag), inputs, redraw, parents);
    else if (handed?.carried === carried && !parents.includes(handed.instance)) {
      own.current = handed;
      handed.redraw = redraw;
      begun(handed, inputs);
    }
  } else if (own.current.instance !== null && !carried.opens) giveInputs(own.current, inputs, false);
  const holder = own.current;
  // What the slots of its view draw is noted anew at each drawing (projected).
  holder?.slotted.clear();
  unmade = holder === null ? { drawn, carried } : null;
  if (holder !== null && holder.instance !== null) connect(holder.instance, events);
  useLayoutEffect(() => {
    drawing = false;
    if (holder !== null) {
      refreshView(holder);
      contained(holder, content);
      if (model !== undefined && holder.instance !== null) modeled(holder, model);
      // A class made in the drawing before may not have started its hooks yet (arrive).
      if (holder.shown) checksAgain(holder);
      // Its effects run again on what changed since they last read it; a host directive's run once.
      for (const effect of holder.effects) effect.again?.();
      // What draws its view's template somewhere else draws it again.
      for (const again of holder.drawers) again();
      // One that makes components from code is given its props once this drawing has ended, so what
      // they draw can be drawn at once.
      if (carried.opens && holder.shown)
        later(() => {
          if (giveInputs(holder, inputs, false)) changed();
        });
      return;
    }
    // A copy that draws something else in place of its element (an opened panel) has its class
    // made on a detached element of its tag, as where nothing is drawn.
    const node = drawn.current;
    const [around, next] = [node?.parentNode, node?.nextSibling];
    if (node !== null) keepClasses(node);
    const made = formed(carried, model, node ?? document.createElement(tag), redraw, parents);
    if (carried.opens) made.begin = () => begun(made, inputs);
    else if (made.instance !== null) begun(made, inputs);
    own.current = made;
    if (node !== null && node.parentNode === null) {
      // Its class took the element off the page: React takes away itself what it put there, and the
      // copy stands off the page from its next drawing on (asParent).
      around.insertBefore(node, next);
      made.out = document.createElement('div');
    }
    if (made.instance !== null) {
      if (node !== null) {
        // What its code wrote on the element as it started: kept when the copy draws what is inside.
        noted(node);
        made.early = [...node.childNodes];
        instances.set(node, made.instance);
      }
      found(made.instance, parents, content);
      arriving(made);
      viewed(made.instance, parents, content);
    }
    made.redraw();
  });
  useLayoutEffect(() => {
    const made = own.current;
    holders.add(made);
    if (made === handed) arriving(made);
    return () => {
      holders.delete(made);
      // React takes the element of one made from code away where it put it, wherever the code moved it.
      if (made.into !== null && made.node !== null) made.into.append(made.node);
      ended(made);
      later(() => left(parents));
      for (const pipe of pipes.get(made.instance)?.values() ?? []) ended(pipe);
    };
  }, []);
  return holder === null ? null : holder.instance;
}

${ELEMENT}

${DIRECTIVES}

${MODELS}

${TEMPLATES}

${CREATED}

${VIEWS}

${ANSWERS}
`;
