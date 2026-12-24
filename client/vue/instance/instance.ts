// The life of a Vue component without Vue's renderer: its setup, its render and what falls through.
// The order and the rules follow Vue's runtime-core (MIT, (c) Yuxi (Evan) You).

import type {
  AppContext,
  Component,
  ComponentInternalInstance,
  ComponentOptions,
  ComponentPublicInstance,
  Directive,
  EffectScope,
  SetupContext,
  VNode,
  VNodeProps,
} from 'vue';
import {
  Comment,
  callWithAsyncErrorHandling,
  camelize,
  cloneVNode,
  createVNode,
  ErrorCodes,
  effectScope,
  Fragment,
  getCurrentInstance,
  isVNode,
  markRaw,
  proxyRefs,
  ReactiveEffect,
  setTransitionHooks,
  shallowReactive,
  Text,
  toHandlerKey,
  withCtx,
} from 'vue';
import { answeredNode } from '../bridge/nodes.ts';
import { appContext } from './app.ts';
import { applyOptions, optionsOf } from './options.ts';
import { splitProps } from './props.ts';
import { proxyOf } from './proxy.ts';
import { queueRedraw } from './schedule.ts';
import { runWatchers } from './watch.ts';

export type HookName =
  | 'bm'
  | 'm'
  | 'bu'
  | 'u'
  | 'bum'
  | 'um'
  | 'a'
  | 'da'
  | 'ec'
  | 'sp'
  | 'rt'
  | 'rtg';
export type Slots = Record<string, (scope?: unknown) => VNode[]>;
export type Values = Record<string, unknown>;
export type Instance = {
  uid: number;
  type: ComponentOptions;
  vnode: VNode;
  parent: Instance | null;
  root: Instance;
  appContext: AppContext;
  subTree: VNode | null;
  props: Values;
  attrs: Values;
  slots: Slots;
  refs: Values;
  setupState: Values;
  data: Values;
  ctx: Values;
  proxy: ComponentPublicInstance;
  exposed: Values | null;
  emit(event: string, ...args: unknown[]): void;
  provides: Record<string | symbol, unknown>;
  scope: EffectScope;
  setupContext: SetupContext;
  isMounted: boolean;
  isUnmounted: boolean;
  isDeactivated: boolean;
  update(): void;
  hooks: Record<HookName, ((...args: unknown[]) => unknown)[]>;
  /** The prop defaults made by a factory, kept for the life of the instance. */
  defaults: Values;
};

/** What only this file, Vue's own functions and a component's setup read or write. */
type Living = Instance & {
  render: Render | undefined;
  effect: ReactiveEffect<unknown>;
  /** Its parent is giving it new values and draws it next. */
  quiet: boolean;
  /** The listeners of one call that were called. */
  emitted: Set<string>;
  /** Under the names by which Vue's own functions look for them. */
  exposeProxy: ComponentPublicInstance | null;
  components: Record<string, Component> | undefined;
  directives: Record<string, Directive> | undefined;
  ec: Instance['hooks']['ec'];
};

type Render = (...args: unknown[]) => unknown;

/** Vue's own call: an error goes to `errorCaptured` and to the application's handler. */
export const guarded = callWithAsyncErrorHandling as unknown as (
  run: Render | Render[],
  inst: Instance | null,
  from: ErrorCodes | HookName,
  args?: unknown[],
) => unknown;

let uid = 0;
/** The instance whose setup or hook runs. */
let settingUp: Instance | null = null;

/** Vue keeps it itself: `runIn` tells it through `withCtx`. */
export const drawing = (): Instance | null => getCurrentInstance() as unknown as Instance | null;

export const current = (): Instance | null => settingUp ?? drawing();

/** Ends what `withAsyncContext` set last. */
let leave = (): void => {};

/**
 * What Vue's compiler puts around an `await` at the top of a setup: `back`, called once the answer
 * is there, makes the setup's instance the current one until its code waits again or ends.
 */
