// The props object of one element a copy's view draws (`view.ts`): its classes, attributes,
// properties, style and listeners, and what the package's own render measured on it, each under
// the test it holds by: always, at one index of a loop, while open, or inside one parent.

import type { IrBinding, IrComponent } from '../ir.ts';
import { carriedMembers, MADE } from './carried/carried.ts';
import type { Measured } from './measured.ts';
import {
  attributeValue,
  eventName,
  inputKey,
  propNames,
  reactAttribute,
  reactEvent,
} from './names.ts';
import { type Bound, type Emit, js, key, opens, PARENT, quote } from './view-script.ts';

/** The note in the copy's code before what the package's own render measured: a fact, a default. */
export const MEASURED_NOTE = "/* Measured in the package's own render. */";

/**
 * Whether the front end left this binding open as an input of a directive it does not know: an
 * entry named `[name]`, which no member is.
 */
const directiveInput = (emit: Emit, binding: IrBinding): boolean =>
  binding.target === 'property' &&
  emit.component.open.some(
    (entry) => entry.name === `[${binding.name}]` && entry.readBy === 'property',
  );

/**
 * The fields of an element's props object; `extra.classes` go after the element's own. The part
 * drawn in place of the host (`emit.host`) takes what the host is given: the rest first, and
 * `className` after its own classes.
 */
export function fields(
  emit: Emit,
  item: Bound,
  nested: IrComponent | undefined,
  extra: { classes: string[] },
): string[] {
  const out: string[] = [];
  const open = opens(emit);
  const atIndex = (fact: Measured['nodes'][number]): string[] =>
    fact.item === undefined ? [] : [`$index === ${fact.item}`];
  // Each fact with the test it stands under: what the package's code adds once open, the open
  // state; what only the elements at one index of a loop hold, that index; what it adds where a
  // parent draws this component, that parent's name.
  const measured = [
    ...emit.fact(item).map((fact) => ({ fact, test: atIndex(fact).join(' && ') })),
    ...emit.opened(item).map((fact) => ({ fact, test: [open, ...atIndex(fact)].join(' && ') })),
    ...emit
      .parents(item)
      .map(({ parent, fact }) => ({ fact, test: `${PARENT} === ${quote(parent)}` })),
  ];
  const standsFor = item === emit.host;
  const classes = [
    ...(item.attributes.class ? [quote(item.attributes.class)] : []),
    ...item.bound
      .filter((binding) => binding.target === 'class')
      .map((binding) =>
        binding.name === ''
          ? js(emit, binding.value)
          : `when(${js(emit, binding.value)}, ${quote(binding.name)})`,
      ),
    ...measured.flatMap(({ fact, test }) =>
      fact.classes.map((name) => {
        const one = quote(name);
        return `${MEASURED_NOTE} ${test === '' ? one : `when(${test}, ${one})`}`;
      }),
    ),
    ...extra.classes,
    ...(standsFor ? ['className'] : []),
  ];
  if (classes.length > 0) out.push(`className: cx(${classes.join(', ')})`);

  const nestedProps = nested === undefined ? new Map<string, string>() : propNames(nested);
  const nestedInput = (source: string) => nested?.props.find((one) => one.source === source);
  const nestedProp = (source: string): string | undefined => {
    const prop = nestedInput(source);
    return prop === undefined ? undefined : nestedProps.get(prop.name);
  };

  const attributes: string[] = [];
  for (const [name, value] of Object.entries(item.attributes)) {
    if (name === 'class') continue;
    const input = nestedInput(name);
    const prop = nestedProp(name);
    if (input !== undefined && prop !== undefined)
      out.push(`${key(prop)}: ${JSON.stringify(attributeValue(input, value))}`);
    else attributes.push(`${key(reactAttribute(item.tag, name))}: ${quote(value)}`);
  }
  for (const binding of item.bound)
    if (binding.target === 'attribute')
      attributes.push(`${key(reactAttribute(item.tag, binding.name))}: ${js(emit, binding.value)}`);
  for (const { fact, test } of measured)
    for (const [name, value] of Object.entries<string>(fact.attributes)) {
      const one = quote(value);
      const given = test === '' ? one : `${test} ? ${one} : undefined`;
      attributes.push(`${MEASURED_NOTE} ${key(reactAttribute(item.tag, name))}: ${given}`);
    }
  if (attributes.length > 0) out.push(`...attrs({ ${attributes.join(', ')} })`);

  // An input of a nested component the package's render held one value of in every example takes
  // that value: the copy could not work it out (`nestedReads`).
  const measuredInput = (source: string): string | undefined => {
    const input = nestedInput(source);
    if (nested === undefined || input === undefined) return undefined;
    const name = inputKey(nested.name, input.name);
    if (!Object.hasOwn(emit.held, name)) return undefined;
    return `${MEASURED_NOTE} ${JSON.stringify(emit.held[name])}`;
  };
  const properties: string[] = [];
  for (const binding of item.bound) {
    if (binding.target !== 'property') continue;
    const prop = nestedProp(binding.name);
    if (prop !== undefined)
      out.push(`${key(prop)}: ${measuredInput(binding.name) ?? js(emit, binding.value)}`);
    else if (!directiveInput(emit, binding))
      properties.push(`${key(binding.name)}: ${js(emit, binding.value)}`);
  }
  if (properties.length > 0) out.push(`...props(${quote(item.tag)}, { ${properties.join(', ')} })`);

  const style = item.bound.filter((binding) => binding.target === 'style' && binding.name !== '');
  if (style.length > 0) {
    const pairs = style.map((binding) => `${quote(binding.name)}: ${js(emit, binding.value)}`);
    out.push(`style: styles({ ${pairs.join(', ')} })`);
  }

  for (const listener of item.listeners) {
    const output = nested?.events.find((one) => one.source === listener.event);
    const handler = output === undefined ? reactEvent(listener.event) : eventName(output.source);
    if (handler !== null)
      out.push(`${handler}: ($event: unknown) => {\n      ${js(emit, listener.handler)};\n    }`);
  }
  // An element the template names is marked for the class its copy carries: its view queries and
  // the template's reads by that name find it.
  if (item.ref !== undefined && carriedMembers(emit.component).size > 0)
    out.push(`ref: refer(${MADE}, ${quote(item.ref)})`);
  // An element that makes directives of the package makes their carried classes, each given what
  // the template binds to its inputs, inside the copy's instance when it carries its class.
  if (item.directives !== undefined && emit.component.carried !== undefined) {
    const made = carriedMembers(emit.component).size > 0 ? MADE : 'null';
    const bound = Object.entries(item.directives).map(([name, inputs]) => {
      const given = Object.entries(inputs).map(
        ([input, value]) => `${key(input)}: ${js(emit, value)}`,
      );
      return `${key(name)}: { ${given.join(', ')} }`;
    });
    out.push(`ref: directed($carried, ${made}, { ${bound.join(', ')} })`);
  }
  return standsFor ? ['...rest', ...out] : out;
}
