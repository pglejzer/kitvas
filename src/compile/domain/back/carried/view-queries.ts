// What a carried class reaches of its copy's own view, as the class runtime (`runtime.ts`) gives
// it. An element the template names (`#name`) is marked by the view (`refer`): a view query that
// asks for that name finds it, as the framework's handle of it (`nativeElement`), each time the copy
// is drawn; one on a copy finds that copy's instance. A view query that asks for a class or a token
// is given each copy the view draws that it asks for, once drawn: what a slot of the view draws is
// content, not the view. The template's own reads of a name (`carry`) take the element itself, or
// the instance; a read inside the loop that draws the named element takes the one of its own turn
// (`named`). A query its class declares as a signal is read by calling it (`queried`, `fill`,
// `listOf`). Part of the runtime's one script: `kept`, `HOST`, `asks`, `queriesOf`, `queried`,
// `fill`, `listOf`, `changed` and `guarded` are the runtime's.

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
 * The mark of an element of the copy's view the template names: where its class finds it. Only one
 * on the page is new to its queries: one off it is never found (marked), and is marked again on each
 * drawing, which would draw the copies again without end.
 */
export function refer(instance, name) {
  const holder = instance === null ? undefined : kept.get(instance);
  if (holder === undefined) return undefined;
  return (node) => {
    if (node === null) return;
    const nodes = holder.refs.get(name) ?? new Set();
    if (!nodes.has(node) && node.isConnected) holder.fresh = true;
    holder.refs.set(name, nodes.add(node));
  };
}

/** Two elements in the page's order. */
const inPage = (a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

/** The elements of the holder's view the name marks that are on the page, in the page's order. */
function marked(holder, name) {
  const nodes = holder.refs.get(name);
  if (nodes === undefined) return [];
  for (const node of nodes) if (!node.isConnected) nodes.delete(node);
  return [...nodes].sort(inPage);
}

/**
 * What the template reads by a name it gives, of the elements that name marks the one at a place
 * among them: the instance of the copy drawn there, or the element; undefined before it is drawn.
 */
function referenced(instance, name, at) {
  const holder = kept.get(instance);
  const node = holder === undefined ? undefined : marked(holder, name)[at];
  return node === undefined ? undefined : (instances.get(node) ?? node);
}

/**
 * What the template reads by a name it gives an element of a loop, at a turn of that loop: each turn
 * draws one element of that name, so the one at that turn's place among them.
 */
export function named(instance, name, at) {
  return instance === null ? undefined : referenced(instance, name, at);
}

/**
 * The view queries of the holder's instance that ask for names given what the names mark now: the
 * first, or a list in the page's order whose change it announces. When something is marked anew or a
 * query changes, the copies are drawn again, so what reads it is worked out again.
 */
function refreshView(holder) {
  const { instance } = holder;
  if (instance === null) return;
  let moved = holder.fresh;
  holder.fresh = false;
  for (const query of queriesOf(instance, '$viewQueries')) {
    // The template of the copy's view marks no element: its query holds what templated gave it.
    if (!Array.isArray(query.predicate) || query.propertyName === holder.carried.viewTemplate) continue;
    const now = query.predicate.flatMap((name) => marked(holder, name)).map((node) => instances.get(node) ?? handleOf(node));
    if (query.first) {
      if (queried(instance, query) === now[0]) continue;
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

/**
 * Gives the instance child to the view queries that ask for it of the copy whose own view draws it:
 * the nearest it stands in that it is not drawn in the content of. A list holds it in the page's
 * order of their elements, as the framework lists a view's: one drawn later may stand before.
 */
function viewed(child, parents, content) {
  const parent = parents.find((one) => !content.includes(one));
  if (parent === undefined) return;
  for (const query of queriesOf(parent, '$viewQueries')) {
    if (Array.isArray(query.predicate) || !asks(query.predicate, child)) continue;
    if (query.first) {
      const before = queried(parent, query);
      if (before === undefined || before === null) fill(parent, query, child);
    } else {
      const list = listOf(parent, query);
      list.reset([...list, child].sort((a, b) => inPage(kept.get(a).ref.nativeElement, kept.get(b).ref.nativeElement)));
    }
    changed();
  }
}`;