export function withAsyncContext(ask: () => unknown): [answer: unknown, back: () => void] {
  const inst = current();
  const enter = (): void => {
    leave();
    // `run` of a scope ends with the call; these two are what it does before and after.
    const scope = inst?.scope as (EffectScope & { on(): void; off(): void }) | undefined;
    settingUp = inst;
    scope?.on();
    leave = () => {
      settingUp = null;
      scope?.off();
      leave = () => {};
    };
  };
  // The code after an `await` runs to its next one before any other microtask.
  const back = (): void => {
    enter();
    queueMicrotask(() => leave());
  };
  const answer = ask();
  if (!(answer instanceof Promise)) return [answer, back];
  const caught = answer.catch((error: unknown) => {
    enter();
    // A `catch` around the `await` runs one microtask from here.
    queueMicrotask(() => queueMicrotask(() => leave()));
    throw error;
  });
  return [caught, back];
}

export function runIn<T>(inst: Instance | null, what: 'setup' | 'render', run: () => T): T {
  const before = settingUp;
  settingUp = what === 'setup' ? inst : null;
  try {
    if (what === 'render') {
      // So Vue's own node makers and helpers know whose render runs.
      return (withCtx(run, inst as unknown as ComponentInternalInstance | null) as () => T)();
    }
    return inst?.scope.active ? (inst.scope.run(run) as T) : run();
  } finally {
    settingUp = before;
  }
}

/** A function component that declares no props gets everything as props. */
const takesAll = (type: ComponentOptions): boolean =>
  typeof (type as unknown) === 'function' && !type.props;

function valuesOf(inst: Instance): { props: Values; attrs: Values } {
  const { props, attrs } = splitProps(inst, inst.vnode.props);
  return { props: takesAll(inst.type) ? attrs : props, attrs };
}

/** The modifiers of a model, as its parent gave them. */
export const modifiersOf = (props: Values, model: string): Record<string, boolean> | undefined =>
  props[model === 'modelValue' ? 'modelModifiers' : `${model}Modifiers`] as
    | Record<string, boolean>
    | undefined;

function send(inst: Living, event: string, args: unknown[]): void {
  if (inst.isUnmounted) return;
  const props: Values = inst.vnode.props ?? {};
  let sent = args;
  if (event.startsWith('update:')) {
    const modifiers = modifiersOf(props, camelize(event.slice('update:'.length)));
    if (modifiers?.trim) sent = sent.map((one) => (typeof one === 'string' ? one.trim() : one));
    if (modifiers?.number) {
      sent = sent.map((one) => {
        const number = Number.parseFloat(String(one));
        return Number.isNaN(number) ? one : number;
      });
    }
  }
  const name: string = toHandlerKey(camelize(event));
  const listener = (wanted: string): Render | undefined =>
    Object.entries(props).find(([key, value]) => value && camelize(key) === wanted)?.[1] as
      | Render
      | undefined;
  const heard = listener(name);
  if (heard) guarded(heard, inst, ErrorCodes.COMPONENT_EVENT_HANDLER, sent);
  const once = listener(`${name}Once`);
  if (once && !inst.emitted.has(name)) {
    inst.emitted.add(name);
    guarded(once, inst, ErrorCodes.COMPONENT_EVENT_HANDLER, sent);
  }
}

/** What a `setup` gave back, at once or later: the component's render or its state. */
export function answered(inst: Instance, got: unknown): void {
  if (typeof got === 'function') (inst as Living).render = got as Render;
  inst.setupState = typeof got === 'object' && got !== null ? (proxyRefs(got) as Values) : {};
}

/** Runs the setup and the options of a component; either may leave a render on the instance. */
function setUp(inst: Living): void {
  const { type, props, setupContext } = inst;
  if (typeof (type as unknown) === 'function') {
    const draw = type as unknown as Render;
    inst.render = () => draw(props, setupContext);
    return;
  }
  const { setup } = type as unknown as { setup?: Render };
  answered(inst, setup && guarded(setup, inst, ErrorCodes.SETUP_FUNCTION, [props, setupContext]));
  applyOptions(inst);
  inst.render ??= optionsOf(type).merged.render as Render | undefined;
}

