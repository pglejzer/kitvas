// The directives of the package a copy's view makes on its elements, as the class runtime
// (`runtime.ts`) gives them. The view marks such an element (`directed`) with what its template
// binds to each directive's inputs, by the directive's class's name in the carried file's
// `directives`. On the element's first drawing each directive is made with the element as its host,
// inside the copy that draws it, given its inputs and to that copy's view queries that ask for it,
// and its hooks run; each drawing after gives it the inputs that changed; once the element has left
// the page, its end hook runs. Until it is used, a directive adds nothing. Part of the runtime's one
// script: `started`, `giveInputs`, `run`, `kept`, `viewed`, `later` and `changed` are the runtime's.

/** The directives' part of the class runtime's script. */
export const DIRECTIVES = `/** The holders of the directives made on each element, by their class's name. */
const placed = new WeakMap();

/** The directive name of carried made on node, given inputs, inside the copy whose instance is instance. */
function placedOn(carried, instance, name, node, inputs) {
  const Made = carried.directives[name];
  const parents = kept.get(instance)?.line ?? [];
  const holder = started({ ...carried, make: () => new Made() }, node, inputs, changed, parents);
  if (holder.instance !== null) {
    viewed(holder.instance, parents, []);
    for (const hook of carried.hooks.shown) run(holder.instance, hook, []);
    for (const effect of holder.effects) effect();
  }
  return holder;
}

/**
 * The mark of an element of the view that makes directives of the package: bound gives what the
 * template binds to each one's inputs, by its class's name. instance: the copy's, or null when its
 * class is not carried.
 */
export function directed(carried, instance, bound) {
  let at = null;
  return (node) => {
    if (node === null) {
      const left = at;
      // The element is marked again each drawing: its directives end only once it is off the page.
      later(() => {
        const own = placed.get(left);
        if (own === undefined || left.isConnected) return;
        placed.delete(left);
        for (const holder of own.values()) if (holder.instance !== null) run(holder.instance, carried.hooks.end, []);
      });
      return;
    }
    at = node;
    const own = placed.get(node) ?? new Map();
    placed.set(node, own);
    for (const [name, inputs] of Object.entries(bound)) {
      const holder = own.get(name);
      if (holder === undefined) own.set(name, placedOn(carried, instance, name, node, inputs));
      else if (holder.instance !== null) giveInputs(holder, inputs, false);
    }
  };
}`;
