// The props object of one element a copy's view draws (`view.ts`): its classes, attributes,
// properties, style and listeners, and what the package's own render measured on it, each under
// the test it holds by: always, at one index of a loop, while open, or inside one parent. And the
// line that reads the copy's behaviour, with what the package's instance held (`selfOf`).

import type { IrBinding, IrComponent, IrMotion, IrNode } from '../ir.ts';
import { refsIn } from '../ir-walk.ts';
import { MADE, makesClass, selfMembers } from './carried/carried.ts';
import { HOST_CLASSES } from './carried/directives.ts';
import type { Measured } from './measured.ts';
import {
  attributeValue,
  eventName,
  ignored,
  inputKey,
  propNames,
  reactAttribute,
  reactEvent,
} from './names.ts';
import { calledOnNull } from './reads.ts';
import { type Bound, type Emit, js, key, opens, PARENT, quote } from './view-script.ts';
import type { Within } from './within.ts';

/** The note in the copy's code before what the package's own render measured: a fact, a default. */
export const MEASURED_NOTE = "/* Measured in the package's own render. */";

/**
 * The line that reads the behaviour of `name`: its skeleton (`skeleton`: one is left), then what
 * its carried class answers (`carried`: the entries `carry` falls back on, `carriedSelf`). Inside
 * each parent that names itself to it (`parents`), what the package's instance held there stands
 * in where the class answers nothing (it joins `carried`, after its defaults); without a class it
 * answers ahead of the skeleton. While `open` holds, what it held once opened (`opened`, by
 * member) answers ahead of all. Each value is marked as measured: a kept answer of a state at rest
 * cannot draw otherwise than the package does. A member the view calls (`members`) answers by a
 * function that returns its value.
 */
export function selfOf(
  name: string,
  open: string,
  opened: Record<string, unknown>,
  parents: Within[],
  members: Emit['open'],
  { skeleton, carried }: { skeleton: boolean; carried: string[] | null },
): string[] {
  const hook = `use${name}(given)`;
  const answered = (holds: string, held: Record<string, unknown>): string[] => {
    const answers = Object.entries(held).map(([member, value]) => {
      const one = JSON.stringify(value);
      const answer = members.get(member)?.called ? `() => (${one})` : one;
      return `${MEASURED_NOTE} ${key(member)}: ${answer}`;
    });
    return answers.length === 0 ? [] : [`...(${holds} ? { ${answers.join(', ')} } : {})`];
  };
  const within = parents.flatMap(({ parent, members }) =>
    answered(`${PARENT} === ${quote(parent)}`, members),
  );
  const lines = answered(open, opened);
  if (carried === null && within.length + lines.length === 0) return [`  const self = ${hook};`];
  const own = [
    ...(skeleton ? [`...${hook}`] : []),
    ...(carried === null
      ? within
      : [`...carry(${MADE}, { ${[...carried, ...within].join(', ')} })`]),
    ...lines,
  ];
  return ['  const self = {', ...own.map((one) => `    ${one},`), '  };'];
}

/**
 * The value of the option a select's template marks as chosen (a plain `selected`): the option's
 * `value`, or its text, as the page reads an option with none. The select takes it as its first
 * value; undefined when its template marks none.
 */
export function chosenOption(children: IrNode[]): string | undefined {
  for (const child of children)
    if (child.kind === 'element' && child.tag === 'option' && 'selected' in child.attributes)
      return (
        child.attributes.value ??
        child.children.flatMap((one) => (one.kind === 'text' ? [one.value] : [])).join('')
      );
  return undefined;
}

/**
 * Whether the front end left this binding open as an input of a directive it does not know: an
 * entry named `[name]`, which no member is.
 */
const directiveInput = (emit: Emit, binding: IrBinding): boolean =>
  binding.target === 'property' &&
  emit.component.open.some(
    (entry) => entry.name === `[${binding.name}]` && entry.readBy === 'property',
  );

/** The script of each class binding of `bound`: the whole class, or one class while its value holds. */
const boundClasses = (emit: Emit, bound: IrBinding[]): string[] =>
  bound
    .filter((binding) => binding.target === 'class')
    .map((binding) =>
      binding.name === ''
        ? js(emit, binding.value)
        : `when(${js(emit, binding.value)}, ${quote(binding.name)})`,
    );

