// The props of a compiled component's entry in the kit: what its copy takes, each by the name the
// copy takes it by, with the type the package declares or its class's code tells.

import type { DescribedProp } from '../../described.ts';
import { MODEL, MODEL_CHANGE, takesModel } from '../../form-model.ts';
import type { IrComponent } from '../../ir.ts';
import type { Taken } from '../../ir-takes.ts';
import { literal } from '../at-rest.ts';
import { type Catalog, eventName, lookProps, propNames, slotProp } from '../names.ts';
import { broughtTo } from '../view/on-tag.ts';
import { takesChildren } from '../view.ts';

export type CompiledProp = Pick<DescribedProp, 'name' | 'default'> & Taken;

/** The inputs, each of the type the package declares, else of the kind its class's code tells. */
function inputsOf(component: IrComponent): CompiledProp[] {
  const names = propNames(component);
  const look = lookProps(component);
  const modeled = takesModel(component);
  return component.props.map((prop): CompiledProp => {
    const name = names.get(prop.name) ?? prop.name;
    if (modeled && prop.name === MODEL)
      return {
        name,
        type: 'union',
        takes: 'unknown',
        description: "The control's value in a form.",
      };
    const initial = literal(prop.initial);
    const compared = [...(look.get(prop.name) ?? [])];
    const taken = component.takes?.props[prop.name];
    if (prop.kind === 'boolean') {
      const first = typeof initial === 'boolean' ? { default: initial } : {};
      return { name, type: 'boolean', ...taken, ...first };
    }
    if (prop.kind === 'number') {
      const first = typeof initial === 'number' ? { default: initial } : {};
      return { name, type: 'number', ...taken, ...first };
    }
    const told = prop.kind === 'string' || compared.length > 0;
    const start = told && typeof initial === 'string' ? [initial] : [];
    const first = start[0] === undefined ? {} : { default: start[0] };
    const words = [...(taken?.values ?? []), ...compared];
    if (words.length > 0) {
      // Words its look asks for, of a type that is more than words: any other of it is valid too.
      const open = taken !== undefined && taken.type !== 'enum' ? { open: true as const } : {};
      const values = [...new Set([...start, ...words])];
      return { name, ...taken, type: 'enum', values, ...open, ...first };
    }
    if (prop.kind === 'string') return { name, type: 'string', ...taken, ...first };
    return taken === undefined ? { name, type: 'union', takes: 'unknown' } : { name, ...taken };
  });
}

function eventsOf(component: IrComponent): CompiledProp[] {
  const modeled = takesModel(component);
  return component.events.map((event): CompiledProp => {
    const takes = component.takes?.events[event.name];
    const said = takes === undefined ? {} : { takes };
    const heard =
      modeled && event.name === MODEL_CHANGE
        ? { description: 'Told each value the person picks.' }
        : {};
    return { name: eventName(event.source), type: 'callback', ...said, ...heard };
  });
}

/**
 * The props of the kit's entry: the inputs, the tag, the slots, the children and the events, then
 * those of the directives its tag brings, but one named as one before it.
 */
export function propsOf(component: IrComponent, catalog: Catalog): CompiledProp[] {
  const tags = component.host.tags;
  const tag: CompiledProp[] =
    tags.length > 1 ? [{ name: 'tag', type: 'enum', values: tags, default: tags[0] ?? 'div' }] : [];
  const slots = component.slots.flatMap((slot): CompiledProp[] =>
    slot.name === null ? [] : [{ name: slotProp(slot.name), type: 'node' }],
  );
  const children: CompiledProp[] = takesChildren(component)
    ? [{ name: 'children', type: 'node' }]
    : [];
  const brought = broughtTo(component, catalog).flatMap((one) => [
    ...inputsOf(one),
    ...eventsOf(one),
  ]);
  const own = [...inputsOf(component), ...tag, ...slots, ...children, ...eventsOf(component)];
  const named = new Set(own.map((one) => one.name));
  return [...own, ...brought.filter(({ name }) => !named.has(name) && named.add(name))];
}
