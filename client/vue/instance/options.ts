// How a component's declaration is read: what `extends` and mixins add to it, and the Options API.
// The merge rules and the order follow Vue's runtime-core (MIT, (c) Yuxi (Evan) You).

import type { ComponentOptions, WatchOptions } from 'vue';
import { camelize, computed, isRef, reactive } from 'vue';
import { appContext } from './app.ts';
import { inject, provide } from './hooks.ts';
import type { HookName, Instance, Values } from './instance.ts';
import type { PropRule } from './props.ts';
import { watch } from './watch.ts';

export type Fn = (this: unknown, ...args: unknown[]) => unknown;
export type WatchRule = WatchOptions & { handler?: unknown };

type Declared = {
  all: ComponentOptions[];
  merged: ComponentOptions;
  props: Record<string, PropRule>;
  emits: Set<string>;
};

const LIFECYCLE: Record<string, HookName> = {
  beforeMount: 'bm',
  mounted: 'm',
  beforeUpdate: 'bu',
  updated: 'u',
  beforeUnmount: 'bum',
  unmounted: 'um',
  activated: 'a',
  deactivated: 'da',
  errorCaptured: 'ec',
  renderTracked: 'rt',
  renderTriggered: 'rtg',
  serverPrefetch: 'sp',
};

const listed = (to: unknown, from: unknown): unknown[] => [
  ...new Set([to ?? [], from ?? []].flat()),
];

const mergeKeys = (to: unknown, from: unknown): Values => ({
  ...(to as Values | undefined),
  ...(from as Values | undefined),
});

/** `inject` written as a list of names, as an object. */
const injections = (raw: unknown): unknown =>
  Array.isArray(raw) ? Object.fromEntries(raw.map((name) => [name, name])) : raw;

/** `props` or `emits` written as a list of names, as an object. */
const declarations = (raw: unknown): unknown =>
  Array.isArray(raw) ? Object.fromEntries(raw.map((name) => [name, null])) : raw;

function mergeDeclared(to: unknown, from: unknown): unknown {
  if (!to) return from;
  if (Array.isArray(to) && Array.isArray(from)) return listed(to, from);
  return mergeKeys(declarations(to), declarations(from));
}

/** `data` and `provide`: an object, or a function that makes one. */
function mergeMade(to: unknown, from: unknown): unknown {
  if (!from) return to;
  if (!to) return from;
  const made = (source: unknown, self: unknown): Values =>
    (typeof source === 'function' ? source.call(self, self) : source) as Values;
  return function merged(this: unknown): Values {
    return { ...made(to, this), ...made(from, this) };
  };
}

function mergeWatch(to: unknown, from: unknown): Values {
  const out: Values = { ...(to as Values | undefined) };
  for (const [key, handler] of Object.entries((from ?? {}) as Values)) {
    out[key] = Object.hasOwn(out, key) ? listed(out[key], handler) : handler;
  }
  return out;
}

const STRATEGIES: Record<string, (to: unknown, from: unknown) => unknown> = {
  data: mergeMade,
  provide: mergeMade,
  props: mergeDeclared,
  emits: mergeDeclared,
  methods: mergeKeys,
  computed: mergeKeys,
  components: mergeKeys,
  directives: mergeKeys,
  inject: (to, from) => mergeKeys(to, injections(from)),
  watch: mergeWatch,
  ...Object.fromEntries(
    ['beforeCreate', 'created', ...Object.keys(LIFECYCLE)].map((name) => [name, listed]),
  ),
};

function rulesOf(raw: unknown): [string, PropRule][] {
  return Object.entries((declarations(raw) ?? {}) as Values).map(([name, rule]) => [
    camelize(name),
    rule === null || typeof rule === 'function' || Array.isArray(rule)
      ? { type: rule }
      : (rule as PropRule),
  ]);
}

const DECLARED = new WeakMap<ComponentOptions, Declared>();

