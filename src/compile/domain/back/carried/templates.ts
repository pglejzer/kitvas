// A template of a copy's view as a value its class holds, and where a class's code draws one, as
// the class runtime (`runtime.ts`) gives them. A first view query that asks for the framework's
// template, or for the reference name of the template that holds its copy's view (`viewTemplate` of
// the carried file), is given, before the class's start hooks, the template of its copy's view: drawn
// anywhere, it draws what that copy's view draws, inside that copy, and again each time the copy is
// drawn. A class that asks for the template as it starts stands on one (`partOf`): its template
// draws its copy's element, and while one is drawn, or that of the part a first query held before
// it (`again`), the copy draws nothing where it stands; an outlet given an object that holds a
// template draws that template (`templateOf`). A class that asks for the place its views are drawn
// in gets one: a view its code makes there of such a template shows where the copy's view has its
// outlet (`outlet`), whose directive (the first class a view query of the copy's class asks for
// that asks for that place as it starts) is made there, inside the copy; until its code draws
// something, the outlet draws what the copy is given to draw there. A place of a class whose copy's
// view has no outlet shows nothing; that of a directive a template stands on is `views.ts`'s. Part of the runtime's one script: `started`, `run`, `viewed`,
// `queriesOf`, `fill`, `kept`, `later`, `changed`, `isClass`, `PARENTS`, `TEMPLATE` and React's functions
// are the runtime's.

/** The templates' part of the class runtime's script. */
export const TEMPLATES = `/**
 * What a template of the holder's copy draws wherever it is drawn: that copy's view, inside that
 * copy. The copy of a part that stands on a template, or on the page, draws again once its template
 * is drawn, and once it no longer is: what it draws stands there, or where it is written.
 */
function Drawn({ of }) {
  const [, setTick] = useState(0);
  useLayoutEffect(() => {
    const redraw = () => setTick((tick) => tick + 1);
    const moved = () => {
      if (of.template !== undefined || of.node?.isConnected) changed();
    };
    of.drawers.add(redraw);
    later(moved);
    return () => {
      of.drawers.delete(redraw);
      later(moved);
    };
  }, [of]);
  return createElement(PARENTS.Provider, { value: of.line }, ...[of.view].flat());
}

/**
 * Gives each first view query of the holder's class that keeps the template of its copy's view that
 * template: one that asks for the framework's template, or the one its carried file names
 * (viewTemplate), which asks for the reference name of the template that holds that view.
 */
function templated(holder) {
  for (const query of queriesOf(holder.instance, '$viewQueries'))
    if (query.first && (query.predicate === TEMPLATE || query.propertyName === holder.carried.viewTemplate))
      fill(holder.instance, query, createElement(Drawn, { of: holder }));
}

/** The template the holder's class stands on, which it asked for as it started: its copy is a part on a template. */
function partOf(holder) {
  holder.template ??= createElement(Drawn, { of: holder });
  return holder.template;
}

/**
 * Notes that the part on a template child is the part before drawn once more: a first query held
 * before when it found child (a copy's content is drawn off the page and by the template of its
 * view), so where the template of before is drawn, child stands too.
 */
function again(child, before) {
  const [next, first] = [kept.get(child), kept.get(before)];
  if (next?.template !== undefined && first?.template !== undefined) next.twin = first;
}

/** True while the holder's part on a template stands where a template is drawn: its own, or that of the part it is drawn once more of. */
const drawnElsewhere = (holder) => holder.template !== undefined && (holder.twin ?? holder).drawers.size > 0;

/**
 * What an outlet draws of the value it is given: of an object that holds a template (a part on a
 * template, or what a class built around its template), that template; any other value as it is.
 */
export function templateOf(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value) || isValidElement(value)) return value;
  return Object.values(value).find((one) => isValidElement(one) && one.type === Drawn) ?? value;
}

/** The place a class's views are drawn in: each view its code makes there with its context, which the code may write on later, and what shows them. */
function placeOf() {
  const place = {
    views: [],
    show: null,
    createEmbeddedView(template, context) {
      const view = { template, context: context ?? {} };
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
    const holder = started({ ...owner.carried, type: predicate }, null, {}, changed, owner.line);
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