export function start(
  type: ComponentOptions,
  vnode: VNode,
  slots: Slots,
  parent: Instance | null,
  redraw: () => void,
): Instance {
  const { merged } = optionsOf(type);
  const context = parent?.appContext ?? vnode.appContext ?? appContext;
  const hooks: Instance['hooks'] = {
    bm: [],
    m: [],
    bu: [],
    u: [],
    bum: [],
    um: [],
    a: [],
    da: [],
    ec: [],
    sp: [],
    rt: [],
    rtg: [],
  };
  // A run in the queue carries the component's name, for the error of redraws without end.
  const named = (run: () => void): (() => void) =>
    Object.defineProperty(run, 'name', {
      value: type.name || merged.name || merged.__name || 'A component',
    });
  const inst = {
    uid: uid++,
    type,
    vnode,
    parent,
    appContext: context,
    subTree: null,
    slots: { ...slots },
    refs: {},
    setupState: {},
    data: {},
    ctx: {},
    exposed: null,
    provides: parent?.provides ?? context.provides,
    scope: effectScope(true),
    isMounted: false,
    isUnmounted: false,
    isDeactivated: false,
    update: named(() => redraw()),
    hooks,
    defaults: {},
    quiet: false,
    emitted: new Set<string>(),
    exposeProxy: null,
    components: merged.components,
    directives: merged.directives,
    ec: hooks.ec,
  } as unknown as Living;
  inst.root = parent?.root ?? inst;
  // Packages read the state of a component they hold a ref to through its `_`.
  inst.ctx._ = inst;
  inst.emit = (event, ...args) => send(inst, event, args);
  inst.proxy = proxyOf(inst);
  const { props, attrs } = valuesOf(inst);
  inst.props = shallowReactive(props);
  inst.attrs = shallowReactive(attrs);
  inst.setupContext = {
    attrs: inst.attrs,
    slots: inst.slots,
    emit: inst.emit,
    expose: (exposed?: Values) => {
      inst.exposed = exposed ?? {};
    },
  } as SetupContext;
  // Before the setup, as in Vue: a part looks for itself among the parts of the one around it.
  vnode.component = inst as unknown as VNode['component'];
  runIn(inst, 'setup', () => {
    setUp(inst);
    const cache: unknown[] = [];
    const render = (): unknown =>
      inst.render?.call(
        inst.proxy,
        ...[inst.proxy, cache, inst.props, inst.setupState, inst.data, inst.ctx],
      );
    const effect = new ReactiveEffect(() =>
      runIn(inst, 'render', () => guarded(render, inst, ErrorCodes.RENDER_FUNCTION)),
    );
    // A computed value that came out the same, or a draw in between, leaves nothing to redraw.
    const again = named(() => {
      if (effect.dirty) inst.update();
    });
    effect.scheduler = () => {
      if (!inst.quiet) queueRedraw(again);
    };
    inst.effect = effect;
  });
  return inst;
}

/** Makes `to` hold what `from` holds, and stay the same object. */
function write(to: Values, from: Values): void {
  for (const key of Object.keys(to)) if (!Object.hasOwn(from, key)) delete to[key];
  Object.assign(to, from);
}

export function given(inst: Instance, vnode: VNode, slots: Slots): void {
  const living = inst as Living;
  // Until the new draw is in the page, the element is the one it has.
  vnode.el = living.vnode.el;
  living.vnode = vnode;
  vnode.component = living as unknown as VNode['component'];
  const { props, attrs } = valuesOf(living);
  living.quiet = true;
  try {
    write(living.props, props);
    write(living.attrs, attrs);
    write(living.slots, slots);
    runWatchers(inst);
  } finally {
    living.quiet = false;
  }
}

function nodeOf(answer: unknown): VNode | null {
  const made = answeredNode(answer);
  if (made === null || made === undefined || typeof made === 'boolean') return null;
  if (isVNode(made)) return made;
  return Array.isArray(made)
    ? createVNode(Fragment, null, made)
    : createVNode(Text, null, String(made));
}

