// The element a copy that carries its class draws, as the class runtime (`runtime.ts`) gives it to
// that class: the parts drawn inside it find the copy's instance as their parent, and what the class
// writes on its host (a detached element of the copy's tag, made before the copy is drawn) is put on
// it after each render; once drawn, that element is its host. A copy given to another as a prop
// stands for its instance drawn on the page. Part of the runtime's one script: `PARENTS`, `kept`,
// `instances` and `holders` are the runtime's.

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

/** The copy's element: the parts drawn inside it find the copy's instance as a parent. */
export function asParent(instance, element) {
  const holder = instance === null ? undefined : kept.get(instance);
  if (holder === undefined) return element;
  holder.forward = element.props.ref ?? null;
  holder.drawn = typeof element.props.className === 'string' ? element.props.className.split(' ') : [];
  return createElement(PARENTS.Provider, { value: holder.line }, cloneElement(element, { ref: holder.attach }));
}

/**
 * Hands the element a copy draws to its holder, and to the ref the copy was given; from then on
 * the class finds it as its host, so what it reads there is the page's, and a view query or a name
 * of a template that finds the element finds the copy's instance.
 */
const attacher = (holder) => (node) => {
  holder.node = node;
  if (node !== null) instances.set(node, holder.instance);
  if (node !== null && holder.ref !== null) holder.ref.nativeElement = node;
  const forward = holder.forward;
  if (typeof forward === 'function') forward(node);
  else if (forward !== null && typeof forward === 'object') forward.current = node;
};

/**
 * What the class wrote on its host, put on the element its copy draws: each inline style, each
 * attribute the element lacks, each class (one it put there that the host dropped leaves, unless
 * the copy draws it), and each node appended to the host, moved there.
 */
function mirror(holder) {
  const { host, node } = holder;
  if (host === null || node === null) return;
  for (let at = 0; at < host.style.length; at += 1) {
    const name = host.style.item(at);
    node.style.setProperty(name, host.style.getPropertyValue(name), host.style.getPropertyPriority(name));
  }
  for (const name of host.getAttributeNames())
    if (name !== 'style' && name !== 'class' && !node.hasAttribute(name)) node.setAttribute(name, host.getAttribute(name) ?? '');
  for (const name of [...holder.classes])
    if (!host.classList.contains(name) && !holder.drawn.includes(name)) {
      node.classList.remove(name);
      holder.classes.delete(name);
    }
  for (const name of host.classList)
    if (!node.classList.contains(name)) {
      node.classList.add(name);
      holder.classes.add(name);
    }
  while (host.firstChild !== null) node.appendChild(host.firstChild);
}`;
