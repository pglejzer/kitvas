// The content queries of a carried class, as the class runtime (`runtime.ts`) fills them: each copy
// drawn in the content of a copy (what a slot of its view draws, `projected`) is given to the
// instance of that copy where a query of its class or a class it extends asks for it (`$queries`,
// kept from the framework's declarations), once it is drawn, and the copies are drawn again. What
// its own view draws is not its content. A list query holds an empty list from the start, as the
// framework's does. Part of the runtime's one script: `Emitter`, `changed` and React's functions
// are the runtime's.

/** The content queries' part of the class runtime's script. */
export const QUERIES = `/**
 * The copies a list query found, in order, read as the framework's list of them; carried code that
 * makes one of its own makes this.
 */
export class Found extends Array {
  static get [Symbol.species]() {
    return Array;
  }
  changes = new Emitter();
  get first() {
    return this[0];
  }
  get last() {
    return this[this.length - 1];
  }
  toArray() {
    return [...this];
  }
  notifyOnChanges() {
    this.changes.emit(this);
  }
}

/**
 * True when a query asks for the instance child: its predicate is the child's class or one it
 * extends, or a token the child's own providers give as the child.
 */
function asks(predicate, child) {
  try {
    if (typeof predicate === 'function' && child instanceof predicate) return true;
    const own = child.constructor.$providers;
    if (typeof own !== 'function') return false;
    return [own()]
      .flat(Number.POSITIVE_INFINITY)
      .some((one) => one !== null && typeof one === 'object' && one.provide === predicate && typeof one.useExisting === 'function' && child instanceof one.useExisting);
  } catch {
    // A predicate the kit could not carry asks for nothing.
    return false;
  }
}

/**
 * The queries of the instance's class and the classes it extends, of the list kept under name: the
 * content queries ($queries) or the view queries ($viewQueries); those that cannot be worked out left out.
 */
function queriesOf(instance, name) {
  const all = [];
  for (let at = instance.constructor; typeof at === 'function'; at = Object.getPrototypeOf(at)) {
    if (!Object.hasOwn(at, name)) continue;
    try {
      all.push(...at[name]());
    } catch {
      // Not carried.
    }
  }
  return all;
}

/** The instances whose content a part is drawn in, through a slot of their copy's view. */
const CONTENT = createContext([]);

function Projected({ of, children }) {
  const outer = useContext(CONTENT);
  return createElement(CONTENT.Provider, { value: [...outer, of] }, children);
}

/** What a slot of a copy's view draws, as the content of the copy's instance. */
export function projected(instance, value) {
  return instance === null || value === undefined || value === null ? value : createElement(Projected, { of: instance }, value);
}

/** Each list query of the instance's class, content or view, an empty list until something is given to it. */
function lists(instance) {
  for (const { propertyName, first } of [...queriesOf(instance, '$queries'), ...queriesOf(instance, '$viewQueries')])
    if (!first) instance[propertyName] ??= new Found();
}

/**
 * Gives the instance child to each of parents it is drawn in the content of (content) whose class
 * has a content query that asks for it; the copies are drawn again when one is given.
 */
function found(child, parents, content) {
  for (const parent of parents) {
    if (!content.includes(parent)) continue;
    for (const { propertyName, first, predicate } of queriesOf(parent, '$queries')) {
      if (!asks(predicate, child)) continue;
      if (first) parent[propertyName] ??= child;
      else (parent[propertyName] ??= new Found()).push(child);
      changed();
    }
  }
}`;
