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
// something, the outlet draws what the copy is given to draw there. The place of a class on an
// element draws each view once the code puts its node somewhere, there (`opened`), by the copy that
// draws the element; that of a directive a template stands on is `views.ts`'s. Part of the runtime's
// one script: `started`, `run`, `viewed`, `queriesOf`, `fill`, `kept`, `later`, `changed`,
// `drawnNow`, `boundNow`, `injectorOf`, `createdIn`, `isClass`, `PARENTS`, `TEMPLATE` and React's functions are the runtime's.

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
      if (of.template !== undefined || ownsContent(of)) changed();
    };
    of.drawers.add(redraw);
    later(moved);
    return () => {
      of.drawers.delete(redraw);
      later(moved);
    };
  }, [of]);
  // A part only its trigger opens gives its view by a function (asParent), read as the view draws; so
  // does a part whose view holds the template beside what it draws in place (held).
  const own = of.held ?? of.view;
  const view = typeof own === 'function' ? boundNow({ view: own }).view : own;
  return createElement(PARENTS.Provider, { value: of.line }, ...[view].flat());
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
  const [next, first] = [kept.get(child), holderOf(before)];
  if (next?.template !== undefined && first?.template !== undefined) next.twin = first;
}

/**
 * True for a part that gives up what it is given while its view's template is drawn somewhere else:
 * one on the page, and one only its trigger opens (its view a function), wherever its class put it;
 * never one whose template stands beside what it draws in place (held).
 */
const ownsContent = (holder) => holder.held === undefined && holder.template === undefined && (holder.node?.isConnected || typeof holder.view === 'function');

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

/** How many views the places made: each has a key of its own where several are drawn together. */
let viewsMade = 0;

/**
 * The place a class's views are drawn in: each view its code makes there with its context, which the
 * code may write on later, and what shows them. A view has one node of its own, made as the code asks
 * for it: where the code puts that node (marker), the view is drawn (viewAt). A place nothing shows
 * where it stands (show is null: that of a class on an element) draws only such views (opened), and
 * one its code checks before it put that node anywhere, after its element (stage), as the framework
 * puts it. After a check that drew it, its nodes are those drawn. A component its code makes there is
 * a view of it too (createdIn). The code puts a view at the place among the others it names, moves
 * it, or takes it out to put it back later.
 */
function placeOf(holder) {
  const taken = (views) => {
    for (const { marker, end } of views) {
      end?.();
      if (marker === null) continue;
      marker.remove();
      later(changed);
    }
    place.show?.();
  };
  const add = (view, at) => {
    view.key = 'view' + (viewsMade += 1);
    view.detectChanges = drawnNow;
    view.destroy = () => {
      const at = place.views.indexOf(view);
      if (at !== -1) place.remove(at);
    };
    return place.insert(view, at);
  };
  const place = {
    views: [],
    show: null,
    get element() {
      return holder.ref;
    },
    get injector() {
      return injectorOf(holder.from);
    },
    get length() {
      return place.views.length;
    },
    get: (at) => place.views[at] ?? null,
    // at: the view's place among the others, or the framework's options.
    createEmbeddedView(template, context, at) {
      // The nodes its checks drew, and what holds them where the code put its node nowhere before one.
      const nodes = [];
      let stage = null;
      const view = {
        template,
        context: context ?? {},
        marker: null,
        get rootNodes() {
          if (nodes.length > 0) return nodes;
          if (view.marker === null) later(changed);
          view.marker ??= document.createComment('');
          return [view.marker];
        },
        end() {
          // React takes its nodes away where it put them, wherever the code moved them.
          stage?.append(...nodes);
          stage?.remove();
        },
      };
      add(view, typeof at === 'number' ? at : undefined);
      view.detectChanges = () => {
        const host = holder.ref?.nativeElement;
        if (place.show === null && host instanceof Element && !view.marker?.parentNode) {
          stage = document.createElement('div');
          stage.style.display = 'contents';
          stage.append((view.marker ??= document.createComment('')));
          host.after(stage);
        }
        const into = view.marker?.parentNode;
        const before = new Set(into?.childNodes);
        drawnNow();
        nodes.push(...[...(into?.childNodes ?? [])].filter((node) => !before.has(node)));
      };
      return view;
    },
    createComponent: (type, options) => createdIn(holder, type, options?.injector, add),
    indexOf: (view) => place.views.indexOf(view),
    insert(view, at = place.views.length) {
      const held = place.views.indexOf(view);
      if (held !== -1) place.views.splice(held, 1);
      place.views.splice(at, 0, view);
      if (view.marker !== null) later(changed);
      place.show?.();
      return view;
    },
    move: (view, at) => place.insert(view, at),
    // The view stands nowhere until the code puts it in a place again.
    detach(at = place.views.length - 1) {
      const [view] = place.views.splice(at, 1);
      if (view === undefined) return null;
      if (view.marker !== null) {
        view.marker.remove();
        later(changed);
      }
      place.show?.();
      return view;
    },
    remove(at = place.views.length - 1) {
      taken(place.views.splice(at, 1));
    },
    clear() {
      taken(place.views.splice(0));
    },
  };
  return place;
}

/** What a view of a place draws, by key: inside the element the code put its node in, or where the place stands. */
function viewAt(view, key, drawn) {
  const into = view.marker?.parentNode;
  return into ? createPortal(drawn, into, key) : createElement(Fragment, { key }, drawn);
}

/** What the template of a view its code was given draws: a function is called with the view's context. */
const drawnOf = ({ template, context }) => (typeof template === 'function' ? template(context) : template);

/**
 * What the class of holder and the directives its copy makes on elements opened from code: each view
 * their code made in their places, once its node stands somewhere, there. The views of a directive
 * a template stands on are drawn with that template (viewsIn).
 */
const opened = (holder) =>
  [holder, ...holder.directives.filter((one) => one.template === undefined)].flatMap(({ place }) =>
    (place?.views ?? []).filter((view) => view.marker?.parentNode).map((view) => viewAt(view, view.key, drawnOf(view))),
  );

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
