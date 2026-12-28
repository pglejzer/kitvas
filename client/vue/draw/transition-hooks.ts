/**
 * The classes of a transition, and the move of a list's children. Copied, with types put on it, from
 * `resolveTransitionProps` and `TransitionGroup` of @vue/runtime-dom, which does not export them.
 *
 * The MIT License (MIT)
 * Copyright (c) 2018-present, Yuxi (Evan) You and Vue contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT
 * OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
import type { BaseTransitionProps, TransitionProps } from 'vue';

type Run<A extends unknown[]> = (...args: A) => void;
type Hook<A extends unknown[]> = Run<A> | Run<A>[] | undefined;

/** What runs on an element now. */
type Motion = {
  classes: Set<string>;
  enter?: (() => void) | undefined;
  leave?: (() => void) | undefined;
  enterCancelled?: boolean;
  /** Ends the move that runs. */
  move?: (() => void) | undefined;
  /** The wait for an end that counts: an earlier one is stale. */
  end?: object;
};

const motions = new WeakMap<Element, Motion>();

function motionOf(el: Element): Motion {
  let motion = motions.get(el);
  if (motion === undefined) {
    motion = { classes: new Set() };
    motions.set(el, motion);
  }
  return motion;
}

const words = (classes: string): string[] => classes.split(/\s+/).filter(Boolean);

function addClass(el: Element, classes: string): void {
  el.classList.add(...words(classes));
  motionOf(el).classes.add(classes);
}

function removeClass(el: Element, classes: string): void {
  el.classList.remove(...words(classes));
  motionOf(el).classes.delete(classes);
}

/** Puts back the classes of a running transition, which React drops when it writes a new `class`. */
export function keepClasses(el: Element): void {
  for (const classes of motionOf(el).classes) el.classList.add(...words(classes));
}

const listOf = <A extends unknown[]>(hook: Hook<A>): (Run<A> | undefined)[] =>
  Array.isArray(hook) ? hook : [hook];

function callHook<A extends unknown[]>(hook: Hook<A>, ...args: A): void {
  for (const one of listOf(hook)) one?.(...args);
}

/** Whether a hook takes `done`, and so says itself when the transition ends. */
const saysDone = <A extends unknown[]>(hook: Hook<A>): boolean =>
  listOf(hook).some((one) => one !== undefined && one.length > 1);

const nextFrame = (run: () => void): void => {
  requestAnimationFrame(() => requestAnimationFrame(run));
};

/** Reading a size makes the browser apply the styles set so far. */
const reflow = (el: Element): number => el.ownerDocument.body.offsetHeight;

/** The props of `Transition` as `BaseTransition` takes them: its hooks also set the classes. */
export function resolveTransitionProps(raw: TransitionProps): BaseTransitionProps<Element> {
  const {
    css,
    name = 'v',
    type,
    duration,
    enterFromClass = `${name}-enter-from`,
    enterActiveClass = `${name}-enter-active`,
    enterToClass = `${name}-enter-to`,
    appearFromClass = enterFromClass,
    appearActiveClass = enterActiveClass,
    appearToClass = enterToClass,
    leaveFromClass = `${name}-leave-from`,
    leaveActiveClass = `${name}-leave-active`,
    leaveToClass = `${name}-leave-to`,
    ...base
  } = raw;
  if (css === false) return base;
  const {
    onBeforeEnter,
    onEnter,
    onEnterCancelled,
    onLeave,
    onLeaveCancelled,
    onBeforeAppear = onBeforeEnter,
    onAppear = onEnter,
    onAppearCancelled = onEnterCancelled,
  } = base;
  const timed = typeof duration === 'object' && duration !== null;
  const enterTime = timeOf(timed ? duration.enter : duration);
  const leaveTime = timeOf(timed ? duration.leave : duration);

  const finishEnter = (el: Element, to: string, active: string, cancelled: boolean) => {
    const motion = motionOf(el);
    motion.enter = undefined;
    motion.enterCancelled = cancelled;
    removeClass(el, to);
    removeClass(el, active);
  };
  const finishLeave = (el: Element) => {
    motionOf(el).leave = undefined;
    removeClass(el, leaveFromClass);
    removeClass(el, leaveToClass);
    removeClass(el, leaveActiveClass);
  };
  const enterWith =
    (hook: typeof onEnter, from: string, active: string, to: string) =>
    (el: Element, done: () => void) => {
      const resolve = () => {
        if (motionOf(el).enter !== resolve) return;
        finishEnter(el, to, active, false);
        done();
      };
      motionOf(el).enter = resolve;
      callHook(hook, el, resolve);
      nextFrame(() => {
        removeClass(el, from);
        if (motionOf(el).enter !== resolve) return;
        addClass(el, to);
        if (!saysDone(hook)) whenEnds(el, type, enterTime, resolve);
      });
    };

  return {
    ...base,
    onBeforeEnter(el) {
      callHook(onBeforeEnter, el);
      addClass(el, enterFromClass);
      addClass(el, enterActiveClass);
    },
    onBeforeAppear(el) {
      callHook(onBeforeAppear, el);
      addClass(el, appearFromClass);
      addClass(el, appearActiveClass);
    },
    onEnter: enterWith(onEnter, enterFromClass, enterActiveClass, enterToClass),
    onAppear: enterWith(onAppear, appearFromClass, appearActiveClass, appearToClass),
    onLeave(el, done) {
      const motion = motionOf(el);
      const resolve = () => {
        if (motion.leave !== resolve) return;
        finishLeave(el);
        done();
      };
      motion.leave = resolve;
      addClass(el, leaveFromClass);
      // After a cancelled enter the element goes on from where it is, so its start is not drawn first.
      if (!motion.enterCancelled) reflow(el);
      addClass(el, leaveActiveClass);
      if (motion.enterCancelled) reflow(el);
      nextFrame(() => {
        if (motion.leave !== resolve) return;
        removeClass(el, leaveFromClass);
        addClass(el, leaveToClass);
        if (!saysDone(onLeave)) whenEnds(el, type, leaveTime, resolve);
      });
      callHook(onLeave, el, resolve);
    },
    onEnterCancelled(el) {
      finishEnter(el, enterToClass, enterActiveClass, true);
      callHook(onEnterCancelled, el);
    },
    onAppearCancelled(el) {
      finishEnter(el, appearToClass, appearActiveClass, true);
      callHook(onAppearCancelled, el);
    },
    onLeaveCancelled(el) {
      finishLeave(el);
      callHook(onLeaveCancelled, el);
    },
  };
}

