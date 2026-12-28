// `vue` as a package gets it in a page of kitvas: Vue itself, and over it each name whose original
// needs Vue's renderer or the instance that its renderer sets up, or takes a node, which may be an
// element of React here. `withCtx`, `withDirectives` and `renderSlot` stay Vue's own: a render runs
// with its instance known to Vue, and a setup in its instance's scope.

import { isValidElement } from 'react';
import { createPortal } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type {
  App,
  AsyncComponentLoader,
  AsyncComponentOptions,
  Component,
  ComponentInternalInstance,
  ComponentPublicInstance,
  Directive,
  VNode,
  VNodeTypes,
} from 'vue';
import * as Vue from 'vue';
import { answeredNode } from './bridge/nodes.ts';
import { draw } from './draw/draw.ts';
import { telling } from './instance/hooks.ts';
import { current, type Instance, publicOf, runIn } from './instance/instance.ts';
import { drawNow } from './instance/schedule.ts';

export * from 'vue';
export {
  getCurrentInstance,
  hasInjectionContext,
  inject,
  onActivated,
  onBeforeMount,
  onBeforeUnmount,
  onBeforeUpdate,
  onDeactivated,
  onErrorCaptured,
  onMounted,
  onRenderTracked,
  onRenderTriggered,
  onServerPrefetch,
  onUnmounted,
  onUpdated,
  provide,
  useAttrs,
  useCssModule,
  useCssVars,
  useId,
  useModel,
  useSlots,
  useTemplateRef,
  useTransitionState,
} from './instance/hooks.ts';
export { withAsyncContext } from './instance/instance.ts';
export { watch, watchEffect } from './instance/watch.ts';

// Vue looks a name up in the instance that renders; a setup may ask too.
const lookedUp = <T>(run: () => T): T => runIn(current(), 'render', run);

export const resolveComponent = (name: string, self?: boolean): Component | string =>
  lookedUp(() => Vue.resolveComponent(name, self));
export const resolveDynamicComponent = (component: unknown): VNodeTypes =>
  lookedUp(() => Vue.resolveDynamicComponent(component));
export const resolveDirective = (name: string): Directive | undefined =>
  lookedUp(() => Vue.resolveDirective(name));

/** A package asks this of what a page's function answers, and makes a text of all that is no node. */
export const isVNode = (value: unknown): value is VNode =>
  Vue.isVNode(value) || isValidElement(value);

const takingElements = <Make extends (...args: never[]) => VNode>(make: Make): Make =>
  ((...args: unknown[]) => make(...(args.map(answeredNode) as never[]))) as unknown as Make;

export const h = takingElements(Vue.h);
export const createVNode = takingElements(Vue.createVNode);
export const createBlock = takingElements(Vue.createBlock);
export const cloneVNode = takingElements(Vue.cloneVNode);

type Container = Element | ShadowRoot;

const roots = new WeakMap<Container, Root>();

/** A vnode into an element of its own, as packages do for a message or a dialog opened by a call. */
export function render(vnode: VNode | null, container: Container): void {
  const known = roots.get(container);
  if (vnode === null) {
    roots.delete(container);
    drawNow(() => known?.unmount());
    return;
  }
  // Beside what the container holds already, as in Vue: a root in it would empty it.
  const root = known ?? createRoot(document.createDocumentFragment());
  if (!known) {
    roots.set(container, root);
    // A package may move what was drawn to another place; React looks for it here.
    container.removeChild = <T extends Node>(child: T): T => {
      (child as unknown as ChildNode).remove();
      return child;
    };
  }
  drawNow(() => root.render(createPortal(draw(vnode, null), container)));
}

/** A second application, with a context of its own. */
export function createApp(component: Component, props?: Record<string, unknown> | null): App {
  const made = telling(Vue.createApp(component, props));
  const cleanups: (() => void)[] = [];
  let container: Container | null = null;
  return Object.assign(made, {
    mount(to: Container | string): ComponentPublicInstance {
      container = typeof to === 'string' ? (document.querySelector(to) as Element) : to;
      container.textContent = '';
      const vnode = Vue.createVNode(made._component, made._props);
      vnode.appContext = made._context;
      render(vnode, container);
      made._container = container;
      made._instance = vnode.component;
      // While React puts another draw in the page this one waits, and there is no instance yet.
      const inst = vnode.component as unknown as Instance | null;
      return (inst && publicOf(inst)) as ComponentPublicInstance;
    },
    onUnmount(run: () => void) {
      cleanups.push(run);
    },
    unmount() {
      if (container === null) return;
      for (const run of cleanups) run();
      render(null, container);
      container = null;
    },
  });
}

type AsyncComponent = {
  __asyncLoader(): Promise<Component>;
  readonly __asyncResolved: Component | undefined;
  setup(): () => VNode | null;
};

/** Vue's own loader, with a setup that does not read Vue's private instance. */
export function defineAsyncComponent(
  source: AsyncComponentLoader | AsyncComponentOptions,
): Component {
  const {
    delay = 200,
    errorComponent,
    loadingComponent,
    timeout,
  }: Partial<AsyncComponentOptions> = typeof source === 'function' ? {} : source;
  const made = Vue.defineAsyncComponent(source) as unknown as AsyncComponent;
  made.setup = () => {
    const inst = current() as Instance;
    const loaded = Vue.shallowRef<Component>();
    loaded.value = made.__asyncResolved;
    const failed = Vue.shallowRef<unknown>();
    const waited = Vue.ref(delay === 0);
    const fail = (error: unknown): void => {
      if (inst.isUnmounted) return;
      failed.value = error;
      Vue.handleError(
        error,
        inst as unknown as ComponentInternalInstance,
        Vue.ErrorCodes.ASYNC_COMPONENT_LOADER,
        !errorComponent,
      );
    };
    if (!loaded.value) {
      const timers = [
        setTimeout(() => {
          waited.value = true;
        }, delay),
      ];
      if (timeout !== undefined) {
        timers.push(
          setTimeout(() => {
            if (!loaded.value) fail(new Error(`Async component timed out after ${timeout}ms.`));
          }, timeout),
        );
      }
      Vue.onScopeDispose(() => {
        for (const timer of timers) clearTimeout(timer);
      });
      made.__asyncLoader().then((component) => {
        loaded.value = component;
      }, fail);
    }
    return () => {
      const { children, props, ref } = inst.vnode;
      if (loaded.value) {
        const inner = Vue.createVNode(loaded.value, props, children);
        inner.ref = ref;
        return inner;
      }
      if (failed.value && errorComponent) {
        return Vue.createVNode(errorComponent, { error: failed.value });
      }
      return loadingComponent && waited.value ? Vue.createVNode(loadingComponent) : null;
    };
  };
  return made as unknown as Component;
}
