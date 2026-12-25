// The element a copy that carries its class draws, as the class runtime (`runtime.ts`) gives it to
// that class: on a page it is the class's host from the class's first step, so the copy draws it
// alone first and its class is made on it; the parts drawn inside it then find the copy's instance
// as their parent, and what the class's code writes on it stays as the copy draws again. A copy
// given to another as a prop stands for its instance drawn on the page. Part of the runtime's one
// script: `PARENTS`, `kept`, `instances`, `holders`, `unmade`, `keepClasses`, `noted`,
// `drawnElsewhere`, `ownsContent`, `opened` and `replaced` are the runtime's.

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
 * after its parent's, and after the directives the view that draws the copy makes on its element
 * (directed), which give the class what they provide. One on a template its parent draws (parts is
 * 'template') leaves an element there that draws nothing and may stand anywhere, a table too: the
 * framework leaves a comment. A part on a template (partOf) stands whole
 * where its template is drawn, and while it is drawn there (drawnElsewhere), nothing stands here;
 * nor once a parent whose view draws the template, or does not (parts), found it (taken), unless its
 * own code draws it (place). A part on the page whose view's template something draws holds nothing
 * itself: what it is given shows where that is drawn. Nor does one whose view is only templates
 * (parts) once a query of a parent found it (asked): the parent decides where, and whether, they are
 * drawn. A copy whose class took its element off the page as it
 * started stands in a node off the page (out), so its class still has an element, and what draws its
 * view's template finds the copy. panel: what the view of a part only its trigger opens draws, which
 * is what its template draws. held: what the template its class keeps draws, where that stands in its
 * view beside what the view draws in place. After it all stands what the class, or a directive the
 * view makes, opened from code (opened).
 */
export function asParent(instance, element, parts, panel, held) {
  const holder = instance === null ? undefined : kept.get(instance);
  if (holder === undefined) {
    if (unmade === null) return element;
    const { drawn, carried } = unmade;
    const own = element.props.ref ?? null;
    const given = own?.of === carried ? own.outer : own;
    const ref = (node) => {
      drawn.current = node;
      handTo(given, node);
    };
    const alone = parts === 'template' ? createElement('template', { ref }) : cloneElement(element, { ref }, null);
    return createElement(PARENTS.Provider, { value: [] }, alone);
  }
  holder.forward = element.props.ref ?? null;
  const own = cloneElement(element, { ref: attacher(holder) });
  // What a template draws somewhere else (Drawn): what its view draws, or the whole part on a template.
  holder.view = holder.template === undefined ? (panel ?? element.props.children) : own;
  holder.held = held;
  const left = holder.template !== undefined && holder.place === null && holder.taken;
  if (drawnElsewhere(holder) || (parts && left)) return null;
  const elsewhere = holder.drawers.size > 0 || (parts && holder.asked);
  const emptied = elsewhere && ownsContent(holder);
  const drawn = drawnElsewhere(holder) ? null : emptied ? cloneElement(own, {}, null) : own;
  return createElement(PARENTS.Provider, { value: holder.line }, holder.out === undefined ? drawn : createPortal(drawn, holder.out), ...opened(holder));
}

/**
 * What a copy drawn open draws in place of its element: inside its class as in that element
 * (asParent), so nothing while its class waits to be made.
 */
export function asOpened(instance, panel) {
  if (instance === null) return unmade === null ? panel : null;
  return createElement(PARENTS.Provider, { value: kept.get(instance).line }, panel);
}

/**
 * Hands the element a copy draws to its holder at each drawing, and to the ref the copy was given:
 * a view query or a name of a template that finds the element finds the copy's instance. The
 * classes code put on it that the drawing dropped are put back (keepClasses), and what the class's
 * code appended to it before the copy drew what is inside stands after that. The first one of a class
 * made from code takes the place of the element the class was made on (replaced).
 */
const attacher = (holder) => (node) => {
  if (node === null) noted(holder.node);
  else {
    keepClasses(node);
    if (holder.first !== null) replaced(holder, node);
    node.append(...holder.early.splice(0));
    instances.set(node, holder.instance);
    Object.assign(node, MOVED);
    holder.ref.nativeElement = node;
  }
  holder.node = node;
  handTo(holder.forward, node);
};

/**
 * What React calls on a copy's element to put a node before another and to take one out: a node the
 * class's code moved deeper into the element (a text it wrapped) is found where it is now.
 */
const MOVED = {
  insertBefore(added, before) {
    let at = before;
    while (at !== null && at.parentNode !== this && this.contains(at)) at = at.parentNode;
    return Node.prototype.insertBefore.call(this, added, at);
  },
  removeChild(child) {
    return Node.prototype.removeChild.call(this.contains(child) ? child.parentNode : this, child);
  },
};

/** Hands node to ref, a function or an object that holds it; nothing when ref is none. */
function handTo(ref, node) {
  if (typeof ref === 'function') ref(node);
  else if (ref !== null && typeof ref === 'object') ref.current = node;
}`;