/** The attributes that fall through to the root. */
function fallingOf(inst: Instance): Values & VNodeProps {
  const { merged, props } = optionsOf(inst.type);
  if (merged.inheritAttrs === false) return {};
  const falls = takesAll(inst.type)
    ? (key: string) => key === 'class' || key === 'style' || /^on[^a-z]/.test(key)
    : // The listener of a model that the component declares is its own.
      (key: string) =>
        !(key.startsWith('onUpdate:') && Object.hasOwn(props, key.slice('onUpdate:'.length)));
  return Object.fromEntries(Object.entries(inst.attrs).filter(([key]) => falls(key))) as Values &
    VNodeProps;
}

/** An element or a component: what can take attributes. */
const TAKES_ATTRS = 1 | 2 | 4;

/** What kitvas's editor finds an element by. */
const MARK = 'data-ks';

/** A copy of a tree with the mark on its first element, if it holds one. */
function withMark(tree: VNode, mark: unknown): VNode | null {
  if (tree.shapeFlag & TAKES_ATTRS) return cloneVNode(tree, { [MARK]: mark });
  if (!Array.isArray(tree.children)) return null;
  for (const [at, child] of tree.children.entries()) {
    const node = nodeOf(child);
    const made = node && withMark(node, mark);
    if (!made) continue;
    const copy = cloneVNode(tree);
    copy.children = tree.children.with(at, made);
    return copy;
  }
  return null;
}

/** A root that takes no attributes, a list or a teleport: only the mark reaches into it. */
function marked(inst: Instance, root: VNode): VNode {
  const { [MARK]: mark } = fallingOf(inst);
  return (mark !== undefined && withMark(root, mark)) || root;
}

function dressed(inst: Instance, root: VNode): VNode {
  const { dirs, transition } = inst.vnode;
  const falling = fallingOf(inst);
  let made = root;
  if (!(root.shapeFlag & TAKES_ATTRS)) made = marked(inst, root);
  else if (Object.keys(falling).length > 0) made = cloneVNode(root, falling);
  if (dirs) {
    made = cloneVNode(made);
    made.dirs = [...(made.dirs ?? []), ...dirs];
  }
  if (transition) setTransitionHooks(made, transition);
  return made;
}

/** Vue's `PatchFlags.DEV_ROOT_FRAGMENT`: a list that holds one root and comments. */
export const ROOT_IN_LIST = 2048;

const isEmpty = (child: unknown): boolean =>
  child === null ||
  child === undefined ||
  typeof child === 'boolean' ||
  (isVNode(child) && child.type === Comment);

export function treeOf(inst: Instance): VNode | null {
  const tree = nodeOf((inst as Living).effect.run());
  inst.subTree = tree;
  if (tree === null) return null;
  if (tree.type !== Fragment || !Array.isArray(tree.children)) {
    inst.subTree = dressed(inst, tree);
    return inst.subTree;
  }
  // As in Vue: what falls on a component reaches into a list only where its compiler says so.
  if (!(tree.patchFlag > 0 && tree.patchFlag & ROOT_IN_LIST)) {
    inst.subTree = marked(inst, tree);
    return inst.subTree;
  }
  const [only, ...others] = tree.children.filter((child) => !isEmpty(child));
  if (isVNode(only) && others.length === 0) {
    // A copy: a render may give the same node each time.
    inst.subTree = cloneVNode(tree);
    inst.subTree.children = tree.children.map((child) =>
      child === only ? dressed(inst, only) : child,
    );
  }
  return inst.subTree;
}

export function call(inst: Instance, hook: HookName): void {
  runIn(inst, 'setup', () => guarded(inst.hooks[hook], inst, hook));
}

export function stop(inst: Instance): void {
  inst.scope.stop();
}

export function publicOf(inst: Instance): unknown {
  const living = inst as Living;
  if (living.exposed === null) return living.proxy;
  // Under this name Vue's own `withDirectives` finds the same object.
  living.exposeProxy ??= new Proxy(proxyRefs(markRaw(living.exposed)), {
    get: (exposed, key) => {
      if (key in exposed) return Reflect.get(exposed, key);
      return String(key).startsWith('$') ? Reflect.get(living.proxy, key) : undefined;
    },
    has: (exposed, key) => key in exposed || (String(key).startsWith('$') && key in living.proxy),
  }) as unknown as ComponentPublicInstance;
  return living.exposeProxy;
}
