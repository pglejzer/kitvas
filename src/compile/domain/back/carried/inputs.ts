// What a copy hands the instance of its carried class at each drawing, as the class runtime
// (`runtime.ts`) does it: the props it is given, each by the member of its input, and the callbacks
// of its outputs; a template it is given by its reference name fills the content queries that ask
// for that name (`templateGiven`). Part of the runtime's one script: `run`, `guarded`, `drawnCopy`,
// `templateGiven`, `Emitter`, `SET` and `TO` are the runtime's.

/** The inputs' and outputs' part of the class runtime's script. */
export const INPUTS = `/**
 * The copy's props given to the instance (a copy as its drawn instance, drawnCopy), each that changed, then the changes
 * hook, and at a later drawing the check hook. A prop never takes the place of a method of its class (the copy's own prop of its open state may share one's name).
 * Each input in inputs is bound: one bound to nothing is given nothing, as the framework gives it; one not bound is not there.
 */
function giveInputs(holder, inputs, first) {
  const changes = {};
  for (const [name, value] of Object.entries(inputs).map(([key, given]) => [key, drawnCopy(given)])) {
    if (!first && Object.is(holder.last[name], value)) continue;
    // A template given by its reference name (#name) is no input: it fills the queries that ask for it.
    if (name.startsWith('#')) {
      if (value === undefined) continue;
      holder.last[name] = value;
      guarded(() => templateGiven(holder.instance, name.slice(1), value));
      continue;
    }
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
  if (!first) run(holder.instance, holder.carried.hooks.check, []);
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
}`;
