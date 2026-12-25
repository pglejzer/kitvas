// What a copy hands the instance of its carried class at each drawing, as the class runtime
// (`runtime.ts`) does it: the props it is given, each by the member of its input, and the callbacks
// of its outputs; a template it is given by its reference name fills the content queries that ask
// for that name (`templateGiven`). Part of the runtime's one script: `run`, `starts`, `guarded`, `drawnCopy`,
// `templateGiven`, `Emitter`, `SET` and `TO` are the runtime's.

/** The inputs' and outputs' part of the class runtime's script. */
export const INPUTS = `/**
 * What an input of the instance holds once given value: what its transform makes of it ($transforms),
 * or value itself where it has none here (a signal input's own call does it) or none that runs.
 */
function transformed(instance, name, value) {
  let made = value;
  guarded(() => {
    const transform = instance.constructor.$transforms?.()[name];
    if (transform !== undefined) made = transform.call(instance, value);
  });
  return made;
}

/** The mark of an object or a list a template writes (written, of the kit's helpers). */
const WRITTEN = Symbol.for('written');

/**
 * True when an input given value holds it already. The framework hands what a template writes
 * ([] or {}) as the same object while its parts hold the same values, so one written anew at a
 * drawing is the one before it as long as they do.
 */
function sameInput(last, value) {
  if (Object.is(last, value)) return true;
  if (![last, value].every((one) => typeof one === 'object' && one !== null && Object.hasOwn(one, WRITTEN))) return false;
  const names = Object.keys(value);
  return names.length === Object.keys(last).length && names.every((name) => Object.hasOwn(last, name) && sameInput(last[name], value[name]));
}

/**
 * The copy's props given to the instance (a copy as its drawn instance, drawnCopy), each that changed, then the changes
 * hook, and at a later drawing the check hook. A prop never takes the place of a method of its class (the copy's own prop of its open state may share one's name).
 * Each input in inputs is bound: one bound to nothing is given nothing, as the framework gives it; one not bound is not there.
 * True when one changed.
 */
function giveInputs(holder, inputs, first) {
  const changes = {};
  for (const [name, value] of Object.entries(inputs).map(([key, given]) => [key, drawnCopy(given)])) {
    if (!first && sameInput(holder.last[name], value)) continue;
    // A template given by its reference name (#name) is no input: it fills the queries that ask for it.
    if (name.startsWith('#')) {
      if (value === undefined) continue;
      holder.last[name] = value;
      guarded(() => templateGiven(holder.instance, name.slice(1), value));
      continue;
    }
    const { instance } = holder;
    const held = transformed(instance, name, value);
    const before = name in holder.last ? transformed(instance, name, holder.last[name]) : undefined;
    changes[name] = { previousValue: before, currentValue: held, firstChange: first, isFirstChange: () => first };
    holder.last[name] = value;
    guarded(() => {
      const member = instance[name];
      if (typeof member === 'function' && SET in member) member[SET](held);
      else if (typeof member !== 'function' || Object.hasOwn(instance, name)) instance[name] = held;
    });
  }
  const moved = Object.keys(changes).length > 0;
  if (moved) starts(holder, holder.carried.hooks.changes, [changes]);
  if (!first) run(holder.instance, holder.carried.hooks.check, []);
  return moved;
}

/** Each output of the instance (or a model's change) handed the copy's callback prop. */
function connect(instance, events) {
  for (const [name, callback] of Object.entries(events)) {
    guarded(() => {
      const own = instance[name];
      const model = name.endsWith('Change') ? instance[name.slice(0, -6)] : undefined;
      if (own instanceof Emitter) {
        if (typeof callback === 'function') own[TO].set(name, callback);
        else own[TO].delete(name);
      } else if (typeof model === 'function' && TO in model) model[TO] = callback;
    });
  }
}`;
