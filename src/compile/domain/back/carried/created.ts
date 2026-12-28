// A component a class's code makes itself (`createComponent` of the place its views are drawn in, or
// of the framework), as the class runtime (`runtime.ts`) gives it. The code reads the instance and
// its element at once, so the class is made then, on an element of its tag that stands off the page
// (`first`), its injects answered by the injector the code hands it; the copy of that class is drawn
// with that instance (`HANDED`, `useCarried`) by the copy whose place it was made in, or, made in
// none, by one React root of the runtime (`aside`), and the element React draws takes the place of
// the first one, wherever the code put it, with what the code wrote on it. Each copy whose code can
// make one hands the runtime the copies of those classes (`makes`), so a page bundles no other. A
// class one of whose view queries the framework answers as it makes it (static) is drawn as the code
// first reads its instance, where React lets it. Part of the runtime's one script: `constructed`, `ended`, `endsOf`,
// `queriesOf`, `placeOf`, `placed`, `opened`, `later`, `changed`, `drawnNow`, `holders`, `HANDLE`,
// `ROOT`, `createRoot` and React's functions are the runtime's.

/** The part of the class runtime's script that draws the components a class's code makes. */
export const CREATED = `/** The copies of the classes the code of the page's copies can make, each with its tag, read as one is made: a copy may name one that names it. */
const offered = [];
export const makes = (read) => {
  offered.unshift(read);
};

/** The holder of a class made from code, handed to the copy that is to draw it (useCarried). */
const HANDED = createContext(null);

/** What stands for a copy where code makes something in the place of none: its own React root draws it. */
let root = null;
const aside = {
  carried: null,
  instance: null,
  ref: null,
  from: ROOT,
  line: [],
  place: null,
  directives: [],
  redraw() {
    root ??= createRoot(document.createElement('div'));
    root.render(createElement(Fragment, null, ...opened(aside)));
  },
};

/** The framework's own maker of a component, in no place: with the injector it is handed. */
export function create(type, options) {
  aside.place ??= placeOf(aside);
  return aside.place.createComponent(type, { injector: options?.elementInjector ?? options?.environmentInjector });
}

/**
 * The component of the class type made in the place of holder, as the framework's handle of it; its
 * view is given to the place (add). With an injector, the class finds there what it asks for, else
 * where the place stands. Nothing for a class whose copy no copy hands (makes).
 */
function createdIn(holder, type, injector, add) {
  const [copy, tag] = offered.flatMap((read) => read()).find(([one]) => one.$carried.type === type) ?? [];
  if (copy === undefined) return {};
  const element = document.createElement(tag);
  const made = constructed(copy.$carried, element, changed, injector === undefined ? (holder.line ?? holder.from.parents) : [], injector);
  if (made.instance === null) return {};
  const heard = [];
  element.addEventListener = (...args) => heard.push(args);
  made.first = { element, heard };
  // In a place on an element it stands after that element, as the framework puts it, until the code
  // puts it elsewhere; in that of a template (views.ts), where the template stands.
  const host = holder.ref?.nativeElement;
  const onElement = host instanceof Element;
  if (onElement) host.after(element);
  if (holder === aside) holders.add(aside);
  const drawnFirst = queriesOf(made.instance, '$viewQueries').some((query) => query.static);
  const given = {};
  const { onDestroy } = endsOf(made);
  const view = add({
    context: {},
    // Drawn where the element stands at its first drawing, and there from then on.
    marker: onElement || holder === aside ? { get parentNode() { return (made.into ??= element.parentNode ?? document.createElement('div')); }, remove() {} } : null,
    get template() {
      return createElement(HANDED.Provider, { value: made }, createElement(copy, { ...given }));
    },
    get rootNodes() {
      return [made.ref.nativeElement];
    },
    onDestroy,
    end() {
      ended(made);
      element.remove();
    },
  });
  return {
    get instance() {
      // What a static query of it finds is read as soon as the element stands where the code puts it.
      if (drawnFirst && made.node === null && element.parentNode !== null) drawnNow();
      return made.instance;
    },
    location: made.ref,
    hostView: view,
    changeDetectorRef: HANDLE,
    onDestroy,
    destroy: () => view.destroy(),
    setInput(name, value) {
      given[name] = value;
      later(changed);
    },
  };
}

/**
 * The element React drew for a class made from code takes the place of the one the class was made on
 * (first), with what code wrote on it by then: its classes, styles, attributes, listeners, what it
 * put inside, and the directives made there with the class.
 */
function replaced(holder, node) {
  const { element, heard } = holder.first;
  holder.first = null;
  for (const { name, value } of element.attributes) if (name !== 'class' && name !== 'style' && !node.hasAttribute(name)) node.setAttribute(name, value);
  node.classList.add(...element.classList);
  for (const name of element.style) node.style.setProperty(name, element.style.getPropertyValue(name), element.style.getPropertyPriority(name));
  for (const args of heard) node.addEventListener(...args);
  node.append(...element.childNodes);
  const own = placed.get(element) ?? new Map();
  placed.set(node, own);
  for (const { ref } of own.values()) ref.nativeElement = node;
  element.replaceWith(node);
}`;
