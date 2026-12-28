// The props object of one element a copy's view draws (`view.ts`): its classes, attributes,
// properties, style and listeners, and what the package's own render measured on it, each under
// the test it holds by: always, at one index of a loop, while open, or inside one parent. And the
// line that reads the copy's behaviour, with what the package's instance held (`selfOf`).

import type { IrBinding, IrComponent, IrExpr, IrListener, IrMotion, IrNode } from '../ir.ts';
import { refsIn, showsElsewhere } from '../ir-walk.ts';
import { MADE, makesClass, selfMembers } from './carried/carried.ts';
import {
  HOST_ATTRIBUTES,
  HOST_CLASSES,
  HOST_LISTENERS,
  HOST_STYLES,
} from './carried/directives.ts';
import type { Measured } from './measured.ts';
import {
  attributeValue,
  eventName,
  heardAs,
  ignored,
  inputKey,
  propNames,
  reactAttribute,
  reactEvent,
  STAYS,
} from './names.ts';
import { calledOnNull } from './reads.ts';
import { broughtTo, heardOnTag, inputsOnTag } from './view/on-tag.ts';
import {
  AROUND,
  type Bound,
  type Emit,
  js,
  key,
  madeOf,
  opens,
  PARENT,
  quote,
} from './view-script.ts';
import type { Within } from './within.ts';

/** The note in the copy's code before what the package's own render measured: a fact, a default. */
export const MEASURED_NOTE = "/* Measured in the package's own render. */";

/**
 * The line that reads the behaviour of `name`: its skeleton (`skeleton`: one is left), then what
 * its carried class answers (`carried`: the entries `carry` falls back on, `carriedSelf`). Inside
 * each parent that names itself to it (`parents`), what the package's instance held there stands
 * in where the class answers nothing (it joins `carried`, after its defaults), and while `open`
 * holds, what it held once opened (`opened`, by member) where the class has set nothing; without a
 * class both answer ahead of the skeleton. Each value is marked as measured: a kept answer of a state at rest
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
    return answers.length === 0 ? [] : [`${holds} ? { ${answers.join(', ')} } : {}`];
  };
  const spread = (one: string): string => `...(${one})`;
  const within = parents.flatMap(({ parent, members }) =>
    answered(`${PARENT} === ${quote(parent)}`, members),
  );
  const stood = answered(open, opened);
  if (carried === null && within.length + stood.length === 0) return [`  const self = ${hook};`];
  const own = [
    ...(skeleton ? [`...${hook}`] : []),
    ...(carried === null
      ? [...within, ...stood].map(spread)
      : [
          `...carry(${[MADE, `{ ${[...carried, ...within.map(spread)].join(', ')} }`, ...stood].join(', ')})`,
        ]),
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
 * The script of the styles `bound` binds; none when it binds none. A binding of the whole style (its
 * name is empty) goes first: one of a single property wins.
 */
function boundStyles(emit: Emit, bound: IrBinding[]): string[] {
  const pairs = bound
    .filter((binding) => binding.target === 'style')
    .sort((a, b) => Number(a.name !== '') - Number(b.name !== ''))
    .map((binding) => `${quote(binding.name)}: ${js(emit, binding.value)}`);
  return pairs.length === 0 ? [] : [`styles({ ${pairs.join(', ')} })`];
}

/**
 * The classes (`HOST_CLASSES`), the styles (`HOST_STYLES`), the attributes (`HOST_ATTRIBUTES`, by
 * name) and the listeners (`HOST_LISTENERS`) the host of the directive `name` binds, each as a
 * function of the instance made on the element and of what reads a member of it (`value`), a
 * listener's of the event too: a member the host calls is called on the instance, and its inputs and
 * each other member are read by what they hold, a signal's value. None of what its host does not
 * bind.
 */
