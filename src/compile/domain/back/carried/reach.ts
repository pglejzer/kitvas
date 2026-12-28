// What a carried class asks for as it starts, as the class runtime (`runtime.ts`) answers it: the
// root's providers, a class's own providers, the framework's injector, the page a class gets for
// the framework's document, and `reach`, the framework's `inject`. Part of the runtime's one script:
// `lost`, `checked`, `$absent`, `$settle`, `Token`, `HOST`, `TAG`, `REDRAW`, `PAGE`, `PLACE`,
// `TEMPLATE`, `ENDS`, `DIFFERS`, `HANDLE`, `kept`, `endsOf`, `placeOf`, `partOf`, `differsOf`,
// `placed`, `asks`, `bring`, `broughtTo` and `broughtOn` are the runtime's. An injector
// the framework's code makes of its own providers (`INJECTOR.create`) answers for a class made with it.

/** What a class asks for, a part of the class runtime's script. */
export const REACH = `/** How the root makes what it gives, by token; what it made; what it is making. */
const offers = new Map();
const made = new Map();
const making = new Set();
let registered = false;
/** Where a class starts: the copy's host and the effects it adds; ROOT for what the root makes. */
let context = null;
const ROOT = { host: null, effects: null };

/** How a provider ({ provide, use… }) makes what it gives; null for one that gives nothing. */
const makerOf = (provider) =>
  'useValue' in provider
    ? () => provider.useValue
    : provider.useClass
      ? () => new provider.useClass()
      : provider.useFactory
        ? () => provider.useFactory(...(provider.deps ?? []).map((dep) => reach(dep)))
        : 'useExisting' in provider
          ? () => reach(provider.useExisting)
          : null;

function add(provider) {
  if (Array.isArray(provider)) {
    for (const one of provider) add(one);
    return;
  }
  if (typeof provider === 'function') {
    offers.set(provider, () => new provider());
    return;
  }
  if (provider === null || typeof provider !== 'object' || !('provide' in provider)) return;
  const make = makerOf(provider);
  if (make === null) return;
  const before = offers.get(provider.provide);
  const many = provider.multi === true;
  offers.set(provider.provide, many && before !== undefined ? () => [...before(), make()] : many ? () => [make()] : make);
}

/** What the root of every copy gives, once: each provider that fails gives nothing. */
function register(providers) {
  if (registered) return;
  registered = true;
  for (const given of providers) {
    try {
      add(given());
    } catch {
      // A provider the kit could not carry gives nothing.
    }
  }
}

const missing = (options) => {
  if (options !== undefined && options !== null && options.optional === true) return null;
  throw lost();
};

/**
 * What the own providers of a class (its declaration's, $providers) give for token where that class
 * started (from), a class listed bare giving an instance of itself; undefined when none of them
 * gives it, or they cannot be worked out. Each is made once for the class, and what it asks for is
 * what the class reaches: the class and all that stand in it share it, and it ends with the class.
 */
function declared(from, token) {
  if (from.provided.has(token)) return from.provided.get(token);
  const own = from.type.$providers;
  if (typeof own !== 'function') return undefined;
  let found;
  try {
    found = [own()].flat(Number.POSITIVE_INFINITY).find((one) => one === token || (one !== null && typeof one === 'object' && one.provide === token));
  } catch {
    return undefined;
  }
  const make = found === undefined ? null : found === token ? () => new token() : makerOf(found);
  if (make === null) return undefined;
  const before = context;
  context = { ...from, effects: before.effects };
  try {
    const value = make();
    from.provided.set(token, value);
    return value;
  } finally {
    context = before;
  }
}

/** The framework's injector: its get reaches as the class that asked for it could where it was made, or answers notFound when given one. */
export const INJECTOR = new Token('injector');
const injectorOf = (from) => ({
  get(token, notFound) {
    const before = context;
    context = from;
    try {
      return notFound === undefined ? reach(token) : checked(() => reach(token), () => notFound);
    } finally {
      context = before;
    }
  },
});

/**
 * An injector the framework's code makes of providers, the last of a token's first, before what
 * parent answers: what it hands a component it makes. Each value is made once, as it is asked for.
 */
INJECTOR.create = ({ providers, parent }) => {
  const own = new Map();
  const injector = {
    get(token, notFound) {
      if (token === INJECTOR) return injector;
      if (own.has(token)) return own.get(token);
      const provider = [providers].flat(Number.POSITIVE_INFINITY).findLast((one) => one === token || (one !== $absent && one?.provide === token));
      if (provider === undefined) {
        if (parent) return parent.get(token, notFound);
        return notFound === undefined ? missing() : notFound;
      }
      const before = context;
      context = { host: null, effects: null, parents: [], holder: { instance: null, place: null }, type: {}, provided: new Map(), injector };
      try {
        own.set(token, provider === token ? new token() : makerOf(provider)());
      } finally {
        context = before;
      }
      return own.get(token);
    },
  };
  return injector;
};

/** A stand-in for target that answers as it does, member by member, but for what over holds. */
const through = (target, over) =>
  new Proxy(target, {
    get(real, key) {
      if (key in over) return over[key];
      const value = Reflect.get(real, key, real);
      return typeof value === 'function' ? value.bind(real) : value;
    },
    set: (real, key, value) => Reflect.set(real, key, value),
  });

/**
 * The page a class gets for the framework's document: the real one, but a style it adds to the head
 * as it runs stands before the static sheets the page held when it was first asked for, so where one
 * of them holds the same rules its order wins, as on the original page, which has only those.
 */
let page = null;
function pageOf() {
  if (page !== null) return page;
  const head = document.head;
  const first = head.querySelector('link[rel="stylesheet"], style');
  const put = (name) => (node, ...rest) =>
    first !== null && first.parentNode === head && node instanceof HTMLStyleElement
      ? head.insertBefore(node, first)
      : head[name](node, ...rest);
  page = through(document, {
    head: through(head, { appendChild: put('appendChild'), insertBefore: put('insertBefore'), append: put('append'), prepend: put('prepend') }),
  });
  return page;
}

/** What the directives of holders, made on one element, answer for token: the first of that class, or whose own providers give it; undefined when none does. */
function answered(holders, token) {
  for (const { instance, from } of holders) {
    if (instance === null || instance === context.holder.instance) continue;
    if (typeof token === 'function' && instance instanceof token) return instance;
    const given = declared(from, token);
    if (given !== undefined) return given;
  }
  return undefined;
}

/**
 * What a class asks for as it starts: the host, the handle, its end, the page, the place its views are drawn
 * in, the injector, the differs of a list, a directive made on its element before it or what that one's own providers give, or
 * what its own give, unless it asks past itself (skipSelf), the nearest
 * copy it stands in that is of the class asked for or whose own providers give the token, or on
 * whose element a directive its tag brings does, what the
 * injector handed to the outermost of them answers (createdIn), or what the root gives.
 */
export function reach(token, options) {
  if (context === null) throw lost();
  // What the kit does not carry nothing gives: an optional ask of it answers null.
  if (token === $absent) return missing(options);
  if (token === INJECTOR) return injectorOf(context);
  if (token === HOST) return context.host ?? missing(options);
  if (token === TAG) return context.host?.nativeElement.tagName.toLowerCase() ?? missing(options);
  if (token === REDRAW) return context === ROOT ? missing(options) : HANDLE;
  if (token === ENDS && context !== ROOT) return endsOf(context.holder);
  if (token === PAGE) return typeof document === 'undefined' ? missing(options) : pageOf();
  if (token === PLACE) return context === ROOT ? missing(options) : (context.holder.place ??= placeOf(context.holder));
  if (token === TEMPLATE) return context === ROOT ? missing(options) : partOf(context.holder);
  if (token === DIFFERS) return differsOf(context.holder);
  if (context !== ROOT && options?.skipSelf !== true) {
    // A directive on its element (made with it, or by the view that drew it) answers first, as that
    // element's own, one its tag brings made as it is asked for; then, once it is made, the class
    // itself, and what its own providers give.
    bring(context.holder, broughtTo(context.holder).filter((type) => asks(token, Object.create(type.prototype))));
    const beside = answered(placed.get(context.host?.nativeElement)?.values() ?? [], token);
    if (beside !== undefined) return beside;
    const self = context.holder.instance;
    if (typeof token === 'function' && self instanceof token) return self;
    const own = declared(context, token);
    if (own !== undefined) return own;
  }
  for (const parent of context.parents ?? []) {
    if (typeof token === 'function' && parent instanceof token) return parent;
    const holder = kept.get(parent);
    const given = declared(holder.from, token);
    if (given !== undefined) return given;
    const beside = answered(broughtOn(holder), token);
    if (beside !== undefined) return beside;
  }
  // A class made from code with an injector, and all that stands in it, asks that before the root.
  const handed = context.injector ?? kept.get(context.parents?.at(-1))?.from.injector;
  const answer = handed === undefined ? lost : handed.get(token, lost);
  if (answer !== lost) return answer;
  if (made.has(token)) return made.get(token);
  const make = offers.get(token) ?? (token instanceof Token ? token.factory : undefined);
  if (make === undefined || making.has(token)) return missing(options);
  making.add(token);
  const before = context;
  context = ROOT;
  try {
    const value = make();
    if (value !== null && typeof value === 'object') $settle(value);
    made.set(token, value);
    return value;
  } catch (error) {
    if (options !== undefined && options !== null && options.optional === true) return null;
    throw error;
  } finally {
    context = before;
    making.delete(token);
  }
}`;
