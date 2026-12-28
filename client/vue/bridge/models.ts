// The models of a component: the props it asks its parent to change, with `update:<prop>`.

import { type ComponentOptions, camelize } from 'vue';
import type { Values } from '../instance/instance.ts';
import { optionsOf } from '../instance/options.ts';

function modelsOf(component: ComponentOptions): string[] {
  const { props, emits } = optionsOf(component);
  return [...emits]
    .filter((event) => event.startsWith('update:'))
    .map((event) => camelize(event.slice('update:'.length)))
    .filter((name) => Object.hasOwn(props, name));
}

/**
 * Sets on `props` a listener for each model that hands `keep` the sent value, before the listeners
 * already there hear it; answers the models' names.
 */
export function keepModels(
  component: ComponentOptions,
  props: Values,
  keep: (name: string, value: unknown) => void,
): string[] {
  const names = modelsOf(component);
  for (const name of names) {
    const listener = `onUpdate:${name}`;
    // A parent that copies the node may have put a listener of its own beside the first.
    const heard = [props[listener]].flat();
    props[listener] = (value: unknown, ...more: unknown[]): void => {
      keep(name, value);
      for (const run of heard) if (typeof run === 'function') run(value, ...more);
    };
  }
  return names;
}
