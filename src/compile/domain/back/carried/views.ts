// The directive a template of a copy's view stands on, as the class runtime (`runtime.ts`) gives it.
// It is made where the template stands, inside the copies around it, given what the template binds to
// its inputs, and its own code decides what shows there: each view it makes in its place is drawn
// with the context it gave, its own template as the view draws it, any other as what it was given
// there: a node, or a function called with that context. Such a node or function is what a user
// gives for a template, so carried code that asks whether a value is a template is told so. Part of
// the runtime's one script: `started`, `giveInputs`, `run`, `rechecked`, `ended`, `later`, `changed`,
// `isClass`, `PARENTS`, `TEMPLATE` and React's functions are the runtime's.

/** The part of the class runtime's script that draws the views of a template's directive. */
export const VIEWS = `/** What a template is to carried code (value instanceof the framework's template): a node or a function that draws one, never a class. */
TEMPLATE[Symbol.hasInstance] = (value) => isValidElement(value) || (typeof value === 'function' && !isClass(value));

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
  if (!live) return null;
  const drawn = ({ template, context }) => {
    if (template === holder.template) return children(context);
    return typeof template === 'function' ? template(context) : template;
  };
  return place.views.map((view, at) => createElement(Fragment, { key: at }, drawn(view)));
}

/**
 * What the directive name of carried draws where the template of the view it stands on stands, given
 * inputs; children draws that template with the context of its view.
 */
export function drawnBy(carried, name, inputs, children) {
  return createElement(Views, { carried, name, inputs, children });
}`;
