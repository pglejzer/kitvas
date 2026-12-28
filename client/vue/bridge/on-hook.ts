// A Vue composable as a React hook.

import { useState } from 'react';
import { createVNode, isReactive, isRef, proxyRefs } from 'vue';
import { Drawn } from '../draw/draw.ts';
import { current, type Instance } from '../instance/instance.ts';
import { queueRedraw } from '../instance/schedule.ts';
import { watch } from '../instance/watch.ts';

/** The refs and the reactive objects among what a composable gave. */
function changing(given: unknown): unknown[] {
  const parts: unknown[] = isRef(given) ? [given] : Object.values(given ?? {});
  return parts.filter((part) => isRef(part) || isReactive(part));
}

/**
 * The composable is the setup of a component that draws nothing and stands where the React component
 * does: it runs once, and lives and ends with it.
 */
export function onHook<Args extends unknown[]>(
  own: (...args: Args) => unknown,
): (...args: Args) => unknown {
  return function useOwn(...args) {
    const [held] = useState(() => {
      const setup = (): (() => null) => {
        const given = own(...args);
        const { update } = current() as Instance;
        // Deep: an item put in a list changes what a template shows of its ref too.
        watch(
          () => changing(given),
          () => queueRedraw(update),
          { deep: true },
        );
        const isHolder = typeof given === 'object' && given !== null && !isRef(given);
        made.given = isHolder ? proxyRefs(given) : given;
        return () => null;
      };
      const made = { vnode: createVNode({ name: own.name, setup }), given: undefined as unknown };
      return made;
    });
    Drawn({ vnode: held.vnode, owner: null });
    return isRef(held.given) ? held.given.value : held.given;
  };
}
