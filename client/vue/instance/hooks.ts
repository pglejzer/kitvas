// What a component calls in its setup: the names of Vue that need a current instance.
// The rules follow Vue's runtime-core and runtime-dom (MIT, (c) Yuxi (Evan) You).

import type { App, Ref, ShallowRef, TransitionState } from 'vue';
import {
  camelize,
  customRef,
  isVNode,
  shallowRef,
  hasInjectionContext as vueHasInjectionContext,
  inject as vueInject,
  watch,
  watchSyncEffect,
} from 'vue';
import { app } from './app.ts';
import {
  current,
  type HookName,
  type Instance,
  modifiersOf,
  type Slots,
  type Values,
} from './instance.ts';
import { reader } from './reads.ts';

export { current as getCurrentInstance } from './instance.ts';

const hook =
  (name: HookName) =>
  (run: (...args: unknown[]) => unknown, target: Instance | null = current()): void => {
    target?.hooks[name].push(run);
  };

export const onBeforeMount = hook('bm');
export const onMounted = hook('m');
export const onBeforeUpdate = hook('bu');
export const onUpdated = hook('u');
export const onBeforeUnmount = hook('bum');
export const onUnmounted = hook('um');
export const onActivated = hook('a');
export const onDeactivated = hook('da');
export const onErrorCaptured = hook('ec');
export const onServerPrefetch = hook('sp');
export const onRenderTracked = hook('rt');
export const onRenderTriggered = hook('rtg');

export function provide(key: string | symbol, value: unknown): void {
  const inst = current();
  if (inst === null) return;
  const above = inst.parent?.provides ?? inst.appContext.provides;
  if (inst.provides === above) inst.provides = Object.create(above);
  inst.provides[key] = value;
  reader.provided?.(key);
}

export function inject(key: string | symbol, fallback?: unknown, factory = false): unknown {
  const inst = current();
  // With no instance Vue answers itself, inside an application's `runWithContext`.
  if (inst === null) return vueInject<unknown>(key as string, fallback, factory as true);
  const from = inst.parent?.provides ?? inst.appContext.provides;
  if (key in from) return from[key];
  return factory && typeof fallback === 'function' ? fallback.call(inst.proxy) : fallback;
}

/**
 * `made`, which tells of each key a component looks for among what is provided and finds nowhere:
 * through `inject`, or itself in its instance's `provides`, as those end at the application's.
 */
export function telling(made: App): App {
  const nowhere = new Proxy(Object.create(null) as object, {
    has(_, key) {
      if (current() !== null) reader.missed?.(key);
      return false;
    },
  });
  Object.setPrototypeOf(made._context.provides, nowhere);
  return made;
}
telling(app);

export const hasInjectionContext = (): boolean => current() !== null || vueHasInjectionContext();

/** The instance, where Vue too fails without one. */
const own = (): Instance => current() as Instance;

export const useAttrs = (): Values => own().attrs;
export const useSlots = (): Slots => own().slots;

let ids = 0;
export const useId = (): string => `${own().appContext.config.idPrefix || 'v'}-${ids++}`;

export function useTemplateRef(key: string): ShallowRef<unknown> {
  const held = shallowRef<unknown>(null);
  Object.defineProperty(own().refs, key, {
    enumerable: true,
    get: () => held.value,
    set: (value: unknown) => {
      held.value = value;
    },
  });
  return held;
}

type ModelOptions = { get?(value: unknown): unknown; set?(value: unknown): unknown };

export function useModel(
  props: Values,
  name: string,
  options: ModelOptions = {},
): Ref<unknown> & Iterable<unknown> {
  const inst = own();
  const key = camelize(name);
  const model = customRef<unknown>((track, trigger) => {
    let local: unknown;
    let wasSet = false;
    let lastSet: unknown;
    let lastSent: unknown;
    watchSyncEffect(() => {
      const value = props[key];
      if (Object.is(local, value)) return;
      local = value;
      trigger();
    });
    return {
      get() {
        track();
        return options.get ? options.get(local) : local;
      },
      set(value) {
        const sent = options.set ? options.set(value) : value;
        const again = wasSet && !Object.is(value, lastSet);
        if (Object.is(sent, local) && !again) return;
        const given = new Set(Object.keys(inst.vnode.props ?? {}).map((one) => camelize(one)));
        const bound = given.has(key) && given.has(`onUpdate:${key}`);
        if (!bound) {
          local = value;
          trigger();
        }
        inst.emit(`update:${name}`, sent);
        // What was set is not what the parent holds: a field has to show the parent's value again.
        const changed = !Object.is(value, sent) && Object.is(sent, lastSent);
        const restored = bound && wasSet && Object.is(sent, local);
        if ((!wasSet || again) && (changed || restored)) trigger();
        wasSet = true;
        lastSet = value;
        lastSent = sent;
      },
    };
  });
  // `const [model, modifiers] = useModel(…)`
  return Object.assign(model, {
    [Symbol.iterator]: () => [model, modifiersOf(props, key) ?? {}][Symbol.iterator](),
  });
}

/** What a component that writes its own transition keeps. */
export function useTransitionState(): TransitionState {
  const state: TransitionState = {
    isMounted: false,
    isLeaving: false,
    isUnmounting: false,
    leavingVNodes: new Map(),
  };
  onMounted(() => {
    state.isMounted = true;
  });
  onBeforeUnmount(() => {
    state.isUnmounting = true;
  });
  return state;
}

export function useCssModule(name = '$style'): Record<string, string> {
  const { __cssModules: modules } = own().type as unknown as {
    __cssModules?: Record<string, Record<string, string>>;
  };
  return modules?.[name] ?? {};
}

function putVars(node: unknown, vars: Values): void {
  if (!isVNode(node)) return;
  if (node.component) {
    putVars(node.component.subTree, vars);
  } else if (typeof node.type === 'string') {
    const { style } = node.el as HTMLElement;
    for (const [name, value] of Object.entries(vars)) {
      style.setProperty(`--${name}`, String(value ?? 'initial'));
    }
  } else if (Array.isArray(node.children)) {
    for (const child of node.children) putVars(child, vars);
  }
}

/** The values a component's sheet reads from its state, on each of its roots. */
export function useCssVars(getter: (self: unknown) => Values): void {
  const inst = own();
  const put = (): void => putVars(inst.subTree, getter(inst.proxy));
  onMounted(() => {
    watch(put, () => {}, { flush: 'post' });
  });
  onUpdated(put);
}