function hostBindings(emit: Emit, name: string): string[] {
  const own = emit.catalog.component(name);
  if (own === undefined) return [];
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
  const classes = boundClasses(at, own.host.bound);
  const attributes = own.host.bound
    .filter((binding) => binding.target === 'attribute')
    .map((binding) => `${quote(binding.name)}: ${js(at, binding.value)}`);
  // What a listener writes (`write`) is set on the directive, never on the class of the view.
  const heard = `${given}, $event: unknown, ${MADE}: object`;
  const hears = own.host.listeners.map(({ event, handler }) => {
    const { keys } = heardAs(event);
    const runs = js(at, handler);
    const held = keys === undefined ? runs : `keyed($event, ${quote(keys)}) ? ${runs} : undefined`;
    return `${key(event)}: (${heard}) => ${held}`;
  });
  return [
    ...(classes.length === 0
      ? []
      : [`${quote(HOST_CLASSES)}: (${given}) => cx(${classes.join(', ')})`]),
    ...boundStyles(at, own.host.bound).map(
      (style) => `${quote(HOST_STYLES)}: (${given}) => ${style}`,
    ),
    ...(attributes.length === 0
      ? []
      : [`${quote(HOST_ATTRIBUTES)}: (${given}) => ({ ${attributes.join(', ')} })`]),
    ...(hears.length === 0 ? [] : [`${quote(HOST_LISTENERS)}: { ${hears.join(', ')} }`]),
  ];
}

/**
 * What the template hands the directives on an element or a template, each by its class's name: what
 * it binds to their inputs, with `more` of each, and the listeners it sets on their outputs. What is
 * bound is read once the view is drawn, as the framework binds once it made the view's elements: a
 * name the template gives an element reads that element.
 */
export function handed(
  emit: Emit,
  directives: Record<string, Record<string, IrExpr>>,
  listeners: IrListener[],
  more: (name: string) => string[],
): [string, string] {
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
  const bound = Object.entries(directives).map(([name, inputs]) => {
    const given = Object.entries(inputs).map(
      ([input, value]) => `${key(input)}: () => (${js(drawn, value)})`,
    );
    return `${key(name)}: { ${[...given, ...more(name)].join(', ')} }`;
  });
  const heard = Object.keys(directives).flatMap((name) => {
    const byMember = new Map<string, IrExpr[]>();
    for (const { output, handler } of listeners)
      if (output?.directive === name)
        byMember.set(output.member, [...(byMember.get(output.member) ?? []), handler]);
    const handlers = [...byMember].map(
      ([member, all]) => `${key(member)}: ${hearing(all.map((one) => `${js(emit, one)};`))}`,
    );
    return handlers.length === 0 ? [] : [`${key(name)}: { ${handlers.join(', ')} }`];
  });
  return [`{ ${bound.join(', ')} }`, `{ ${heard.join(', ')} }`];
}

/** The listener that runs statements in turn: a two-way binding and a listener may hear one output. */
const hearing = (runs: string[]): string =>
  `($event: unknown) => {\n      ${runs.join('\n      ')}\n    }`;

