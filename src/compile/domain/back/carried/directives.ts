// The directives of the package a copy's view makes on its elements, as the class runtime
// (`runtime.ts`) gives them. The view marks such an element (`directed`) with what its template
// binds to each directive's inputs, by the directive's class's name in the carried file's
// `directives`, and with the mark of the name its template gives it, when it gives one. On the
// element's first drawing each directive is made with the element as its host, inside the copy that
// draws it, given its inputs and to that copy's view queries that ask for it, kept by that copy for
// the content queries of the copies the element stands in (`contained`), and its hooks run; each
// drawing after gives it the inputs that changed, and puts back the classes code put on the element
// that the drawing of its own classes dropped; once the element has left the page, its end hook
// runs. Until it is used, a directive adds nothing. Part of the runtime's one script: `started`,
// `giveInputs`, `run`, `kept`, `viewed`, `later` and `changed` are the runtime's; a copy's own
// element keeps its classes the same way (`keepClasses`, `noted`).

/** The directives' part of the class runtime's script. */
export const DIRECTIVES = `/** The holders of the directives made on each element, by their class's name. */
const placed = new WeakMap();

/** The directive name of carried made on node, given inputs, inside the copy whose instance is instance. */
function placedOn(carried, instance, name, node, inputs) {
  const Made = carried.directives[name];
  const owner = kept.get(instance);
  const parents = owner?.line ?? [];
  const holder = started({ ...carried, make: () => new Made() }, node, inputs, changed, parents);
  if (holder.instance !== null) {
    owner?.directives.push(holder);
    viewed(holder.instance, parents, []);
    for (const hook of carried.hooks.shown) run(holder.instance, hook, []);
    for (const effect of holder.effects) effect();
  }
  return holder;
}

/** The classes each such element was drawn with last, and all it held as its next drawing began. */
const classed = new WeakMap();

/**
 * Puts back on node each class code put there that the drawing just dropped: a drawing writes only
 * the classes the view draws, and a directive's code writes its own on the same element.
 */
function keepClasses(node) {
  const now = node.getAttribute('class') ?? '';
  const worn = classed.get(node);
  if (worn !== undefined && worn.before === now) return;
  if (worn !== undefined) node.classList.add(...worn.before.split(' ').filter((name) => name !== '' && !worn.drawn.includes(name)));
  classed.set(node, { drawn: now.split(' '), before: now });
}

/** Notes all the classes node holds, as its next drawing begins. */
function noted(node) {
  const worn = classed.get(node);
  if (worn !== undefined) worn.before = node.getAttribute('class') ?? '';
}

/**
 * The mark of an element of the view that makes directives of the package: bound gives what the
 * template binds to each one's inputs, by its class's name. instance: the copy's, or null when its
 * class is not carried. mark: the mark of the name the template gives the element (refer), when it
 * gives one.
 */
export function directed(carried, instance, bound, mark) {
  let at = null;
  return (node) => {
    mark?.(node);
    if (node === null) {
      const left = at;
      noted(left);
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
    keepClasses(node);
    const own = placed.get(node) ?? new Map();
    placed.set(node, own);
    for (const [name, inputs] of Object.entries(bound)) {
      const holder = own.get(name);
      if (holder === undefined) own.set(name, placedOn(carried, instance, name, node, inputs));
      else if (holder.instance !== null) giveInputs(holder, inputs, false);
    }
  };
}`;
