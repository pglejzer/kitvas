// The directive a template of a copy's view stands on, as the class runtime (`runtime.ts`) gives it.
// It is made where the template stands, inside the copies around it, given what the template binds to
// its inputs, and its own code decides what shows there: each view it makes in its place is drawn
// with the context it gave, its own template as the view draws it, any other as what it was given
// there: a node, or a function called with that context. Such a node or function is what a user
// gives for a template, so carried code that asks whether a value is a template is told so. A
// directive that hands its template on (`elsewhere`), with those beside it, is made once the copy's
// view is drawn (where the template stands inside other copies, once those have started, which it
// may ask for), and given its inputs once each drawing has ended, as what it opens is drawn at once:
// inside the element its code puts the view's node in (`viewAt`), wherever in the page that is. Part
// of the runtime's one script: `started`, `giveInputs`, `run`, `rechecked`, `ended`, `later`,
// `changed`, `placedOn`, `boundNow`, `givenAgain`, `viewAt`, `drawnOf`, `kept`, `holders`, `isClass`, `PARENTS`,
// `TEMPLATE` and React's functions are the runtime's.

/** The part of the class runtime's script that draws the views of a template's directive. */
export const VIEWS = `/** The functions given to be called for what they work out (drawnBy): they draw nothing. */
const CALLED = new WeakSet();

/** What a template is to carried code (value instanceof the framework's template): a node or a function that draws one, never a class. */
TEMPLATE[Symbol.hasInstance] = (value) => isValidElement(value) || (typeof value === 'function' && !isClass(value) && !CALLED.has(value));

function Views({ carried, name, inputs, children }) {
  const [, setTick] = useState(0);
  const own = useRef(null);
  const parents = useContext(PARENTS);
  const first = own.current === null;
  if (first) own.current = started({ ...carried, type: carried.directives[name] }, null, inputs, changed, parents);
  const holder = own.current;
  const { instance, place } = holder;
  const live = instance !== null && place !== null;
  if (live && !first) {
    // What its code draws as it is given its inputs shows in this drawing: it asks for no other.
    place.show = null;
    giveInputs(holder, inputs, false);
  }
  useLayoutEffect(() => {
    if (!live) return;
    place.show = () => later(() => setTick((tick) => tick + 1));
    if (first) return;
    rechecked(instance, carried.hooks);
    for (const effect of holder.effects) effect.again?.();
  });
  useLayoutEffect(() => {
    if (!live) return undefined;
    for (const hook of carried.hooks.shown) run(instance, hook, []);
    for (const effect of holder.effects) effect();
    return () => ended(holder);
  }, []);
  return live ? viewsIn(holder, children) : null;
}

/** The views the code of the holder of a template's directive made in its place: children draws the template itself, with its view's context and place. */
function viewsIn(holder, children) {
  const drawn = (view, at) => (view.template === holder.template ? children(view.context, at) : drawnOf(view));
  return holder.place.views.map((view, at) => viewAt(view, at, drawn(view, at)));
}

/**
 * The part of the content a view made for an item draws: the one at the item's place in its list,
 * which the view's context tells where the views are not all of the list (index), else at the view's.
 */
export const contentAt = (content, context, at) => Children.toArray(content)[context.index ?? at];

/**
 * What the directive name of carried draws where the template of the view it stands on stands, given
 * inputs; children draws that template with the context of its view, and calls a function the context
 * holds when calls is true.
 */
export function drawnBy(carried, name, inputs, children, calls) {
  if (calls) for (const given of Object.values(inputs)) if (typeof given === 'function') CALLED.add(given);
  return createElement(Views, { carried, name, inputs, children });
}

/** The parts of the view of the copy of that what is drawn here is written in, nearest first: what the view makes there may ask for them. */
function useAround(of) {
  const line = kept.get(of)?.line ?? [];
  return useContext(PARENTS).filter((one) => !line.includes(one));
}

const InPart = ({ of, draw }) => draw(useAround(of));

/** An element of the view in the content of a part, drawn by draw with the parts it is written in, for its directives (directed). */
export function inPart(instance, draw) {
  return createElement(InPart, { of: instance, draw });
}

function Elsewhere({ carried, of, bound, heard, reads, children }) {
  const [, setTick] = useState(0);
  const own = useRef(new Map());
  const made = own.current;
  const [first] = Object.keys(bound);
  const around = useAround(of);
  useLayoutEffect(() => {
    // Once this drawing has ended, so what its code opens is drawn, and measured, at once.
    later(() => {
      for (const [name, holder] of made) givenAgain(holder, boundNow(bound[name]), heard[name] ?? {});
    });
  });
  useLayoutEffect(() => {
    let on = true;
    const make = () => {
      if (!on) return;
      for (const [name, inputs] of Object.entries(bound)) {
        // The framework's element of a template is a comment.
        const beside = [...made.values()].map((holder) => holder.instance);
        const holder = placedOn(carried, of, name, document.createComment(''), boundNow(inputs), heard[name] ?? {}, [...beside, ...around]);
        if (holder.instance !== null) made.set(name, holder);
      }
      const owner = kept.get(of);
      if (owner !== undefined) {
        for (const [name, directive] of Object.entries(reads)) owner.shows.set(name, made.get(directive)?.instance);
        // The queries that ask for one of those names find it (refreshView).
        owner.fresh = true;
      }
      const holder = made.get(first);
      if (holder?.place) {
        holder.redraw = () => setTick((tick) => tick + 1);
        holders.add(holder);
        holder.place.show = () => later(changed);
        holder.place.show();
      }
    };
    // The copies around it have started, and their queries hold what they draw, once this drawing has ended (arrive).
    if (around.length === 0) make();
    else later(make);
    return () => {
      on = false;
      holders.delete(made.get(first));
      for (const one of made.values()) ended(one);
      made.clear();
    };
  }, []);
  const holder = made.get(first);
  return holder?.place ? viewsIn(holder, children) : null;
}

/**
 * What the directives of a template shown somewhere else in the page draw, each given what is bound
 * to its inputs and the listeners of its outputs, by its class's name: the first draws the template,
 * the others stand beside it. reads: the names the template gives them, each with its class.
 * instance: the copy's, or null when its class is not carried.
 */
export function elsewhere(carried, instance, bound, heard, reads, children) {
  return createElement(Elsewhere, { carried, of: instance, bound, heard, reads, children });
}`;