export function optionsOf(type: ComponentOptions): Declared {
  const known = DECLARED.get(type);
  if (known) return known;
  const all = new Set<ComponentOptions>();
  const walk = (one: ComponentOptions): void => {
    if (all.has(one)) return;
    const { extends: base, mixins } = one as unknown as {
      extends?: ComponentOptions;
      mixins?: ComponentOptions[];
    };
    if (base) walk(base);
    for (const mixin of mixins ?? []) walk(mixin);
    all.add(one);
  };
  for (const mixin of appContext.mixins) walk(mixin);
  walk(type);
  const merged: Values = {};
  const props: Record<string, PropRule> = {};
  const emits = new Set<string>();
  for (const one of all) {
    const bag = one as unknown as Values;
    for (const [key, value] of Object.entries(bag)) {
      // Only the component itself says what it exposes.
      if (key === 'expose' && one !== type) continue;
      const strategy = STRATEGIES[key];
      merged[key] = strategy ? strategy(merged[key], value) : value;
    }
    for (const [name, rule] of rulesOf(bag.props)) props[name] = rule;
    for (const event of Object.keys((declarations(bag.emits) ?? {}) as Values)) emits.add(event);
  }
  const declared = {
    all: [...all],
    merged: merged as unknown as ComponentOptions,
    props,
    emits,
  };
  DECLARED.set(type, declared);
  return declared;
}

/** What a watched key reads, `a.b` included. */
export function getterOf(from: unknown, path: string): () => unknown {
  const steps = path.split('.');
  return () => {
    let at = from;
    for (const step of steps) {
      if (!at) break;
      at = (at as Values)[step];
    }
    return at;
  };
}

/** The Options API, in Vue's order. */
export function applyOptions(inst: Instance): void {
  const options = optionsOf(inst.type).merged as unknown as Values;
  const self = inst.proxy as unknown as Values;
  const { ctx } = inst;
  const entries = (key: string): [string, unknown][] =>
    Object.entries((options[key] ?? {}) as Values);
  const hooks = (key: string): Fn[] => (options[key] ?? []) as Fn[];
  const unwrapped = (key: string, held: { value: unknown }): void => {
    Object.defineProperty(ctx, key, {
      configurable: true,
      enumerable: true,
      get: () => held.value,
      set: (value: unknown) => {
        held.value = value;
      },
    });
  };

  for (const hook of hooks('beforeCreate')) hook.call(self);

  for (const [key, option] of entries('inject')) {
    let value: unknown;
    if (typeof option === 'object' && option !== null) {
      const rule = option as { from?: string | symbol; default?: unknown };
      const from = rule.from ?? key;
      value = 'default' in rule ? inject(from, rule.default, true) : inject(from);
    } else {
      value = inject(option as string | symbol);
    }
    if (isRef(value)) unwrapped(key, value);
    else ctx[key] = value;
  }

  for (const [key, method] of entries('methods')) ctx[key] = (method as Fn).bind(self);

  if (options.data) inst.data = reactive((options.data as Fn).call(self, self) as Values);

  for (const [key, option] of entries('computed')) {
    const { get, set } = (typeof option === 'function' ? { get: option } : option) as {
      get: Fn;
      set?: Fn;
    };
    unwrapped(
      key,
      computed({
        get: () => get.call(self, self),
        set: (value: unknown) => {
          set?.call(self, value);
        },
      }),
    );
  }

  const watched = (key: string, raw: unknown): void => {
    if (Array.isArray(raw)) {
      for (const one of raw) watched(key, one);
      return;
    }
    const rule = typeof raw === 'object' ? (raw as WatchRule) : undefined;
    const named = rule ? rule.handler : raw;
    const handler = typeof named === 'string' ? ctx[named] : named;
    if (typeof handler === 'function') {
      watch(getterOf(self, key), (handler as Fn).bind(self), rule);
    }
  };
  for (const [key, raw] of entries('watch')) watched(key, raw);

  if (options.provide) {
    const given = options.provide;
    const provided = (typeof given === 'function' ? given.call(self) : given) as Record<
      string | symbol,
      unknown
    >;
    for (const key of Reflect.ownKeys(provided)) provide(key, provided[key]);
  }

  for (const hook of hooks('created')) hook.call(self);

  for (const [option, name] of Object.entries(LIFECYCLE)) {
    for (const hook of hooks(option)) inst.hooks[name].push(hook.bind(self));
  }

  if (Array.isArray(options.expose)) {
    inst.exposed ??= {};
    for (const key of options.expose as string[]) {
      Object.defineProperty(inst.exposed, key, {
        enumerable: true,
        get: () => self[key],
        set: (value: unknown) => {
          self[key] = value;
        },
      });
    }
  }
}
