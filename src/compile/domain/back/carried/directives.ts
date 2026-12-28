// The directives of the package a copy's view makes on its elements, as the class runtime
// (`runtime.ts`) gives them. The view marks such an element (`directed`) with what its template
// binds to each directive's inputs, by the directive's class's name in the carried file's
// `directives`, and with the mark of the name its template gives it, when it gives one. On the
// element's first drawing each directive is made with the element as its host, inside the copy that
// draws it, given its inputs and to that copy's view queries that ask for it, kept by that copy for
// the content queries of the copies the element stands in (`contained`), and its hooks run; each
// drawing after gives it the inputs that changed, runs again its effects whose signals changed, and puts back the classes code put on the element
// that the drawing of its own classes dropped; each drawing adds the classes and the styles its host
// binds, and the attributes, as it answers them (`HOST_CLASSES`, `HOST_STYLES`, `HOST_ATTRIBUTES`), and takes off those it gave last and no
// more; the listeners its host binds hear the element's events from its first drawing on
// (`HOST_LISTENERS`); once the element has left the page, its end hook runs and they are taken off.
// The listeners the template sets on a directive's outputs hear them, from its making on. A template
// bound to an input is the same one at every drawing, and draws what the view draws now (`steady`).
// The directives the framework makes on a class's host with it (its host directives) are made on
// that element before the class, which is given them when it asks (`hostedOn`), and the mark of
// the element finds them made. Those the tag a class of several is drawn with brings are made there
// after the class, or as it asks for one (`bring`). Until it is used, a directive adds nothing. A pipe of the package the
// view uses is made once for each place of the view, inside the copy (`piped`). Part of the runtime's one script: `started`,
// `constructed`, `begun`, `fielded`, `giveInputs`, `connect`, `run`, `rechecked`, `kept`, `viewed`, `later`, `changed`, `checked`, `drawing`, `valueOf`, `Drawn`, `handTo` and React's functions are the
// runtime's; a copy's own element keeps its classes the same way (`keepClasses`, `noted`).

/**
 * The key, among what the view gives a directive, of the function that answers the classes the
 * directive's host binds, given the directive made on the element and what reads a member of it by
 * its value (`valueOf`): no input can be named so.
 */
export const HOST_CLASSES = '[class]';
/** The key of the function that answers the styles its host binds, given the same. */
export const HOST_STYLES = '[style]';
/** The key of the function that answers the attributes its host binds, by name, given the same. */
export const HOST_ATTRIBUTES = '[attr]';

/**
 * The key there of the listeners the directive's host binds, by the event each hears (after
 * `window:`, `document:` or `body:` for one of those, and with its key filter): each handler given the directive made on the
 * element, what reads a member of it by its value, the event, and the directive again as what the
 * handler writes on (`write`).
 */
export const HOST_LISTENERS = '(events)';

