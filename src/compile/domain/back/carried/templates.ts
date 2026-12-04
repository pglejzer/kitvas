// A template of a copy's view as a value its class holds, and where a class's code draws one, as
// the class runtime (`runtime.ts`) gives them. A first view query that asks for the framework's
// template is given, before the class's start hooks, the template of its copy's view: drawn
// anywhere, it draws what that copy's view draws, inside that copy, and again each time the copy is
// drawn. A class that asks for the place its views are drawn in gets one: a view its code makes
// there of such a template shows where the copy's view has its outlet (`outlet`), whose directive
// (the first class a view query of the copy's class asks for that asks for that place as it starts)
// is made there, inside the copy; until its code draws something, the outlet draws what the copy is
// given to draw there. A place of a class whose copy's view has no outlet shows nothing. Part of
// the runtime's one script: `started`, `run`, `viewed`, `queriesOf`, `kept`, `later`, `changed`,
// `isClass`, `PARENTS`, `TEMPLATE` and React's functions are the runtime's.

/** The templates' part of the class runtime's script. */
export const TEMPLATES = `/** What a template of the holder's copy draws wherever it is drawn: that copy's view, inside that copy. */
function Drawn({ of }) {
  const [, setTick] = useState(0);
  useLayoutEffect(() => {
    const redraw = () => setTick((tick) => tick + 1);
    of.drawers.add(redraw);
    return () => {
      of.drawers.delete(redraw);
    };
  }, [of]);
  return createElement(PARENTS.Provider, { value: of.line }, ...[of.view].flat());
}

/** Gives each first view query of the holder's class that asks for the framework's template the template of its copy's view. */
function templated(holder) {
  for (const { propertyName, first, predicate } of queriesOf(holder.instance, '$viewQueries'))
    if (first && predicate === TEMPLATE) holder.instance[propertyName] = createElement(Drawn, { of: holder });
}

/** The place a class's views are drawn in: each view its code makes there, and what shows them. */
function placeOf() {
  const place = {
    views: [],
    show: null,
    createEmbeddedView(template) {
      const view = { template };
      place.views.push(view);
      place.show?.();
      return view;
    },
    clear() {
      place.views.length = 0;
      place.show?.();
    },
  };
  return place;
}

/**
 * The directive of the outlet of the owner's view, made inside the owner's copy: the first class a
 * view query of the owner's class asks for that asks, as it starts, for the place its views are
 * drawn in. Null when there is none.
 */
function outletOf(owner) {
  for (const { first, predicate } of queriesOf(owner.instance, '$viewQueries')) {
    if (!first || typeof predicate !== 'function' || !isClass(predicate)) continue;
    const holder = started({ ...owner.carried, make: () => new predicate() }, null, {}, changed, owner.line);
    if (holder.instance !== null && holder.place !== null) return holder;
  }
  return null;
}

function Outlet({ of, children }) {
  const [, setTick] = useState(0);
  const own = useRef(undefined);
  const owner = kept.get(of);
  if (own.current === undefined) own.current = outletOf(owner);
  const holder = own.current;
  useLayoutEffect(() => {
    if (holder === null) return undefined;
    // Its code may draw from another copy's render: the outlet draws again once that has ended.
    holder.place.show = () => later(() => setTick((tick) => tick + 1));
    viewed(holder.instance, owner.line, []);
    for (const hook of owner.carried.hooks.shown) run(holder.instance, hook, []);
    for (const effect of holder.effects) effect();
    return () => {
      holder.place.show = null;
      run(holder.instance, owner.carried.hooks.end, []);
    };
  }, []);
  const views = holder === null ? [] : holder.place.views.filter((view) => isValidElement(view.template));
  if (views.length === 0) return children ?? null;
  return views.map((view, at) => createElement(Fragment, { key: at }, view.template));
}

/**
 * The outlet of a copy's view: what its directive's code draws in its place is drawn there, and
 * until it draws something, what the copy is given to draw there.
 */
export function outlet(instance, children) {
  return instance === null ? children : createElement(Outlet, { of: instance }, children);
}`;
