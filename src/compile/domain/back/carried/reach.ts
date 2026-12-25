// What a carried class asks for as it starts, as the class runtime (`runtime.ts`) answers it: the
// root's providers, a class's own providers, the framework's injector, the page a class gets for
// the framework's document, and `reach`, the framework's `inject`. Part of the runtime's one script:
// `lost`, `checked`, `$absent`, `$settle`, `Token`, `HOST`, `TAG`, `REDRAW`, `PAGE`, `PLACE`,
// `TEMPLATE`, `ENDS`, `HANDLE`, `endsOf`, `placeOf` and `partOf` are the runtime's.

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
 * What the own providers of a class (its declaration's, $providers) give for token, a class listed
 * bare giving an instance of itself; undefined when none of them gives it, or they cannot be worked
 * out.
 */
function declared(type, token) {
  const own = type.$providers;
  if (typeof own !== 'function') return undefined;
  let found;
  try {
    found = [own()].flat(Number.POSITIVE_INFINITY).find((one) => one === token || (one !== null && typeof one === 'object' && one.provide === token));
  } catch {
    return undefined;
  }
  const make = found === undefined ? null : found === token ? () => new token() : makerOf(found);
  return make === null ? undefined : make();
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

/**
 * What a class asks for as it starts: the host, the handle, its end, the page, the place its views are drawn
 * in, the injector, a directive made on its host with it or what its own providers give unless it
 * asks past itself (skipSelf), the nearest
 * copy it stands in that is of the class asked for or whose own providers give the token, or what
 * the root gives.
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
  if (token === PLACE) return context === ROOT ? missing(options) : (context.place ??= placeOf());
  if (token === TEMPLATE) return context === ROOT ? missing(options) : partOf(context.holder);
  // A directive made on its host with it (hostedOn) answers first, as the host's own.
  const self = options?.skipSelf === true || typeof token !== 'function' ? undefined : context.hosted?.find((one) => one instanceof token);
  if (self !== undefined) return self;
  const own = context.type === undefined || options?.skipSelf === true ? undefined : declared(context.type, token);
  if (own !== undefined) return own;
  for (const parent of context.parents ?? []) {
    if (typeof token === 'function' && parent instanceof token) return parent;
    const given = declared(parent.constructor, token);
    if (given !== undefined) return given;
  }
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