/** A given duration in milliseconds: a template gives it as text. */
const timeOf = (duration: unknown): number | undefined =>
  duration === undefined || duration === null ? undefined : Number.parseFloat(String(duration));

function whenEnds(
  el: Element,
  expected: TransitionProps['type'],
  given: number | undefined,
  resolve: () => void,
): void {
  const motion = motionOf(el);
  const mine = {};
  motion.end = mine;
  const finish = () => {
    if (motion.end === mine) resolve();
  };
  if (given !== undefined) {
    setTimeout(finish, given);
    return;
  }
  const { type, timeout, count } = timesOf(el, expected);
  if (type === undefined) {
    resolve();
    return;
  }
  let ended = 0;
  const end = () => {
    el.removeEventListener(`${type}end`, onEnd);
    finish();
  };
  const onEnd = (event: Event) => {
    if (event.target !== el) return;
    ended += 1;
    if (ended >= count) end();
  };
  setTimeout(() => {
    if (ended < count) end();
  }, timeout + 1);
  el.addEventListener(`${type}end`, onEnd);
}

/** The kind of motion the element's styles give it, how long it takes and how many ends it fires. */
function timesOf(el: Element, expected: TransitionProps['type']) {
  const styles = getComputedStyle(el);
  const kinds = [
    {
      type: 'transition' as const,
      timeout: longest(styles.transitionDelay, styles.transitionDuration),
      count: styles.transitionDuration.split(', ').length,
    },
    {
      type: 'animation' as const,
      timeout: longest(styles.animationDelay, styles.animationDuration),
      count: styles.animationDuration.split(', ').length,
    },
  ];
  const run = kinds
    .filter((kind) => kind.timeout > 0 && (expected === undefined || kind.type === expected))
    .sort((a, b) => a.timeout - b.timeout)
    .at(-1);
  // Of two that take as long, the animation counts: it stands last and the sort is stable.
  return run ?? { type: undefined, timeout: 0, count: 0 };
}

function longest(delays: string, durations: string): number {
  const waits = delays.split(', ');
  return Math.max(
    ...durations.split(', ').map((time, i) => toMs(time) + toMs(waits[i % waits.length] ?? '')),
  );
}

const toMs = (time: string): number =>
  time === 'auto' ? 0 : Number(time.slice(0, -1).replace(',', '.')) * 1000;

/**
 * Moves the children of a list from where they were (`before`, read before the page changed) to where
 * they are: each is put back with a transform, then let go with `moveClass` on.
 */
export function playMoves(before: Map<HTMLElement, DOMRect>, moveClass: string): void {
  const here = [...before].filter(([el]) => el.isConnected);
  const first = here[0]?.[0];
  if (first === undefined || !movesByStyle(first, moveClass)) return;
  for (const [el] of here) motionOf(el).move?.();
  const moved = here
    .map(([el, was]) => ({ el, was, now: el.getBoundingClientRect(), scale: scaleOf(el) }))
    .filter(({ was, now }) => was.left !== now.left || was.top !== now.top);
  for (const { el, was, now, scale } of moved) {
    const x = (was.left - now.left) / scale.x;
    const y = (was.top - now.top) / scale.y;
    el.style.transform = `translate(${x}px,${y}px)`;
    el.style.transitionDuration = '0s';
  }
  reflow(first);
  for (const { el } of moved) {
    addClass(el, moveClass);
    el.style.transform = '';
    el.style.transitionDuration = '';
    const end = () => {
      el.removeEventListener('transitionend', onEnd);
      motionOf(el).move = undefined;
      removeClass(el, moveClass);
    };
    const onEnd = (event: TransitionEvent) => {
      if (event.target === el && event.propertyName.endsWith('transform')) end();
    };
    motionOf(el).move = end;
    el.addEventListener('transitionend', onEnd);
  }
}

/** How much a transform of an ancestor scales the element. */
function scaleOf(el: HTMLElement): { x: number; y: number } {
  const { width, height } = el.getBoundingClientRect();
  const scale = (drawn: number, own: number) => {
    const by = drawn / own;
    return !Number.isFinite(by) || by === 0 || Math.abs(by - 1) < 0.01 ? 1 : by;
  };
  return { x: scale(width, el.offsetWidth), y: scale(height, el.offsetHeight) };
}

/** Whether the move class gives a transition of the transform, tried on a copy nobody sees. */
function movesByStyle(el: HTMLElement, moveClass: string): boolean {
  const copy = el.cloneNode() as HTMLElement;
  for (const classes of motionOf(el).classes) copy.classList.remove(...words(classes));
  copy.classList.add(...words(moveClass));
  copy.style.display = 'none';
  el.parentNode?.appendChild(copy);
  const { transitionProperty } = getComputedStyle(copy);
  const moves =
    timesOf(copy, undefined).type === 'transition' &&
    /\b(?:transform|all)(?:,|$)/.test(transitionProperty);
  copy.remove();
  return moves;
}
