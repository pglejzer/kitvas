// The directives of the package a copy's view makes on its elements, as the class runtime
// (`runtime.ts`) gives them. The view marks such an element (`directed`) with what its template
// binds to each directive's inputs, by the directive's class's name in the carried file's
// `directives`, and with the mark of the name its template gives it, when it gives one. On the
// element's first drawing each directive is made with the element as its host, inside the copy that
// draws it, given its inputs and to that copy's view queries that ask for it, kept by that copy for
// the content queries of the copies the element stands in (`contained`), and its hooks run; each
// drawing after gives it the inputs that changed, runs again its effects whose signals changed, and puts back the classes code put on the element
// that the drawing of its own classes dropped; each drawing adds the classes its host binds, as it
// answers them (`HOST_CLASSES`), and takes off those it gave last and no more; once the element has
// left the page, its end hook
// runs. The listeners the template sets on a directive's outputs hear them, from its making on.
// The directives the framework makes on a class's host with it (its host directives) are made on
// that element before the class, which is given them when it asks (`hostedOn`), and the mark of
// the element finds them made. Until it is used, a directive adds nothing. A pipe of the package the
// view uses is made once for each place of the view, inside the copy (`piped`). Part of the runtime's one script: `started`,
// `giveInputs`, `connect`, `run`, `rechecked`, `kept`, `viewed`, `later`, `changed`, `drawing`, `valueOf` and `handTo` are the
// runtime's; a copy's own element keeps its classes the same way (`keepClasses`, `noted`).

/**
 * The key, among what the view gives a directive, of the function that answers the classes the
 * directive's host binds, given the directive made on the element and what reads a member of it by
 * its value (`valueOf`): no input can be named so.
 */
export const HOST_CLASSES = '[class]';

/** The directives' part of the class runtime's script. */
export const DIRECTIVES = `const HOST_CLASSES = ${JSON.stringify(HOST_CLASSES)};

/** The holders of the directives made on each element, by their class's name. */
const placed = new WeakMap();

/**
 * The directive name of carried made on node, given inputs and the listeners of its outputs (heard),
 * inside the copy whose instance is instance: its outputs reach them before its later hooks run.
 */
function placedOn(carried, instance, name, node, inputs, heard) {
  const Made = carried.directives[name];
  const owner = kept.get(instance);
  const parents = owner?.line ?? [];
  const holder = started({ ...carried, type: Made }, node, inputs, changed, parents);
  if (holder.instance !== null) {
    connect(holder.instance, heard);
    owner?.directives.push(holder);
    viewed(holder.instance, parents, []);
    for (const hook of carried.hooks.shown) run(holder.instance, hook, []);
    for (const effect of holder.effects) effect();
  }
  return holder;
}

/**
 * The instances of the directives the framework makes on the host of the class of carried with it
 * (its host directives, $hostDirectives), each made first on element, given nothing, and kept with
 * those made there; one already made there is that one. The later hooks and effects of each made
 * here run with the class's (effects).
 */
function hostedOn(carried, element, redraw, parents, effects) {
  let types = [];
  try {
    types = carried.type.$hostDirectives?.() ?? [];
  } catch {
    // A list the kit could not work out makes nothing.
  }
  if (types.length === 0 || element === null) return [];
  const own = placed.get(element) ?? new Map();
  placed.set(element, own);
  const found = [];
  for (const type of types) {
    const known = own.get(type.name);
    const holder = known ?? started({ ...carried, type }, element, {}, redraw, parents);
    own.set(type.name, holder);
    if (holder.instance === null) continue;
    found.push(holder.instance);
    if (known === undefined)
      effects.push(() => {
        for (const hook of carried.hooks.shown) run(holder.instance, hook, []);
        for (const effect of holder.effects) effect();
      });
  }
  return found;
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
 * template binds to each one's inputs, by its class's name; heard, the listeners the template sets
 * on each one's outputs, by its class's name, then by the output's member. instance: the copy's, or
 * null when its class is not carried. mark: the mark of the name the template gives the element
 * (refer), when it gives one; on a copy's own element, the ref the copy was given (handTo).
 */
export function directed(carried, instance, bound, heard, mark) {
  let at = null;
  return (node) => {
    handTo(mark, node);
    if (node === null) {
      const left = at;
      noted(left);
      // The element is marked again each drawing: its directives end only once it is off the page.
      later(() => {
        const own = placed.get(left);
        if (own === undefined || left.isConnected) return;
        placed.delete(left);
        for (const holder of own.values()) ended(holder);
      });
      return;
    }
    at = node;
    keepClasses(node);
    const own = placed.get(node) ?? new Map();
    placed.set(node, own);
    const classes = [];
    for (const [name, given] of Object.entries(bound)) {
      const { [HOST_CLASSES]: classesOf, ...reads } = given;
      // What is bound is read as the view draws, though once its element is: a method of the class it
      // calls there asks for no drawing of its own, as a template's read starts no check in the framework.
      const held = drawing;
      drawing = true;
      let inputs;
      try {
        inputs = Object.fromEntries(Object.entries(reads).map(([input, read]) => [input, read()]));
      } finally {
        drawing = held;
      }
      const holder = own.get(name);
      const listens = heard[name] ?? {};
      if (holder === undefined) own.set(name, placedOn(carried, instance, name, node, inputs, listens));
      else if (holder.instance !== null) {
        giveInputs(holder, inputs, false);
        connect(holder.instance, listens);
        rechecked(holder.instance, carried.hooks);
        // Its effects run again on what changed since they last read it, as a class's do.
        for (const effect of holder.effects) effect.again?.();
      }
      const made = own.get(name).instance;
      if (classesOf !== undefined && made !== null) classes.push(...hostClasses(classesOf, made));
    }
    // A class a host gave at the last drawing and gives no more leaves. A copy's element is marked
    // by its own view and by the view that draws the copy: each keeps its own.
    const gave = hosted.get(node) ?? new Map();
    hosted.set(node, gave);
    node.classList.remove(...(gave.get(carried) ?? []).filter((one) => !classes.includes(one)));
    node.classList.add(...classes);
    gave.set(carried, classes);
  };
}

/** The holders of the pipes made for each copy, by its instance (by its carried file where it has none), then by name and place. */
const pipes = new WeakMap();

/**
 * The instance of the pipe name of carried that the copy whose instance is instance uses at place,
 * made once for that place of the copy's view inside it, so what it injects is reached from there;
 * null when it could not start. It ends with the copy (useCarried).
 */
export function piped(carried, instance, name, place) {
  const own = pipes.get(instance ?? carried) ?? new Map();
  pipes.set(instance ?? carried, own);
  const key = name + ' ' + place;
  if (!own.has(key)) own.set(key, started({ ...carried, type: carried.directives[name] }, null, {}, () => undefined, kept.get(instance)?.line ?? []));
  return own.get(key).instance;
}

/** The classes the hosts of the directives on each element gave it at its last drawing, by carried. */
const hosted = new WeakMap();

/** The classes the host of the directive made binds, as that directive answers them. */
function hostClasses(classesOf, made) {
  try {
    return String(classesOf(made, (name) => valueOf(made, name)) ?? '').split(' ').filter((name) => name !== '');
  } catch {
    // A class the directive's code cannot answer yet adds nothing.
    return [];
  }
}`;
