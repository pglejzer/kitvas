// A Vue component as a React component.

import { createElement, type FunctionComponent, type ReactNode, useContext } from 'react';
import type { ComponentOptions } from 'vue';
import { Drawn, Parent } from '../draw/draw.ts';
import type { Values } from '../instance/instance.ts';
import { reader } from '../instance/reads.ts';
import { MADE, nodeOf, toNode } from './nodes.ts';

reader.own?.(Parent);

export function onReact(component: ComponentOptions): FunctionComponent<Values> {
  function Bridged(given: Values): ReactNode {
    const owner = useContext(Parent);
    return createElement(Drawn, { vnode: nodeOf(component, given, null, toNode), owner });
  }
  const { displayName, name, __name } = component as {
    displayName?: string;
    name?: string;
    __name?: string;
  };
  Bridged.displayName = displayName || name || __name || 'Component';
  MADE.set(Bridged, component);
  reader.bridged?.(component, Bridged);
  return Bridged;
}
