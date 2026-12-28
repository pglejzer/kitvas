// The framework's values as the class runtime (`runtime.ts`) gives them to carried code: a value
// read by calling it (a signal, an input, a model), what a class emits (an output) as a stream a
// library of streams takes and pipes through its operators, and an input's text read as a switch or
// a number; and which signals an effect read, so it runs again once one changes (`after` of the
// runtime). Part of the runtime's one script: `lost`, `markRead`, `changed` and `checking` are the
// runtime's.

/** The framework's values, a part of the class runtime's script. */
export const VALUES = `export const SIGNAL = Symbol('signal');
const SET = Symbol('given');
const TO = Symbol('to');
/** A required input or model no one gave: reading it throws, as in the framework. */
const UNSET = Symbol('unset');
/** On a signal whose value a failed step may have set: reading it marks the check under way. */
const LOST = Symbol('lost');
/** How many times a signal's value has changed: an effect runs again once one it read has moved on. */
const VERSION = Symbol('version');
/** On a signal with a value of its own (cell): what it holds, the read noted nowhere. One worked out from others has none. */
const HELD = Symbol('held');

/** The signals the effect under way read, each at the version it read; null outside an effect. */
let reading = null;
const noteRead = (signal) => {
  if (reading !== null && !reading.has(signal)) reading.set(signal, signal[VERSION]);
};
/** What work gives, the signals it reads noted in seen (null: noted nowhere). */
function watched(seen, work) {
  const before = reading;
  reading = seen;
  try {
    return work();
  } finally {
    reading = before;
  }
}
/** What read gives, its signals not taken as read by the effect under way. */
export const unwatched = (read) => watched(null, read);

/** A value read by calling it, with its node: how many times it was given a value. */
function readable(read) {
  read[SIGNAL] = {
    get version() {
      return read[VERSION] ?? 0;
    },
  };
  return read;
}

/** Whether a value is one the runtime's makers returned (a signal, a computed, an input, a model). */
export const isSignal = (value) => typeof value === 'function' && SIGNAL in value;

/**
 * A value read by calling it, set and updated; a change draws the copies again. Once marked lost
 * (LOST), reading it marks the check under way until it is set again.
 */
export function cell(initial, options) {
  let value = initial;
  const equal = options !== undefined && options !== null && typeof options.equal === 'function' ? options.equal : Object.is;
  const read = readable(() => {
    noteRead(read);
    if (read[LOST]) markRead();
    return value;
  });
  read[LOST] = false;
  read[VERSION] = 0;
  read[HELD] = () => value;
  read.set = (next) => {
    read[LOST] = false;
    if (equal(value, next)) return;
    value = next;
    read[VERSION] += 1;
    if (!checking) changed();
  };
  read.update = (change) => read.set(change(unwatched(read)));
  read.asReadonly = () => readable(() => read());
  return read;
}

/**
 * A value that follows its source (a function, or an object with source and computation): what is
 * set holds until the source changes, then the value is worked out from the source again. A source
 * that makes a new list or object each time it is read has not changed while the signals it read have
 * not, as the framework works it out again only then; one that gives a query's list has changed once
 * the list has, for here it stays the same list (Found).
 */
export function linked(spec) {
  const { source, computation = (value) => value } = typeof spec === 'function' ? { source: spec } : spec;
  let seen = UNSET;
  let value;
  let sources = new Map();
  const follow = () => {
    const now = new Map();
    const next = watched(now, source);
    for (const signal of now.keys()) noteRead(signal);
    const same = now.size > 0 && now.size === sources.size && [...now].every(([signal, version]) => sources.has(signal) && sources.get(signal) === version);
    if (!same && (!Object.is(next, seen) || next instanceof Found)) {
      value = computation(next, seen === UNSET ? undefined : { source: seen, value });
      seen = next;
      read[VERSION] += 1;
    }
    sources = now;
  };
  const read = readable(() => {
    follow();
    noteRead(read);
    if (read[LOST]) markRead();
    return value;
  });
  read[LOST] = false;
  read[VERSION] = 0;
  read.set = (next) => {
    follow();
    read[LOST] = false;
    if (Object.is(value, next)) return;
    value = next;
    read[VERSION] += 1;
    if (!checking) changed();
  };
  read.update = (change) => read.set(change(unwatched(read)));
  read.asReadonly = () => readable(() => read());
  return read;
}

/** A value worked out from others each time it is read. */
export const derived = (compute) => readable(() => compute());

/**
 * A query for one part, a required one too: until the runtime sets what it finds (fill), reading it
 * gives nothing and marks the check under way, as a lost member does. An effect that read it runs
 * again once it holds a part.
 */
export const unfound = () => {
  const read = cell(undefined);
  read[LOST] = true;
  return read;
};
unfound.required = unfound;

/** A value read by calling it that its copy's props set; or, for a model, its own code too. */
function settable(initial, transform, model) {
  let value = initial;
  const read = readable(() => {
    noteRead(read);
    if (value === UNSET) throw lost();
    return value;
  });
  read[VERSION] = 0;
  read[SET] = (next) => {
    value = typeof transform === 'function' ? transform(next) : next;
    read[VERSION] += 1;
  };
  if (!model) return read;
  read[TO] = null;
  read.set = (next) => {
    if (Object.is(value, next)) return;
    value = next;
    read[VERSION] += 1;
    if (!checking) changed();
    if (typeof read[TO] === 'function') read[TO](next);
  };
  read.update = (change) => read.set(change(value));
  read.asReadonly = () => readable(() => value);
  return read;
}
export const given = (initial, options) => settable(initial, options?.transform, false);
given.required = (options) => settable(UNSET, options?.transform, false);
export const twoWay = (initial) => settable(initial, undefined, true);
twoWay.required = () => settable(UNSET, undefined, true);

/**
 * A stream as a library of streams takes one: itself under the interop key, and piped through its
 * operators, each of which lifts it (lift) to a stream that hands each subscriber to the operator
 * with this one, as the library's own streams do.
 */
class Stream {
  ['@@observable']() {
    return this;
  }
  asObservable() {
    return this;
  }
  lift(operator) {
    return new Lifted(this, operator);
  }
  pipe(...operators) {
    return operators.reduce((source, operator) => operator(source), this);
  }
}

class Lifted extends Stream {
  constructor(source, operator) {
    super();
    this.source = source;
    this.operator = operator;
  }
  subscribe(observer) {
    const subscriber = subscriberOf(observer);
    subscriber.add(this.operator.call(subscriber, this.source));
    return subscriber;
  }
}

/**
 * An observer (a function, or what has next, error and complete) as the subscriber an operator is
 * handed, which the library takes as one of its own: it passes on what it is sent until it ends, and
 * then ends what was added to it.
 */
function subscriberOf(observer) {
  const to = typeof observer === 'function' ? { next: observer } : (observer ?? {});
  const ends = [];
  const subscriber = {
    closed: false,
    next(value) {
      if (!subscriber.closed) to.next?.(value);
    },
    error(error) {
      if (!subscriber.closed) to.error?.(error);
      subscriber.unsubscribe();
    },
    complete() {
      if (!subscriber.closed) to.complete?.();
      subscriber.unsubscribe();
    },
    add(end) {
      if (end) ends.push(end);
    },
    remove() {},
    unsubscribe() {
      if (subscriber.closed) return;
      subscriber.closed = true;
      for (const end of ends) {
        if (typeof end === 'function') end();
        else end.unsubscribe();
      }
    },
  };
  return subscriber;
}

/**
 * What a class emits: the copy's callback props hear it, by the output each is for (a class may give
 * one stream under two), and each that subscribes.
 */
export class Emitter extends Stream {
  constructor() {
    super();
    this.listeners = [];
    this[TO] = new Map();
  }
  emit(value) {
    for (const listen of this.observers) listen(value);
  }
  next(value) {
    this.emit(value);
  }
  /** All that hear it: a class emits nothing where none does. */
  get observers() {
    return [...this[TO].values(), ...this.listeners];
  }
  subscribe(next) {
    const listen = typeof next === 'function' ? next : (value) => next?.next?.(value);
    this.listeners.push(listen);
    return {
      unsubscribe: () => {
        this.listeners = this.listeners.filter((one) => one !== listen);
      },
    };
  }
}
export const sender = () => new Emitter();

/** An input's text as a switch, and as a number. */
export const flag = (value) => (typeof value === 'boolean' ? value : value !== null && value !== undefined && value !== 'false');
export const count = (value, fallback = Number.NaN) =>
  !Number.isNaN(Number.parseFloat(value)) && !Number.isNaN(Number(value)) ? Number(value) : fallback;`;
