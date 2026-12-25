// The content queries of a carried class, as the class runtime (`runtime.ts`) fills them: each copy
// drawn in the content of a copy (what a slot of its view draws, `projected`) is given to the
// instance of that copy where a query of its class or a class it extends asks for it (`$queries`,
// kept from the framework's declarations), once it is drawn, and the copies are drawn again; a list
// query announces each change. What its own view draws is not its content. A directive made on an
// element of its content (`directed`) is given to it the same way, each time the copy is drawn
// (`contained`). A list query holds an empty list once its first inputs are given, as the framework's does. What a
// copy is given that no slot of its view draws at the moment (the parts it keeps, `stand.queried`,
// and what a slot inside an element its view does not draw now takes) is drawn off the page as its
// content (`apart`): the framework's queries see all a component is given, drawn or not. Each item
// its view reads for a part it keeps reads that part's instance once its class keeps it (`keptBy`).
// A template the copy is given by its reference name fills each query that asks for that name
// (`templateGiven`). A query its class declares as a signal holds a signal of what it is given,
// which the class's code calls (`queried`, `fill`, `listOf`). Part of the runtime's one script:
// `Emitter`, `changed`, `guarded`, `kept`, `shielded`, `again`, `readable`, `isSignal`, `noteRead`,
// `VERSION` and React's functions are the runtime's.

