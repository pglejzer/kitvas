// What a carried class reaches of its copy's own view, as the class runtime (`runtime.ts`) gives
// it. An element the template names (`#name`) is marked by the view (`refer`): a view query that
// asks for that name finds it, as the framework's handle of it (`nativeElement`), each time the copy
// is drawn; one on a copy finds that copy's instance. A view query that asks for a class or a token
// is given each copy the view draws that it asks for, once drawn: what a slot of the view draws is
// content, not the view. The template's own reads of a name (`carry`) take the element itself, or
// the instance; a read inside the loop that draws the named element takes the one of its own turn
// (`named`). A name given by an export name (`#name="exportName"`) stands for the directive made there
// (`standing`). What is given the instance of a part by such a name is drawn once that part stands
// (`awaited`), and a named template its class keeps is found by its name too (`fragmentOf`). A query
// its class declares as a signal is read by calling it (`queried`, `fill`, `listOf`). Part of the
// runtime's one script: `kept`, `HOST`, `asks`, `queriesOf`, `queried`, `fill`, `listOf`, `gone`,
// `offPage`, `placed`, `changed`, `run`, `guarded` and React's functions are the runtime's.

/** The view queries' part of the class runtime's script. */
export const VIEW_QUERIES = `/** The instance of the copy that draws each element, by that element (attacher). */
const instances = new WeakMap();
/** The framework's handle of an element, made once for each. */
const handles = new WeakMap();

function handleOf(node) {
  if (!handles.has(node)) handles.set(node, new HOST(node));
  return handles.get(node);
}

/**
 * True while node stands on the page, in the content of a copy drawn off it (offPage), or where its
 * copy draws it off the page as its class took it off (out), the drawing that moves it there
 * included, where it stands nowhere and its copy has none in its place yet.
 */
function stands(node) {
  const root = node.getRootNode();
  if (node.isConnected || offPage.has(root)) return true;
  const of = kept.get(instances.get(node));
  return of?.out !== undefined && (of.out === root || (root === node && of.node === null && !of.ended));
}

/**
 * The mark of an element of the copy's view the template names: where its class finds it. Only one
 * that stands is new to its queries: any other is never found (marked), and is marked again on each
 * drawing, which would draw the copies again without end. name: the element's own, or null; reads:
 * each name of a directive on it, with the directive's class.
 */
export function refer(instance, name, reads = {}) {
  const holder = instance === null ? undefined : kept.get(instance);
  if (holder === undefined) return undefined;
  for (const [one, directive] of Object.entries(reads)) holder.reads.set(one, directive);
  const names = [...(name === null ? [] : [name]), ...Object.keys(reads)];
  return (node) => {
    if (node === null) return;
    for (const one of names) {
      const nodes = holder.refs.get(one) ?? new Set();
      if (!nodes.has(node) && stands(node)) holder.fresh = true;
      holder.refs.set(one, nodes.add(node));
    }
  };
}

/** Two elements in the page's order. */
const inPage = (a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

/** The elements of the holder's view the name marks that stand, in the page's order. */
function marked(holder, name) {
  const nodes = holder.refs.get(name);
  if (nodes === undefined) return [];
  for (const node of nodes) if (!stands(node)) nodes.delete(node);
  return [...nodes].sort(inPage);
}

/**
 * What a name of the holder's view stands for, in the page's order: the directive a template shown
 * somewhere else gives it (elsewhere); on each element it marks, the directive it names there, or
 * the instance of the copy drawn there, or the element.
 */
function standing(holder, name) {
  const shown = holder.shows.get(name);
  if (shown !== undefined) return [shown];
  const directive = holder.reads.get(name);
  return marked(holder, name).flatMap((node) =>
    directive === undefined ? [instances.get(node) ?? node] : (placed.get(node)?.get(holder.carried.directives[directive])?.instance ?? []),
  );
}

/**
 * What the template reads by a name it gives, at a place among the things that name stands for;
 * undefined before it is drawn.
 */
function referenced(instance, name, at) {
  const holder = kept.get(instance);
  return holder === undefined ? undefined : standing(holder, name)[at];
}

/**
 * What the template reads by a name it gives an element of a loop, at a turn of that loop: each turn
 * draws one element of that name, so the one at that turn's place among them.
 */
export function named(instance, name, at) {
  return instance === null ? undefined : referenced(instance, name, at);
}

/**
 * What reads the instances of parts (values, undefined for one not made yet), at its first drawing
 * before they stand: nothing, and the copy (of) draws again at once, when every part of that drawing
 * has its class; drawn from then on, whatever stands.
 */
function Awaits({ of, values, children }) {
  const waited = useRef(false);
  const waits = !waited.current && values.includes(undefined);
  useLayoutEffect(() => {
    waited.current = true;
    if (waits) kept.get(of).redraw();
  });
  return waits ? null : children;
}

/** What the view draws with the instances of parts it names, made with them, as the framework makes the whole view before it binds. A server's render waits for none. */
export function awaited(instance, values, drawn) {
  return instance === null || typeof window === 'undefined' ? drawn : createElement(Awaits, { of: instance, values }, drawn);
}

/**
 * The template name of the copy's view, drawn by draw with the context it is called with: a view
 * query of its class that asks for that name finds it, one function for good that draws as the view
 * drew last (refreshView). The view itself calls draw.
 */
export function fragmentOf(instance, name, draw) {
  const holder = instance === null ? undefined : kept.get(instance);
  if (holder === undefined) return draw;
  const own = holder.shows.get(name) ?? ((context) => own.draw(context));
  own.draw = draw;
  holder.shows.set(name, own);
  return draw;
}

/**
 * The queries of the holder's instance without the parts that have left (left), and its view queries
 * that ask for names given what the names mark now: the first, or a list in the page's order whose
 * change it announces. When something is marked anew or a query changes, the copies are drawn again,
 * so what reads it is worked out again.
 */
function refreshView(holder) {
  const { instance } = holder;
  if (instance === null) return;
  left([instance]);
  let moved = holder.fresh;
  holder.fresh = false;
  for (const query of queriesOf(instance, '$viewQueries')) {
    if (!Array.isArray(query.predicate)) continue;
    // The template of the copy's view marks no element: its query holds what templated gave it, but
    // for one the view draws too (fragmentOf), which is only a part of that view.
    if (query.propertyName === holder.carried.viewTemplate && !query.predicate.some((name) => holder.shows.has(name))) continue;
    // One that reads the element (read) is given its handle, whatever stands there.
    const now = query.predicate
      .flatMap((name) => (query.read === HOST ? marked(holder, name) : standing(holder, name)))
      .map((one) => (one instanceof Node ? handleOf(one) : one));
    if (query.first) {
      if (queried(instance, query) === now[0]) continue;
      if (tooSoon(instance, query, now[0])) continue;
      guarded(() => fill(instance, query, now[0]));
    } else {
      const list = listOf(instance, query);
      if (list.length === now.length && list.every((one, at) => one === now[at])) continue;
      list.reset(now);
      // What the class hears of the change may fail: what it sets is lost.
      guarded(() => list.notifyOnChanges());
    }
    moved = true;
  }
  if (moved) changed();
}

/** The static view queries of instance that find by a name of its template what is not drawn yet. */
const undrawn = (instance) =>
  queriesOf(instance, '$viewQueries').filter(
    (query) => query.static === true && Array.isArray(query.predicate) && (queried(instance, query) ?? null) === null,
  );

/** What the class of instance, or one it extends, declares by name: a method, a getter, a setter; undefined for none. */
function inClass(instance, name) {
  let kind = Object.getPrototypeOf(instance);
  while (kind !== null && !Object.hasOwn(kind, name)) kind = Object.getPrototypeOf(kind);
  return kind === null || kind === Object.prototype ? undefined : Object.getOwnPropertyDescriptor(kind, name);
}

/** The words of the code of a hook of instance, and of each method and getter of its class it names, in turn. */
function wordsOf(instance, hook) {
  const words = new Set([hook]);
  for (const word of words) {
    const own = inClass(instance, word);
    for (const next of String(own?.get ?? own?.value ?? '').split(/[^\\w$]+/)) words.add(next);
  }
  return words;
}

/** Whether a query of instance gives the part one, which has yet to start (arrive), to a setter of its class: that reads the part there and then, so it is given it later, as the framework fills a view's queries. */
const tooSoon = (instance, query, one) => arrived.has(kept.get(one)) && inClass(instance, query.propertyName)?.set !== undefined;

/**
 * Whether the code of a hook of the holder's instance needs what is not drawn yet: it, or what it
 * calls of its class, reads by name a static view query, or (the last start hook, called once the
 * content has started) a content query, that nothing answers yet (a hook that hears a list's changes
 * itself is told of each part as it starts); or, told of its first inputs, it asks for a check of
 * the view, which the framework draws there, so its view queries hold what the view draws from then on.
 */
function readsDrawn({ instance, carried }, hook) {
  const words = String(instance[hook]).split(/[^\\w$]+/);
  const reached = wordsOf(instance, hook);
  const checks = hook === carried.hooks.changes && words.includes('detectChanges');
  const inContent = hook === carried.hooks.start.at(-1) && queriesOf(instance, '$queries').some(
    (query) =>
      reached.has(query.propertyName) &&
      (query.first ? (queried(instance, query) ?? null) === null : !words.includes('changes') && listOf(instance, query).length === 0),
  );
  if (inContent || (checks && queriesOf(instance, '$viewQueries').length > 0)) return true;
  return undrawn(instance).some((query) => reached.has(query.propertyName));
}

/**
 * Runs the own effects of a class just made for the first time: now, or with the hooks that wait
 * when a static view query, which the framework fills before any effect, finds nothing yet.
 */
function effective(holder) {
  const runs = () => {
    for (const effect of holder.effects) if (effect.again) effect();
  };
  if (undrawn(holder.instance).length > 0) holder.waiting.push(runs);
  else runs();
}

/**
 * Runs a hook the framework calls as the class of holder starts; until the class has started, the
 * first that needs what is drawn (readsDrawn), and those after it, wait until that is (arrive).
 * A server's render draws no view to wait for.
 */
function starts(holder, hook, args) {
  const waits = typeof window !== 'undefined' && !holder.shown && (holder.waiting.length > 0 || readsDrawn(holder, hook));
  const runs = () => run(holder.instance, hook, args);
  if (waits) holder.waiting.push(runs);
  else runs();
}

/**
 * Gives the instance child to the view queries that ask for it of the copy whose own view draws it:
 * the nearest it stands in that it is not drawn in the content of. A list holds it in the page's
 * order of their elements, as the framework lists a view's (one drawn later may stand before),
 * without those that have left the page (gone), and announces the change. A query that reads the element (read) is given the handle of the child's.
 */
function viewed(child, parents, content) {
  const parent = parents.find((one) => !content.includes(one));
  if (parent === undefined) return;
  for (const query of queriesOf(parent, '$viewQueries')) {
    if (Array.isArray(query.predicate) || !asks(query.predicate, child)) continue;
    const given = query.read === HOST ? kept.get(child).ref : child;
    if (query.first) {
      const fills = () => {
        const before = queried(parent, query);
        if (before === undefined || before === null || gone(before)) fill(parent, query, given);
      };
      if (tooSoon(parent, query, child)) kept.get(child).waiting.push(fills);
      else fills();
    } else {
      const list = listOf(parent, query);
      const elementOf = (one) => (kept.get(one)?.ref ?? one).nativeElement;
      list.reset([...list.filter((one) => !gone(one)), given].sort((a, b) => inPage(elementOf(a), elementOf(b))));
      // What the class hears of the change may fail: what it sets is lost.
      guarded(() => list.notifyOnChanges());
    }
    changed();
  }
}`;