/**
 * The classes the host of the directive `name` binds, as a function of the instance made on the
 * element (`HOST_CLASSES`) and of what reads a member of it (`value`): a member the host calls is
 * called on the instance, and its inputs and each other member are read by what they hold, a
 * signal's value. None when its host binds no class.
 */
function hostClasses(emit: Emit, name: string): string[] {
  const own = emit.catalog.component(name);
  const looks = own === undefined ? [] : own.host.bound.filter((one) => one.target === 'class');
  if (own === undefined || looks.length === 0) return [];
  const open = selfMembers(own);
  const byValue = (names: string[]) =>
    new Map(names.map((one) => [one, `value(${quote(one)})`] as const));
  const at: Emit = {
    ...emit,
    component: own,
    props: byValue(own.props.map((prop) => prop.name)),
    events: new Map(),
    open,
    looped: byValue([...open].flatMap(([one, { called }]) => (called ? [] : [one]))),
  };
  const given =
    'self: Record<string, (...args: unknown[]) => unknown>, value: (name: string) => unknown';
  return [`${quote(HOST_CLASSES)}: (${given}) => cx(${boundClasses(at, looks).join(', ')})`];
}

/**
 * The fields of an element's props object; `extra.classes` go after the element's own, and
 * `extra.ref` is the script of the ref the copy is given, which its own element's directives hand
 * the element on to. The part drawn in place of the host (`emit.host`) takes what the host is
 * given: the rest first, and `className` after its own classes.
 */
