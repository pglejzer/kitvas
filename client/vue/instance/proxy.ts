// `this` of a component.

import type { ComponentPublicInstance } from 'vue';
import { nextTick } from 'vue';
import { type Instance, publicOf, type Values } from './instance.ts';
import { type Fn, getterOf, optionsOf, type WatchRule } from './options.ts';
import { queueRedraw } from './schedule.ts';
import { watch } from './watch.ts';

const NAMED: Record<string, (inst: Instance) => unknown> = {
  $: (inst) => inst,
  $el: (inst) => inst.vnode.el,
  $data: (inst) => inst.data,
  $props: (inst) => inst.props,
  $attrs: (inst) => inst.attrs,
  $slots: (inst) => inst.slots,
  $refs: (inst) => inst.refs,
  $parent: (inst) => (inst.parent ? publicOf(inst.parent) : null),
  $root: (inst) => publicOf(inst.root),
  // There are no custom elements to host a component.
  $host: () => null,
  $emit: (inst) => inst.emit,
  $options: (inst) => optionsOf(inst.type).merged,
  $forceUpdate: (inst) => () => queueRedraw(inst.update),
  $nextTick: (inst) => (run?: Fn) => (run ? nextTick(run.bind(inst.proxy)) : nextTick()),
  $watch: (inst) => (source: string | Fn, to: unknown, options?: WatchRule) => {
    const self = inst.proxy;
    const getter = typeof source === 'string' ? getterOf(self, source) : source.bind(self, self);
    const rule = typeof to === 'function' ? options : (to as WatchRule);
    const handler = (typeof to === 'function' ? to : rule?.handler) as Fn;
    // In the instance's scope, so that it stops with the instance.
    return inst.scope.run(() => watch(getter, handler.bind(self), rule));
  },
};

export function proxyOf(inst: Instance): ComponentPublicInstance {
  const holderOf = (key: string | symbol): Values | undefined =>
    [inst.setupState, inst.data, inst.props, inst.ctx].find((state) => Object.hasOwn(state, key));
  const global = (key: string | symbol): boolean =>
    Object.hasOwn(inst.appContext.config.globalProperties, key);
  /** The class names of the component's `<style module>` of this name. */
  const sheet = (key: string | symbol): unknown =>
    (inst.type as unknown as { __cssModules?: Values }).__cssModules?.[key as string];

  return new Proxy(inst.ctx, {
    get(_, key) {
      // Vue's mark for an object that reactivity leaves as it is.
      if (key === '__v_skip') return true;
      const name = key as string;
      const holder = holderOf(key);
      if (holder) return holder[name];
      if (Object.hasOwn(NAMED, key)) return NAMED[name]?.(inst);
      if (sheet(key) !== undefined) return sheet(key);
      return global(key) ? inst.appContext.config.globalProperties[name] : undefined;
    },
    set(ctx, key, value) {
      const holder = [inst.setupState, inst.data].find((state) => Object.hasOwn(state, key));
      return Reflect.set(holder ?? ctx, key, value);
    },
    has: (_, key) =>
      holderOf(key) !== undefined ||
      Object.hasOwn(NAMED, key) ||
      sheet(key) !== undefined ||
      global(key),
  }) as unknown as ComponentPublicInstance;
}
