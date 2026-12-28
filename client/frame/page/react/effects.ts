// What each kit component of a catalog page does outside its own boxes, for the trial of
// `kit compile` (`InspectReport.effects`, which lists the notes). The catalog's entry imports this
// file before the kit, so the browser's functions the kit calls are the ones wrapped here. Each
// wrap calls the browser's function first and returns its answer, then notes the call under the
// kit component React renders or runs an effect for; a call made outside both notes nothing. React
// tells nobody whose effect runs, so its effect hooks are wrapped too: they keep the name of the
// component that renders for the effect and its cleanup. What a Vue component runs once its draw is
// in the page (its `mounted` hooks) keeps it as well (`held` of `client/vue/instance/reads.ts`).
// `__KITVAS_EFFECTS__()` gives the notes, `__KITVAS_FIRE__()` fires every listener and observer a
// kit component gave the page, and `__KITVAS_CONTEXTS_CLEAR__()` empties the notes too.
//
// Not covered: a property set with no call (`html.className = …`, `localStorage.x = …`), a node put
// under `head` by `append`, and what runs in a class's lifecycle methods, a ref callback, the
// subscribe function of an external store, or later than the effect that started it (a timer, a
// promise, a Vue watcher). A listener taken off again is still noted. React's own listeners, which it puts on a
// portal's container while a component renders, are left out: they are not the component's.

import { reader } from '../../../vue/instance/reads.ts';
import { type Call, callable, holderOf, keptOn, react, renderingFiber } from './contexts.ts';

/** The part of the three observers this file uses; a mutation observer has no `unobserve`. */
type Observer = {
  observe(target: Node, ...rest: unknown[]): void;
  unobserve?(target: Node): void;
};

/** How many lookups that matched nothing are kept for each component. */
const MISSED_MAX = 8;

/** Each kit name to its notes. */
const notes = new Map<string, Set<string>>();
/** Each kit name to how many style rules its code inserted. */
const inserted = new Map<string, number>();
/** Fires each noted listener and observer once. */
const wired: (() => void)[] = [];
let firing = false;
/** The component whose effect runs, or whose server markup is being put on the page. */
let working: string | undefined;

/** The component at work: the one React renders, else `working`. */
const holder = (): string | undefined => holderOf(renderingFiber()) ?? working;

/** Runs `work` with `name` as the component at work, and answers what it returns. */
function workAs(name: string | undefined, work: () => unknown): unknown {
  const before = working;
  working = name;
  try {
    return work();
  } finally {
    working = before;
  }
}

reader.held = (job) => {
  const name = holder();
  return () => {
    workAs(name, job);
  };
};

for (const hook of ['useEffect', 'useLayoutEffect', 'useInsertionEffect']) {
  const native = callable(react[hook]);
  // A React without the hook (`useInsertionEffect` came with 18) keeps none.
  if (native === undefined) continue;
  react[hook] = (create: unknown, ...rest: unknown[]): unknown => {
    const run = callable(create);
    if (run === undefined) return native(create, ...rest);
    const name = holder();
    return native(
      () => {
        const cleanup = workAs(name, run);
        const clean = callable(cleanup);
        return clean === undefined ? cleanup : () => workAs(name, clean);
      },
      ...rest,
    );
  };
}

function add(name: string | undefined, note: string): void {
  if (name === undefined) return;
  notes.set(name, (notes.get(name) ?? new Set()).add(note));
}

/** Puts a function in the place of `proto[method]` that calls it, then `after`, and answers the same. */
function wrap(
  proto: object,
  method: string,
  after: (self: unknown, args: unknown[], answer: unknown) => void,
): void {
  const methods = proto as Record<string, Call>;
  const native = methods[method] as Call;
  methods[method] = function (this: unknown, ...args: unknown[]): unknown {
    const answer = native.apply(this, args);
    after(this, args, answer);
    return answer;
  };
}

for (const method of ['appendChild', 'insertBefore']) {
  wrap(Node.prototype, method, (self, [node]) => {
    if (self === document.head && node instanceof Element) {
      add(holder(), `head:${node.tagName.toLowerCase()}`);
    }
  });
}
wrap(CSSStyleSheet.prototype, 'insertRule', () => {
  const name = holder();
  if (name !== undefined) inserted.set(name, (inserted.get(name) ?? 0) + 1);
});
wrap(Element.prototype, 'setAttribute', (self, [name]) => {
  if (self === document.documentElement) add(holder(), `html@${name}`);
  if (self === document.body) add(holder(), `body@${name}`);
});
wrap(DOMTokenList.prototype, 'add', (self) => {
  if (self === document.documentElement.classList) add(holder(), 'html@class');
  if (self === document.body.classList) add(holder(), 'body@class');
});
wrap(Storage.prototype, 'setItem', (_self, [key]) => add(holder(), `storage:${key}`));