/**
 * The fields of an element's props object; `extra.classes` go after the element's own, and
 * `extra.ref` is the script of the ref the copy is given, which its own element's directives hand
 * the element on to. The part drawn in place of the host (`emit.host`) takes what the host is
 * given: `className` after its own classes. What a person gives either (`rest`) stands as the
 * framework ranks what is written on the tag: over the host's plain attributes, under its bound
 * ones; its style over theirs; and its handler of an event the host hears runs after the host's.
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
  const takesRest = standsFor || extra.ref !== undefined;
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
  // The host's plain attributes, but one it binds too: what a person gives wins over them.
  const plain: string[] = [];
  const styled: string[] = [];
  const attribute = (name: string, value: string): string[] =>
    ignored(name) ? [] : [`${key(reactAttribute(name))}: ${value}`];
  const isBound = (name: string): boolean =>
    item.bound.some((one) => one.target === 'attribute' && one.name === name);
  for (const [name, value] of Object.entries(item.attributes)) {
    // React takes the chosen option on its select (`chosenOption`), never on the option.
    if (name === 'class' || (item.tag === 'option' && name === 'selected')) continue;
    if (takesRest && name === 'style') {
      styled.push(`styles({ "": ${quote(value)} })`);
      continue;
    }
    const input = nestedInput(name);
    const prop = nestedProp(name);
    if (input !== undefined && prop !== undefined)
      out.push(`${key(prop)}: ${JSON.stringify(attributeValue(input, value))}`);
    else (takesRest && !isBound(name) ? plain : attributes).push(...attribute(name, quote(value)));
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

  styled.push(...boundStyles(emit, item.bound));
  if (takesRest && styled.length > 0) styled.push('(get(rest, "style") as object)');
  const [style] = styled;
  if (style !== undefined)
    out.push(
      `style: ${styled.length === 1 ? style : `{ ${styled.map((one) => `...${one}`).join(', ')} }`}`,
    );

  // One on an output of a directive the element makes is that directive's (`handed` below), and the
  // nested component's too where it has an output of that name: both send it. The listeners one
  // React prop hears (each with its own key filter) run in turn.
  const heard = new Map<string, string[]>();
  for (const listener of item.listeners) {
    const output = nested?.events.find((one) => one.source === listener.event);
    if (output === undefined && listener.output !== undefined) continue;
    const { event, keys } = heardAs(listener.event);
    const handler = output === undefined ? reactEvent(event) : eventName(output.source);
    if (handler === null) continue;
    // The framework's `(focus)`, `(blur)`, `(load)` and `(error)` run for the element itself; the
    // React prop bubbles, so a descendant's runs the handler only where the target is its own.
    // It bubbles out of a template shown elsewhere too, which may stand outside the element.
    const own =
      output !== undefined
        ? []
        : STAYS.has(event)
          ? ['($event as Event).target === ($event as Event).currentTarget']
          : showsElsewhere(emit.component.template)
            ? [
                '(($event as Event).currentTarget as Node).contains(($event as Event).target as Node)',
              ]
            : [];
    const tests = [...own, ...(keys === undefined ? [] : [`keyed($event, ${quote(keys)})`])];
    const runs = `${tests.length === 0 ? '' : `if (${tests.join(' && ')}) `}${js(emit, listener.handler)};`;
    heard.set(handler, [...(heard.get(handler) ?? []), runs]);
  }
  for (const [handler, runs] of heard) {
    // A member of the class draws the copies again itself, a function a value holds does not.
    if (makesClass(emit.component) && runs.some((one) => /\b(?:send|call)\(/.test(one)))
      runs.push('drawsAgain();');
    const hears = hearing(runs);
    out.push(`${handler}: ${takesRest ? `thenGiven(rest, ${quote(handler)}, ${hears})` : hears}`);
  }
  // An element the template names is marked for the class its copy carries: its view queries and
  // the template's reads by that name find it.
  const reads = item.reads === undefined ? '' : `, ${JSON.stringify(item.reads)}`;
  const named =
    (item.ref !== undefined || reads !== '') && makesClass(emit.component)
      ? `refer(${MADE}, ${JSON.stringify(item.ref ?? null)}${reads})`
      : null;
  let ref = named ?? undefined;
  // An element that makes directives of the package makes their carried classes, each given what
  // the template binds to its inputs and the listeners it sets on its outputs, inside the copy's
  // instance when it carries its class. An element has one mark: the mark of its directives takes
  // the mark of its name with it. Those one of the host's several tags brings are among them while
  // the copy is drawn with that tag.
  const { directives = {}, onTag = {} } = item;
  if ((item.directives ?? item.onTag) !== undefined && emit.component.carried !== undefined) {
    const mark = named ?? extra.ref;
    const inside = emit.inPart && nested === undefined;
    // Those the copy's own tag brings are handed what the copy is given for them.
    const own = extra.ref === undefined ? [] : broughtTo(emit.component, emit.catalog);
    const more = (name: string): string[] => [
      ...own.filter((one) => one.name === name).flatMap(inputsOnTag),
      ...hostBindings(emit, name),
    ];
    const [bound, heard] = handed(emit, directives, item.listeners, more);
    const brought = Object.entries(onTag).map(([tag, names]) => {
      const [made] = handed(emit, Object.fromEntries(names.map((name) => [name, {}])), [], more);
      return `...((tag === ${quote(tag)} ? ${made} : {}) as object)`;
    });
    const told = own
      .filter((one) => one.events.length > 0)
      .map((one) => `${key(one.name)}: { ${heardOnTag(one).join(', ')} }`);
    const marks = [
      brought.length === 0 ? bound : `{ ...${bound}, ${brought.join(', ')} }`,
      told.length === 0 ? heard : `{ ...${heard}, ${told.join(', ')} }`,
      ...(mark === undefined && !inside ? [] : [mark ?? 'undefined']),
      ...(inside ? [AROUND] : []),
    ];
    ref = `directed($carried, ${madeOf(emit)}, ${marks.join(', ')})`;
  }
  // An element that enters or leaves with a motion is handed on by `moving`, which gives it to its
  // other ref: where it stands for the host, the ref the copy is given.
  const moves = item.motion === undefined ? [] : motionFields(emit, item.motion);
  if (moves.length > 0) ref = `moving({ ${moves.join(', ')} }, ${ref ?? extra.ref ?? 'undefined'})`;
  if (ref !== undefined) out.push(`ref: ${ref}`);
  if (!takesRest) return out;
  return [...(plain.length > 0 ? [`...attrs({ ${plain.join(', ')} })`] : []), '...rest', ...out];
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