/** The directives' part of the class runtime's script. */
export const DIRECTIVES = `const HOST_CLASSES = ${JSON.stringify(HOST_CLASSES)};
const HOST_STYLES = ${JSON.stringify(HOST_STYLES)};
const HOST_ATTRIBUTES = ${JSON.stringify(HOST_ATTRIBUTES)};
const HOST_LISTENERS = ${JSON.stringify(HOST_LISTENERS)};

/** The holders of the directives made on each element, by their class: a bundler may give it another name. */
const placed = new WeakMap();

/** The elements a drawing took the mark off and has not marked again (directed). */
const unmarked = new WeakSet();

/** The directives made on node end, once the view marks it no more and it is off the page, and the queries that hold one drop it. */
function endedOn(node) {
  const own = placed.get(node);
  if (own === undefined || !unmarked.has(node) || node.isConnected) return;
  placed.delete(node);
  for (const holder of own.values()) {
    ended(holder);
    left([...holder.within]);
  }
}

/**
 * The directive name of carried made on node, given inputs and the listeners of its outputs (heard),
 * inside the copy whose instance is instance: its outputs reach them before its later hooks run.
 * beside: the instances of the directives made there before it and of the parts it is written in,
 * which it may ask for.
 */
function placedOn(carried, instance, name, node, inputs, heard, beside) {
  const Made = carried.directives[name];
  const owner = kept.get(instance);
  const parents = owner?.line ?? [];
  const holder = constructed({ ...carried, type: Made, onTag: undefined }, node, changed, [...beside, ...parents]);
  if (holder.instance !== null) {
    fielded(holder, node);
    begun(holder, inputs);
    connect(holder.instance, heard);
    around(holder, owner?.directives ?? []);
    owner?.directives.push(holder);
    viewed(holder.instance, parents, []);
    for (const hook of carried.hooks.shown) run(holder.instance, hook, []);
    for (const effect of holder.effects) effect();
  }
  return holder;
}

/**
 * Makes the directives the framework makes on the host of the class of carried with it (its host
 * directives, $hostDirectives), each first on element, given nothing until that element's
 * mark gives it the inputs its host hands on (givenAgain), and kept with those made there, where the class finds it (reach); one already made there is that one. The later hooks and
 * effects of each made here run with the class's (effects).
 */
function hostedOn(carried, element, redraw, parents, effects) {
  let types = [];
  try {
    types = carried.type.$hostDirectives?.() ?? [];
  } catch {
    // A list the kit could not work out makes nothing.
  }
  madeOn(types, carried, element, redraw, parents, effects);
}

/** Makes each of types that is not made on element yet, as hostedOn says. */
function madeOn(types, carried, element, redraw, parents, effects) {
  if (types.length === 0 || element === null) return;
  const own = placed.get(element) ?? new Map();
  placed.set(element, own);
  for (const type of types) {
    if (own.has(type)) continue;
    const holder = started({ ...carried, type, onTag: undefined }, element, {}, redraw, parents);
    own.set(type, holder);
    if (holder.instance === null) continue;
    effects.push(() => {
      for (const hook of carried.hooks.shown) run(holder.instance, hook, []);
      for (const effect of holder.effects) effect();
    });
  }
}

/** The directives the tag of the element of holder brings its class, of several (onTag). */
const broughtTo = (holder) => holder.carried?.onTag?.[holder.ref?.nativeElement.tagName.toLowerCase()] ?? [];

/** The holders of those already made. */
const broughtOn = (holder) => broughtTo(holder).flatMap((type) => placed.get(holder.ref.nativeElement)?.get(type) ?? []);

/**
 * Makes those of types, brought by its tag, on the element of the class of holder, inside it: the
 * framework makes them after the class (constructed), and one the class asks for as it asks (reach).
 */
function bring(holder, types) {
  if (types.length > 0) madeOn(types, holder.carried, holder.ref.nativeElement, holder.redraw, holder.line ?? holder.from.parents, holder.effects);
}

/** The classes each such element was drawn with last, and all it held as its next drawing began. */
const classed = new WeakMap();

/**
 * Puts back on node each class code put there that the drawing just dropped: a drawing writes only
 * the classes the view draws, and a directive's code writes its own on the same element.
 */
function keepClasses(node) {
  const now = node.getAttribute('class') ?? '';
  const worn = classed.get(node);
  if (worn !== undefined && worn.before === now) return;
  if (worn !== undefined) node.classList.add(...worn.before.split(' ').filter((name) => name !== '' && !worn.drawn.includes(name)));
  classed.set(node, { drawn: now.split(' '), before: now });
}

/** Notes all the classes node holds, as its next drawing begins. */
function noted(node) {
  const worn = classed.get(node);
  if (worn !== undefined) worn.before = node.getAttribute('class') ?? '';
}

/**
 * What the template binds to a directive's inputs, each by the function that reads it. It is read as
 * the view draws, though once its element is: a method of the class it calls there asks for no
 * drawing of its own, as a template's read starts no check in the framework.
 */
function boundNow(reads) {
  const held = drawing;
  drawing = true;
  try {
    return Object.fromEntries(Object.entries(reads).map(([input, read]) => [input, read()]));
  } finally {
    drawing = held;
  }
}

/** What the templates bound to the inputs of the directives on each element draw now (steady), by directive and input. */
const bindings = new WeakMap();

/** What a template bound to an input of a directive draws (of): what the view's last drawing gave for it. */
function Bound({ of }) {
  const [, setTick] = useState(0);
  const { drawn } = of;
  useLayoutEffect(() => {
    const redraw = () => setTick((tick) => tick + 1);
    of.redraws.add(redraw);
    // The view may have drawn since this read what it gave.
    if (of.drawn !== drawn) redraw();
    return () => of.redraws.delete(redraw);
  }, [of]);
  return drawn;
}

/**
 * Inputs of the directive name on node, each template among them the same one at every drawing, as
 * the framework hands it: the directive is told of it once, and where it is drawn, it draws again
 * what the view now draws for it. The template of a copy's view (Drawn) is one already.
 */
function steady(node, name, inputs) {
  const own = bindings.get(node) ?? new Map();
  bindings.set(node, own);
  return Object.fromEntries(
    Object.entries(inputs).map(([input, value]) => {
      if (!isValidElement(value) || value.type === Drawn) return [input, value];
      const key = name + ' ' + input;
      const of = own.get(key) ?? { redraws: new Set() };
      own.set(key, of);
      of.drawn = value;
      of.template ??= createElement(Bound, { of });
      for (const redraw of of.redraws) redraw();
      return [input, of.template];
    }),
  );
}

/** A directive made before, at a later drawing: its inputs and listeners given again, its checks, and its effects on what changed since they last read it, as a class's run. True when an input changed. */
function givenAgain(holder, inputs, heard) {
  const moved = giveInputs(holder, inputs, false);
  connect(holder.instance, heard);
  rechecked(holder.instance, holder.carried.hooks);
  for (const effect of holder.effects) effect.again?.();
  return moved;
}

/**
 * The mark of an element of the view that makes directives of the package: bound gives what the
 * template binds to each one's inputs, by its class's name; heard, the listeners the template sets
 * on each one's outputs, by its class's name, then by the output's member. instance: the copy's, or
 * null when its class is not carried. mark: the mark of the name the template gives the element
 * (refer), when it gives one; on a copy's own element, the ref the copy was given (handTo), which
 * alone is handed the element while the copy's class waits for it (of, outer: asParent). around: the
 * parts of the view the element is written in (inPart).
 */
export function directed(carried, instance, bound, heard, mark, around = []) {
  let at = null;
  const marks = (node) => {
    handTo(mark, node);
    if (node === null) {
      const left = at;
      noted(left);
      // A drawing whose element was never handed to this mark (asParent) leaves none.
      if (left === null) return;
      unmarked.add(left);
      // The element is marked again each drawing, on the page or off it: its directives end only
      // once it is not.
      later(() => endedOn(left));
      return;
    }
    at = node;
    unmarked.delete(node);
    keepClasses(node);
    const own = placed.get(node) ?? new Map();
    placed.set(node, own);
    const classes = [];
    const styles = {};
    const attributes = {};
    const owner = kept.get(instance);
    const brought = owner === undefined ? [] : broughtOn(owner);
    for (const [name, given] of Object.entries(bound)) {
      const { [HOST_CLASSES]: classesOf, [HOST_STYLES]: stylesOf, [HOST_ATTRIBUTES]: attributesOf, [HOST_LISTENERS]: hears, ...reads } = given;
      const inputs = steady(node, name, boundNow(reads));
      const type = carried.directives[name];
      const holder = own.get(type);
      const listens = heard[name] ?? {};
      if (holder === undefined) own.set(type, placedOn(carried, instance, name, node, inputs, listens, around));
      // The copy's view, which its class answers with what the directive its tag brings holds, was drawn before this gave it that.
      else if (holder.instance !== null && givenAgain(holder, inputs, listens) && brought.includes(holder)) owner.redraw();
      const made = own.get(type).instance;
      if (made === null) continue;
      if (hears !== undefined) hostListeners(own.get(type), node, hears);
      if (classesOf !== undefined) classes.push(...hostAnswer(classesOf, made, '').split(' ').filter((one) => one !== ''));
      if (stylesOf !== undefined) Object.assign(styles, hostAnswer(stylesOf, made, {}));
      if (attributesOf !== undefined)
        for (const [one, value] of Object.entries(hostAnswer(attributesOf, made, {}))) if (value !== undefined && value !== null) attributes[one] = String(value);
    }
    // A class, a style or an attribute a host gave at the last drawing and gives no more leaves. A copy's element
    // is marked by its own view and by the view that draws the copy: each keeps its own.
    const gave = hosted.get(node) ?? new Map();
    hosted.set(node, gave);
    const last = gave.get(carried) ?? { classes: [], styles: {}, attributes: {} };
    node.classList.remove(...last.classes.filter((one) => !classes.includes(one)));
    node.classList.add(...classes);
    for (const name of Object.keys({ ...last.styles, ...styles })) if (last.styles[name] !== styles[name]) styled(node, name, styles[name] ?? '');
    for (const name of Object.keys(last.attributes)) if (!(name in attributes)) node.removeAttribute(name);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    gave.set(carried, { classes, styles, attributes });
  };
  return Object.assign(marks, { of: carried, outer: mark });
}

/** Sets a style of node, named as React names it; an empty value takes it off. */
function styled(node, name, value) {
  if (name.startsWith('--')) node.style.setProperty(name, value);
  else node.style[name] = value;
}

/** The holders of the pipes made for each copy, by its instance (by its carried file where it has none), then by name and place. */
const pipes = new WeakMap();

/**
 * The instance of the pipe name of carried that the copy whose instance is instance uses at place,
 * made once for that place of the copy's view inside it, so what it injects is reached from there;
 * null when it could not start. It ends with the copy (useCarried).
 */
export function piped(carried, instance, name, place) {
  const own = pipes.get(instance ?? carried) ?? new Map();
  pipes.set(instance ?? carried, own);
  const key = name + ' ' + place;
  if (!own.has(key)) own.set(key, started({ ...carried, type: carried.directives[name] }, null, {}, () => undefined, kept.get(instance)?.line ?? []));
  return own.get(key).instance;
}

/** The classes, styles and attributes the hosts of the directives on each element gave it at its last drawing, by carried. */
const hosted = new WeakMap();

/** What the host of the directive made binds, as that directive answers it (read), or nothing where its code cannot answer yet. */
function hostAnswer(read, made, nothing) {
  try {
    return read(made, (name) => valueOf(made, name));
  } catch {
    return nothing;
  }
}

/**
 * The listeners the host of the directive of holder binds, set on node, or on its window, page or
 * body, at its first drawing and taken off as the directive ends. One that returns false keeps the
 * page from its default, as the framework does; the copies draw again after each.
 */
function hostListeners(holder, node, hears) {
  if (holder.hears) return;
  holder.hears = true;
  const made = holder.instance;
  const page = node.ownerDocument;
  const targets = { window: page.defaultView, document: page, body: page.body };
  for (const [name, handle] of Object.entries(hears)) {
    const [named, at] = name.split(':').reverse();
    // The handler of one with a key filter (keydown.enter) tests the key itself.
    const event = /^key(?:down|up)/.exec(named)?.[0] ?? named;
    const target = targets[at] ?? node;
    const heard = ($event) => {
      const got = checked(() => handle(made, (one) => valueOf(made, one), $event, made), () => undefined);
      if (got === false) $event.preventDefault();
      changed();
    };
    target.addEventListener(event, heard);
    holder.ends.add(() => target.removeEventListener(event, heard));
  }
}`;