/** The content queries' part of the class runtime's script. */
export const QUERIES = `/**
 * The copies a list query found, in order, read as the framework's list of them; carried code that
 * makes one of its own makes this. A signal query's list is a signal: each new set of copies moves
 * its version on, so an effect that read it runs again.
 */
export class Found extends Array {
  static get [Symbol.species]() {
    return Array;
  }
  [VERSION] = 0;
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
  reset(items) {
    this.splice(0, this.length, ...items);
    this[VERSION] += 1;
  }
  notifyOnChanges() {
    this.changes.emit(this);
  }
}

/**
 * True when a query asks for the instance child, as the framework matches one: its predicate is the
 * child's own class, or a token the child's own providers give as the child. A class the child only
 * extends is not asked for.
 */
function asks(predicate, child) {
  try {
    if (typeof predicate === 'function' && child.constructor === predicate) return true;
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
 * A query a class declares again for a member a class it extends queries is that class's own: one
 * query fills one member, so each part stands in its list once.
 */
function queriesOf(instance, name) {
  const all = [];
  for (let at = instance.constructor; typeof at === 'function'; at = Object.getPrototypeOf(at)) {
    if (!Object.hasOwn(at, name)) continue;
    try {
      all.push(...at[name]().filter((one) => !all.some((seen) => seen.propertyName === one.propertyName)));
    } catch {
      // Not carried.
    }
  }
  return all;
}

/**
 * What the queries of each instance were given, by member, where the member does not read it back:
 * its class only sets it (a setter with no getter), or its setter threw.
 */
const unread = new WeakMap();

/** What a query of the instance holds: a signal query's, read by calling it, as its class's code reads it. */
function queried(instance, { propertyName, isSignal }) {
  const own = unread.get(instance);
  if (own?.has(propertyName)) return own.get(propertyName);
  const value = instance[propertyName];
  return isSignal && typeof value === 'function' ? value() : value;
}

/**
 * Gives a query of the instance value: a signal query a signal of it, which its class's code calls;
 * an effect that reads a list there runs again once the list holds other copies.
 */
function fill(instance, { propertyName, isSignal }, value) {
  const given = isSignal
    ? readable(() => {
        if (value instanceof Found) noteRead(value);
        return value;
      })
    : value;
  const own = unread.get(instance) ?? new Map();
  unread.set(instance, own);
  own.set(propertyName, value);
  instance[propertyName] = given;
  if (instance[propertyName] === given) own.delete(propertyName);
}

/** The list a list query of the instance holds; an empty one given it when it holds none. */
function listOf(instance, query) {
  const held = queried(instance, query);
  if (held !== undefined && held !== null) return held;
  const list = new Found();
  fill(instance, query, list);
  return list;
}

/** The instances whose content a part is drawn in, through a slot of their copy's view. */
const CONTENT = createContext([]);

function Projected({ of, children }) {
  const outer = useContext(CONTENT);
  return createElement(CONTENT.Provider, { value: [...outer, of] }, children);
}

/** What a slot of a copy's view draws, as the content of the copy's instance; noted as drawn (apart). */
export function projected(instance, value) {
  if (instance === null || value === undefined || value === null) return value;
  kept.get(instance)?.slotted.add(value);
  return createElement(Projected, { of: instance }, value);
}

/**
 * What a copy is given (its children, what each slot of its view takes) that no slot of its view
 * drew in this drawing, drawn off the page as the content of the copy's instance: the classes of the
 * parts there start inside it and its content queries find them. Once the view draws one in a slot,
 * it stands there and no longer here. A copy given nothing has nothing to find: each of its signal
 * queries for one part then holds nothing, as in the framework, and is unfound (lost) no more.
 */
export function apart(instance, given) {
  const holder = kept.get(instance);
  if (holder === undefined || typeof document === 'undefined') return null;
  if (holder.slotted.size === 0 && given.every((value) => value === undefined || value === null))
    for (const query of queriesOf(instance, '$queries'))
      if (query.first && query.isSignal && queried(instance, query) === undefined) fill(instance, query, undefined);
  const left = given.map((value, at) => (value === undefined || value === null || holder.slotted.has(value) ? null : createElement(Fragment, { key: at }, value)));
  holder.apart ??= document.createElement('div');
  return createPortal(createElement(Projected, { of: instance }, left), holder.apart);
}

/**
 * The items a copy reads for the parts it keeps: once its class keeps their instances under member,
 * each item reads its part's instance as the view may use it (shielded: a method runs on the instance
 * itself, so its code meets the part its class keeps), and what that holds nothing of from the item
 * the copy made of the part's props.
 */
export function keptBy(instance, member, items) {
  const held = instance?.[member];
  const parts = isSignal(held) ? held() : held;
  if (!Array.isArray(parts)) return items;
  return items.map((item, at) => {
    const part = parts[at];
    if (part === undefined) return item;
    const shown = shielded(part);
    return new Proxy(part, { get: (_own, name) => shown[name] ?? item[name] });
  });
}

/** Each list query of the instance's class, content or view, an empty list until something is given to it. */
function lists(instance) {
  for (const query of [...queriesOf(instance, '$queries'), ...queriesOf(instance, '$viewQueries')])
    if (!query.first) listOf(instance, query);
}

/**
 * Gives each content query of the instance's class that asks for a template by the reference name
 * ref the template the copy is given by that name.
 */
function templateGiven(instance, ref, template) {
  for (const query of queriesOf(instance, '$queries'))
    if (Array.isArray(query.predicate) && query.predicate.includes(ref)) fill(instance, query, template);
}

/** True for the instance of a copy that has left the page. */
const gone = (one) => kept.get(one)?.ended === true;

/**
 * Gives the instance child to each of parents it is drawn in the content of (content) whose class
 * has a content query that asks for it; the copies are drawn again when one is given. A part whose
 * copy has left the page (one that stood off the page until a slot drew it) gives its place to the
 * one found now. A first query that holds a part keeps it, and the one found now is that part
 * drawn once more (again).
 */
function found(child, parents, content) {
  for (const parent of parents) {
    if (!content.includes(parent)) continue;
    for (const query of queriesOf(parent, '$queries')) {
      if (!asks(query.predicate, child)) continue;
      if (query.first) {
        const before = queried(parent, query);
        if (before === undefined || before === null || gone(before)) fill(parent, query, child);
        else again(child, before);
      } else {
        const list = listOf(parent, query);
        list.reset([...list.filter((one) => !gone(one)), child]);
        // What the class hears of the change may fail: what it sets is lost.
        guarded(() => list.notifyOnChanges());
      }
      changed();
    }
  }
}

/**
 * Gives the holder's instance each directive made on an element of its content: one the copy whose
 * view draws it (the nearest it stands in that it is not drawn in the content of) made on an element
 * inside its own, once, in the order they were made.
 */
function contained(holder, content) {
  if (holder.instance === null || holder.node === null) return;
  const drawer = holder.line.slice(1).find((one) => !content.includes(one));
  for (const one of kept.get(drawer)?.directives ?? []) {
    if (one.within.has(holder.instance) || !holder.node.contains(one.ref.nativeElement)) continue;
    one.within.add(holder.instance);
    found(one.instance, [holder.instance], [holder.instance]);
  }
}`;
