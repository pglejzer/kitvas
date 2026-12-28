// The content queries of a carried class, as the class runtime (`runtime.ts`) fills them: each copy
// drawn in the content of a copy (what a slot of its view draws, `projected`) is given to the
// instance of that copy where a query of its class or a class it extends asks for it (`$queries`,
// kept from the framework's declarations), once it is drawn, and the copies are drawn again; a list
// query announces each change. What its own view draws is not its content. A directive made on an
// element of its content (`directed`) is given to it the same way, each time the copy is drawn
// (`contained`); one made on an element inside that of a directive of the same view is given to that
// directive (`around`). A list query holds an empty list once its first inputs are given, as the framework's does. What a
// copy is given that no slot of its view draws at the moment (the parts it keeps, `stand.queried`,
// and what a slot inside an element its view does not draw now takes) is drawn off the page as its
// content (`apart`): the framework's queries see all a component is given, drawn or not. Each item
// its view reads for a part it keeps reads that part's instance once its class keeps it (`keptBy`).
// A template the copy is given by its reference name fills each query that asks for that name
// (`templateGiven`). A query its class declares as a signal holds a signal of what it is given,
// which the class's code calls (`queried`, `fill`, `listOf`). Part of the runtime's one script:
// `Emitter`, `LOST`, `HOST`, `changed`, `endedOn`, `guarded`, `kept`, `placed`,`shielded`, `again`, `readable`, `isSignal`, `noteRead`,
// `TEMPLATE`, `partOf`, `VERSION` and React's functions are the runtime's.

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
  get(index) {
    return this[index];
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
 * Gives a query of the instance value: a signal query a signal of it, which its class's code calls,
 * set where its class made one for one part (unfound); an effect that reads a list there runs again
 * once the list holds other copies, and a linked signal's source is seen to read it (linked).
 */
function fill(instance, { propertyName, isSignal }, value) {
  const held = isSignal ? instance[propertyName] : undefined;
  if (typeof held === 'function' && LOST in held) return held.set(value);
  const given = isSignal
    ? readable(() => {
        noteRead(value instanceof Found ? value : given);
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

/** What a copy (of, its holder) is given, unless a slot drew it by now: one in a template shown somewhere else draws after the copy itself. */
const Left = ({ of, value }) => (of.slotted.has(value) ? null : value);

/** Each signal query for one part of the instance's content that has found none holds nothing, as in the framework, and is unfound (lost) no more. */
function foundNone(instance) {
  for (const query of queriesOf(instance, '$queries'))
    if (query.first && query.isSignal && queried(instance, query) === undefined) fill(instance, query, undefined);
}

/** The nodes off the page the content of copies is drawn in (apart): a part there stands, with its own view. */
const offPage = new WeakSet();

/**
 * What a copy is given (its children, what each slot of its view takes) that no slot of its view
 * drew in this drawing (Left), drawn off the page as the content of the copy's instance: the classes of the
 * parts there start inside it and its content queries find them. Once the view draws one in a slot,
 * it stands there and no longer here. A copy given nothing has nothing to find (foundNone).
 */
export function apart(instance, given) {
  const holder = kept.get(instance);
  if (holder === undefined) return null;
  if (given.every((value) => value === undefined || value === null)) {
    if (holder.slotted.size === 0) foundNone(instance);
    return null;
  }
  // A server's render draws nothing off the page.
  if (typeof window === 'undefined') return null;
  const left = given.map((value, at) => (value === undefined || value === null ? null : createElement(Left, { key: at, of: holder, value })));
  if (holder.apart === undefined) offPage.add((holder.apart = document.createElement('div')));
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

/** Every query of the instance's class, content and view. */
const allQueries = (instance) => [...queriesOf(instance, '$queries'), ...queriesOf(instance, '$viewQueries')];

/** Each list query of the instance's class, content or view, an empty list until something is given to it. */
function lists(instance) {
  for (const query of allQueries(instance))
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

/** The holder of what a query was given: a part's instance, the handle of its element, or its template (Drawn). */
const holderOf = (one) => kept.get(one) ?? one?.props?.of;

/** True for what a query was given of a copy that has left the page. */
const gone = (one) => holderOf(one)?.ended === true;

/** The instances whose content queries look in what the copy of instance is given: its own, and the directives' made on its element (placed). */
const askers = (instance) => [
  ...new Set([instance, ...[...(placed.get(kept.get(instance)?.ref?.nativeElement)?.values() ?? [])].flatMap((holder) => holder.instance ?? [])]),
];

/**
 * Gives the instance child to each of parents it is drawn in the content of (content), and to the
 * directives on its element (askers), whose class has a content query that asks for it; the copies
 * are drawn again when one is given. A part whose
 * copy has left the page (one that stood off the page until a slot drew it) gives its place to the
 * one found now. A first query that holds a part keeps it, and the one found now is that part
 * drawn once more (again). A query that reads the element (read) is given the handle of the child's,
 * and one that reads the template the one the child stands on (partOf). A list tells of a part whose
 * start hooks wait for its content (starts) once they have run: the framework starts a part first.
 */
function found(child, parents, content) {
  for (const parent of parents.filter((one) => content.includes(one)).flatMap((one) => askers(one)))
    if (parent !== child) foundBy(parent, child, queriesOf(parent, '$queries'));
}

/** Gives child to those of queries, the content queries of the class of parent, that ask for it, as found says. */
function foundBy(parent, child, queries) {
  for (const query of queries) {
    if (!asks(query.predicate, child)) continue;
    kept.get(child).asked = true;
    // What a static query holds its class read as it started, before its content was drawn.
    if (query.static !== true) kept.get(child).taken = true;
    const holder = kept.get(child);
    const given = query.read === HOST ? holder.ref : query.read === TEMPLATE ? partOf(holder) : child;
    if (query.first) {
      const before = queried(parent, query);
      if (before === undefined || before === null || gone(before)) fill(parent, query, given);
      else again(child, before);
    } else {
      const list = listOf(parent, query);
      list.reset([...list.filter((one) => !gone(one)), given]);
      // What the class hears of the change may fail: what it sets is lost.
      const tells = () => guarded(() => list.notifyOnChanges());
      if (holder.waiting.length > 0) holder.waiting.push(tells);
      else tells();
    }
    changed();
  }
}

/**
 * The directive of made, just made on an element of a view, finds those of others, made on elements
 * of that view, that its content queries ask for on an element inside its own, and is given to those
 * whose element it stands in: one right inside it, or deeper where the query asks for descendants.
 */
function around(made, others) {
  const pairs = others.flatMap((one) => [[made, one], [one, made]]);
  for (const [outer, inner] of pairs) {
    const [node, within] = [outer.ref.nativeElement, inner.ref.nativeElement];
    if (inner.ended || node === within || !node.contains(within)) continue;
    const queries = queriesOf(outer.instance, '$queries').filter((query) => query.descendants === true || within.parentElement === node);
    if (!queries.some((query) => asks(query.predicate, inner.instance))) continue;
    inner.within.add(outer.instance);
    foundBy(outer.instance, inner.instance, queries);
  }
}

/**
 * A copy drawn inside parents has left: the queries of each parent still drawn, content or view, drop it: one for a
 * single part holds nothing, a list announces the change. The one a slot or a template draws in its place was found
 * before it left.
 */
function left(parents) {
  for (const parent of parents.flatMap((one) => askers(one))) {
    if (gone(parent)) continue;
    for (const query of allQueries(parent)) {
      if (query.first) {
        if (!gone(queried(parent, query))) continue;
        guarded(() => fill(parent, query, undefined));
        changed();
        continue;
      }
      const list = listOf(parent, query);
      if (!list.some(gone)) continue;
      list.reset(list.filter((one) => !gone(one)));
      // What the class hears of the change may fail: what it sets is lost.
      guarded(() => list.notifyOnChanges());
      changed();
    }
  }
}

/**
 * Gives the holder's instance each directive made on an element of its content: one the copy whose
 * view draws it (the nearest it stands in that it is not drawn in the content of) made on an element
 * inside its own, or on one that stands off the page as its content (apart), once, in the order they
 * were made. One given before whose element this drawing took away (its slot moved) ends first, so a
 * query takes the one made in its place.
 */
function contained(holder, content) {
  if (holder.instance === null || holder.node === null) return;
  const drawer = holder.line.slice(1).find((one) => !content.includes(one));
  for (const one of kept.get(drawer)?.directives ?? []) {
    const node = one.ref.nativeElement;
    if (one.within.has(holder.instance)) {
      endedOn(node);
      continue;
    }
    if (!holder.node.contains(node) && !holder.apart?.contains(node)) continue;
    one.within.add(holder.instance);
    found(one.instance, [holder.instance], [holder.instance]);
  }
}`;