function noteMissed(selector: string): void {
  const name = holder();
  if (name === undefined) return;
  const missed = [...(notes.get(name) ?? [])].filter((note) => note.startsWith('missed:'));
  if (missed.length < MISSED_MAX) add(name, `missed:${selector}`);
}
wrap(Document.prototype, 'querySelector', (_self, [selector], found) => {
  if (found === null) noteMissed(String(selector));
});
wrap(Document.prototype, 'querySelectorAll', (_self, [selector], found) => {
  if ((found as NodeList).length === 0) noteMissed(String(selector));
});
wrap(Document.prototype, 'getElementById', (_self, [id], found) => {
  if (found === null) noteMissed(`#${id}`);
});

/** React's own listener: its dispatcher, bound, which it puts on the container of a root or a portal for every event it knows. */
const REACTS_OWN = /^bound dispatch(?:Discrete|Continuous)?Event$/;

wrap(EventTarget.prototype, 'addEventListener', (self, [type, listener]) => {
  const name = holder();
  if (name === undefined) return;
  if (typeof listener === 'function' && REACTS_OWN.test(listener.name)) return;
  add(name, `listens:${type}`);
  // A bare `addEventListener(…)` listens on the window.
  const target = (self ?? window) as EventTarget;
  wired.push(() => {
    const event = new Event(String(type));
    // What a listener throws reaches the window as an error event before the dispatch returns. A
    // listener that throws on a bare event proves nothing, so the error stays out of the page's:
    // the browser reports nothing and no other listener of the window hears it.
    let threw = false;
    const watch = (error: Event): void => {
      if (error === event) return;
      threw = true;
      error.preventDefault();
      error.stopImmediatePropagation();
    };
    window.addEventListener('error', watch, true);
    target.dispatchEvent(event);
    window.removeEventListener('error', watch, true);
    if (!threw) add(name, `fired:${type}`);
  });
});

/** Puts a class in the place of an observer that notes who observes, and each callback fired. */
function watchObserver(key: string, kind: string): void {
  const scope = globalThis as unknown as Record<
    string,
    new (
      callback: Call,
      ...rest: unknown[]
    ) => Observer
  >;
  const Native = scope[key];
  if (Native === undefined) return;
  const names = new WeakMap<object, string>();
  scope[key] = class extends Native {
    constructor(callback: Call, ...rest: unknown[]) {
      super(
        function (this: Observer, ...args: unknown[]): void {
          callback.apply(this, args);
          if (firing) add(names.get(this), `fired:${kind}`);
        },
        ...rest,
      );
    }

    override observe(target: Node, ...rest: unknown[]): void {
      super.observe(target, ...rest);
      const name = holder();
      if (name === undefined) return;
      names.set(this, name);
      add(name, `observes:${kind}`);
      wired.push(() => {
        if (this.unobserve !== undefined) {
          // A target observed anew is reported once, whatever its size and place.
          this.unobserve(target);
          super.observe(target, ...rest);
          return;
        }
        // The document takes no second element: its body stands for it.
        const span = document.createElement('span');
        (target instanceof Element ? target : document.body).appendChild(span);
        span.remove();
      });
    }
  };
}
watchObserver('MutationObserver', 'mutation');
watchObserver('ResizeObserver', 'resize');
watchObserver('IntersectionObserver', 'intersection');

/**
 * Runs `insert`, which puts the server markup of kit component `name` on the page: what its scripts
 * do is noted under `name`, and so is each own key or symbol `window` gained.
 */
export function served(name: string, insert: () => void): void {
  const before = new Set(Reflect.ownKeys(window));
  workAs(name, insert);
  for (const key of Reflect.ownKeys(window)) {
    if (!before.has(key)) add(name, `window:${typeof key === 'symbol' ? key.description : key}`);
  }
}

/** The notes, with the rules each component inserted and those of the style elements it rendered. */
function readEffects(): Record<string, string[]> {
  const rules = new Map(inserted);
  for (const style of document.querySelectorAll('style')) {
    const name = holderOf(keptOn(style, '__reactFiber$'));
    const count = style.sheet?.cssRules.length ?? 0;
    if (name !== undefined && count > 0) rules.set(name, (rules.get(name) ?? 0) + count);
  }
  const effects = Object.fromEntries([...notes].map(([name, noted]) => [name, [...noted]]));
  for (const [name, count] of rules) {
    effects[name] = [...(effects[name] ?? []), `rules:${count}`];
  }
  return effects;
}

const page = globalThis as {
  __KITVAS_CONTEXTS_CLEAR__?: () => void;
  __KITVAS_EFFECTS__?: () => Record<string, string[]>;
  __KITVAS_FIRE__?: () => void;
};
page.__KITVAS_EFFECTS__ = readEffects;
page.__KITVAS_FIRE__ = () => {
  firing = true;
  for (const fire of [...wired]) fire();
};
const clearContexts = page.__KITVAS_CONTEXTS_CLEAR__;
page.__KITVAS_CONTEXTS_CLEAR__ = () => {
  clearContexts?.();
  notes.clear();
  inserted.clear();
  wired.length = 0;
  firing = false;
};
