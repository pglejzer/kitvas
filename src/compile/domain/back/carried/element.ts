// The element a copy that carries its class draws, as the class runtime (`runtime.ts`) gives it to
// that class: on a page it is the class's host from the class's first step, so the copy draws it
// alone first and its class is made on it; the parts drawn inside it then find the copy's instance
// as their parent, and what the class's code writes on it stays as the copy draws again. A copy
// given to another as a prop stands for its instance drawn on the page. Part of the runtime's one
// script: `PARENTS`, `kept`, `instances`, `holders`, `unmade`, `keepClasses`, `noted` and
// `drawnElsewhere` are the runtime's.

/** The copy's element, a part of the class runtime's script. */
export const ELEMENT = `/**
 * What a prop given to a copy's class stands for: a copy (a function that carries its class,
 * $carried) stands for the instance of that copy drawn on the page, undefined until it is drawn;
 * any other value for itself.
 */
function drawnCopy(value) {
  const carried = typeof value === 'function' ? Object.getOwnPropertyDescriptor(value, '$carried')?.value : undefined;
  if (carried === undefined) return value;
  for (const holder of holders) if (holder.carried === carried && holder.instance !== null) return holder.instance;
  return undefined;
}

/**
 * The copy's element: the parts drawn inside it find the copy's instance as a parent. While its
 * class waits for it (unmade), the element alone, with nothing inside: a part's class is made
 * after its parent's. A part on a template (partOf) stands whole where its template is drawn, and
 * while it is drawn there (drawnElsewhere), nothing stands here. A part on the page whose view's
 * template something draws holds nothing itself: what it is given shows where that is drawn.
 */
export function asParent(instance, element) {
  const holder = instance === null ? undefined : kept.get(instance);
  if (holder === undefined)
    return unmade === null ? element : createElement(PARENTS.Provider, { value: [] }, cloneElement(element, { ref: unmade }, null));
  holder.forward = element.props.ref ?? null;
  const own = cloneElement(element, { ref: attacher(holder) });
  // What a template draws somewhere else (Drawn): what its view draws, or the whole part on a template.
  holder.view = holder.template === undefined ? element.props.children : own;
  if (drawnElsewhere(holder)) return null;
  const emptied = holder.template === undefined && holder.drawers.size > 0 && holder.node?.isConnected;
  return createElement(PARENTS.Provider, { value: holder.line }, emptied ? cloneElement(own, {}, null) : own);
}

/**
 * Hands the element a copy draws to its holder at each drawing, and to the ref the copy was given:
 * a view query or a name of a template that finds the element finds the copy's instance. The
 * classes code put on it that the drawing dropped are put back (keepClasses), and what the class's
 * code appended to it before the copy drew what is inside stands after that.
 */
const attacher = (holder) => (node) => {
  if (node === null) noted(holder.node);
  else {
    keepClasses(node);
    node.append(...holder.early.splice(0));
    instances.set(node, holder.instance);
    holder.ref.nativeElement = node;
  }
  holder.node = node;
  handTo(holder.forward, node);
};

/** Hands node to ref, a function or an object that holds it; nothing when ref is none. */
function handTo(ref, node) {
  if (typeof ref === 'function') ref(node);
  else if (ref !== null && typeof ref === 'object') ref.current = node;
}`;