export function fields(
  emit: Emit,
  item: Bound,
  nested: IrComponent | undefined,
  extra: { classes: string[]; ref?: string },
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
    ...boundClasses(emit, item.bound),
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
  const attribute = (name: string, value: string): string[] =>
    ignored(name) ? [] : [`${key(reactAttribute(name))}: ${value}`];
  for (const [name, value] of Object.entries(item.attributes)) {
    // React takes the chosen option on its select (`chosenOption`), never on the option.
    if (name === 'class' || (item.tag === 'option' && name === 'selected')) continue;
    const input = nestedInput(name);
    const prop = nestedProp(name);
    if (input !== undefined && prop !== undefined)
      out.push(`${key(prop)}: ${JSON.stringify(attributeValue(input, value))}`);
    else attributes.push(...attribute(name, quote(value)));
  }
  for (const binding of item.bound)
    if (binding.target === 'attribute')
      attributes.push(...attribute(binding.name, js(emit, binding.value)));
  for (const { fact, test } of measured)
    for (const [name, value] of Object.entries<string>(fact.attributes)) {
      const one = quote(value);
      const given = test === '' ? one : `${test} ? ${one} : undefined`;
      attributes.push(...attribute(name, given).map((made) => `${MEASURED_NOTE} ${made}`));
    }
  if (attributes.length > 0) out.push(`...attrs({ ${attributes.join(', ')} })`);

  // An input of a nested component the package's render held one value of in every example takes
  // that value: the copy could not work it out (`nestedReads`). Where the copy's carried class
  // answers each member whose null the binding calls a method of, the binding is worked out once
  // each holds a value, and the measured value stands until then.
  const measuredInput = (binding: IrBinding): string | undefined => {
    const input = nestedInput(binding.name);
    if (nested === undefined || input === undefined) return undefined;
    const name = inputKey(nested.name, input.name);
    if (!Object.hasOwn(emit.held, name)) return undefined;
    const held = `${MEASURED_NOTE} ${JSON.stringify(emit.held[name])}`;
    const members = [...new Set(calledOnNull(binding.value).map((one) => one.member))];
    const lost = members.flatMap((member) =>
      member !== undefined && emit.open.has(member) ? [`self.${member} === null`] : [],
    );
    if (lost.length === 0 || lost.length < members.length) return held;
    return `${lost.join(' || ')} ? ${held} : ${js(emit, binding.value)}`;
  };
  const properties: string[] = [];
  for (const binding of item.bound) {
    if (binding.target !== 'property') continue;
    const prop = nestedProp(binding.name);
    if (prop !== undefined)
      out.push(`${key(prop)}: ${measuredInput(binding) ?? js(emit, binding.value)}`);
    else if (!directiveInput(emit, binding))
      properties.push(`${key(binding.name)}: ${js(emit, binding.value)}`);
  }
  if (properties.length > 0) out.push(`...props(${quote(item.tag)}, { ${properties.join(', ')} })`);

  // A binding of the whole style (its name is empty) goes first: one of a single property wins.
  const style = item.bound
    .filter((binding) => binding.target === 'style')
    .sort((a, b) => Number(a.name !== '') - Number(b.name !== ''));
  if (style.length > 0) {
    const pairs = style.map((binding) => `${quote(binding.name)}: ${js(emit, binding.value)}`);
    out.push(`style: styles({ ${pairs.join(', ')} })`);
  }

  // One on an output of a directive the element makes is that directive's (`heard` below).
  for (const listener of item.listeners) {
    if (listener.output !== undefined) continue;
    const output = nested?.events.find((one) => one.source === listener.event);
    const handler = output === undefined ? reactEvent(listener.event) : eventName(output.source);
    // The framework's `(focus)` and `(blur)` run when the element itself gains or loses focus; the
    // React prop bubbles, so a descendant's focus runs the handler only where the target is its own.
    const own =
      output === undefined && (listener.event === 'focus' || listener.event === 'blur')
        ? 'if (($event as Event).target !== ($event as Event).currentTarget) return;\n      '
        : '';
    if (handler !== null)
      out.push(
        `${handler}: ($event: unknown) => {\n      ${own}${js(emit, listener.handler)};\n    }`,
      );
  }
  // An element the template names is marked for the class its copy carries: its view queries and
  // the template's reads by that name find it.
  const named =
    item.ref !== undefined && makesClass(emit.component)
      ? `refer(${MADE}, ${quote(item.ref)})`
      : null;
  let ref = named ?? undefined;
  // An element that makes directives of the package makes their carried classes, each given what
  // the template binds to its inputs and the listeners it sets on its outputs, inside the copy's
  // instance when it carries its class. An element has one mark: the mark of its directives takes
  // the mark of its name with it. What is bound is read once the element is drawn, as the framework
  // binds once it made the view's elements: a name the template gives an element reads that element.
  if (item.directives !== undefined && emit.component.carried !== undefined) {
    const made = makesClass(emit.component) ? MADE : 'null';
    const drawn = makesClass(emit.component)
      ? {
          ...emit,
          looped: new Map([
            ...refsIn(emit.component.template).map(
              (ref) => [ref, `named(${MADE}, ${quote(ref)}, 0)`] as const,
            ),
            ...emit.looped,
          ]),
        }
      : emit;
    const bound = Object.entries(item.directives).map(([name, inputs]) => {
      const given = Object.entries(inputs).map(
        ([input, value]) => `${key(input)}: () => (${js(drawn, value)})`,
      );
      return `${key(name)}: { ${[...given, ...hostClasses(emit, name)].join(', ')} }`;
    });
    const heard = Object.keys(item.directives).flatMap((name) => {
      const handlers = item.listeners.flatMap(({ output, handler }) =>
        output?.directive === name
          ? [`${key(output.member)}: ($event: unknown) => {\n      ${js(emit, handler)};\n    }`]
          : [],
      );
      return handlers.length === 0 ? [] : [`${key(name)}: { ${handlers.join(', ')} }`];
    });
    const mark = named ?? extra.ref;
    const marks = [
      `{ ${bound.join(', ')} }`,
      `{ ${heard.join(', ')} }`,
      ...(mark === undefined ? [] : [mark]),
    ];
    ref = `directed($carried, ${made}, ${marks.join(', ')})`;
  }
  // An element that enters or leaves with a motion is handed on by `moving`, which gives it to its
  // other ref: where it stands for the host, the ref the copy is given.
  const moves = item.motion === undefined ? [] : motionFields(emit, item.motion);
  if (moves.length > 0) ref = `moving({ ${moves.join(', ')} }, ${ref ?? extra.ref ?? 'undefined'})`;
  if (ref !== undefined) out.push(`ref: ${ref}`);
  return standsFor ? ['...rest', ...out] : out;
}

/**
 * The fields of an element's motion as `moving` takes them: its classes as they are bound, and its
 * handlers as functions of `$event`.
 */
function motionFields(emit: Emit, motion: IrMotion): string[] {
  return (['enter', 'leave', 'onEnter', 'onLeave'] as const).flatMap((name) => {
    const expr = motion[name];
    if (expr === undefined) return [];
    const script = js(emit, expr);
    return [
      name.startsWith('on')
        ? `${name}: ($event: unknown) => {\n      ${script};\n    }`
        : `${name}: ${script}`,
    ];
  });
}
