// The framework's values as the class runtime (`runtime.ts`) gives them to carried code: a value
// read by calling it (a signal, an input, a model) and what a class emits (an output). Part of the
// runtime's one script: `markRead` and `changed` are the runtime's.

/** The framework's values, a part of the class runtime's script. */
export const VALUES = `const SIGNAL = Symbol('signal');
const SET = Symbol('given');
const TO = Symbol('to');
/** A required input or model no one gave: reading it marks the check under way. */
const UNSET = Symbol('unset');
/** On a signal whose value a failed step may have set: reading it marks the check under way. */
const LOST = Symbol('lost');

function readable(read) {
  read[SIGNAL] = true;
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
    if (read[LOST]) markRead();
    return value;
  });
  read[LOST] = false;
  read.set = (next) => {
    read[LOST] = false;
    if (equal(value, next)) return;
    value = next;
    changed();
  };
  read.update = (change) => read.set(change(read()));
  read.asReadonly = () => readable(() => read());
  return read;
}

/** A value worked out from others each time it is read. */
export const derived = (compute) => readable(() => compute());

/** A value read by calling it that its copy's props set; or, for a model, its own code too. */
function settable(initial, transform, model) {
  let value = initial;
  const read = readable(() => {
    if (value !== UNSET) return value;
    markRead();
    return undefined;
  });
  read[SET] = (next) => {
    value = typeof transform === 'function' ? transform(next) : next;
  };
  if (!model) return read;
  read[TO] = null;
  read.set = (next) => {
    if (Object.is(value, next)) return;
    value = next;
    changed();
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

/** What a class emits: the copy's callback prop hears it, and each that subscribes. */
export class Emitter {
  constructor() {
    this.listeners = [];
    this[TO] = null;
  }
  emit(value) {
    if (typeof this[TO] === 'function') this[TO](value);
    for (const listen of [...this.listeners]) listen(value);
  }
  next(value) {
    this.emit(value);
  }
  /** What a library of streams asks of a value it takes as one (the interop key): the emitter itself. */
  ['@@observable']() {
    return this;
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
export const sender = () => new Emitter();`;
