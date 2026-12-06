// Components only the package's code draws. One whose template draws nothing, whose class's code
// hands another component of the package to a call, gains an open state that draws that component,
// opened as one whose template is parts (`opened`). The part a definition holds, and a component no
// template draws that the code of an opened one hands to a call, or that one's code draws by
// default, stand within the first component that draws them so. And a component a service of the package draws (`serviceOf`) gains the open
// state the service draws it in. A component whose parts only the code of the component it stands
// in draws, its own element never, stands alone (`alone`). One whose template draws nothing until a
// state its code sets once an input is true is shown by that input (`showing`); one whose method
// sets that state given a person's event gains an open state that method opens (`byEvent`). Read
// from the classes' code and the declared types: nothing of the package runs.

import { type IrComponent, type IrNode, OPEN_PROP } from '../../ir.ts';
import { childLists } from '../../ir-walk.ts';
import { balancedAt, pattern } from './members.ts';
import type { Declared, DeclaredService } from './read-package.ts';
import { serviceOf } from './service.ts';
import {
  callOf,
  type Declarations,
  namesOpen,
  OPEN,
  opened,
  served,
  triggerOf,
} from './trigger.ts';

/** A call whose first argument is a name: `new Portal(Panel, this)` hands `Panel`. */
const HANDED = /([\w$]+)\(\s*([\w$]+)\s*[,)]/g;
/** A call whose first argument falls back on a name: `new Portal(this.given || Header)`. */
const DEFAULTED = /[\w$]+\([^(),]*\|\|\s*([\w$]+)\s*[,)]/g;
/** The functions that take a class to inject it or to query for it, never to draw it. */
const TAKES = new Set(['inject', 'contentChild', 'contentChildren', 'viewChild', 'viewChildren']);

/**
 * The names a declaration's code (its class's, then its bases') hands to a call as the first
 * argument: not what it injects, nor what a query of it asks for.
 */
function handedBy(declared: Declared): Set<string> {
  const asked = new Set(declared.queries.flatMap(({ predicate }) => predicate ?? []));
  return new Set(
    [...declared.bodies.join('\n').matchAll(HANDED)].flatMap(([, callee = '', name = '']) =>
      TAKES.has(callee) || asked.has(name) ? [] : [name],
    ),
  );
}

/** The names a declaration's code hands to a call as the fallback of its first argument. */
const defaultedBy = (declared: Declared): Set<string> =>
  new Set([...declared.bodies.join('\n').matchAll(DEFAULTED)].map(([, name = '']) => name));

/** The names of the components the templates draw. */
function drawnByTemplates(components: readonly IrComponent[]): Set<string> {
  const names = new Set<string>();
  const walk = (nodes: IrNode[]): void => {
    for (const node of nodes) {
      if (node.kind === 'component') names.add(node.name);
      for (const children of childLists(node)) walk(children);
    }
  };
  for (const one of components) walk(one.template);
  return names;
}

/** The node that draws `part` by its own tag, given nothing. */
const nodeOf = (part: IrComponent): IrNode => ({
  kind: 'component',
  name: part.name,
  tag: part.host.tags[0] ?? 'div',
  attributes: {},
  bound: [],
  listeners: [],
  children: [],
});

/**
 * `one` with no element of its own (`stand.alone`), when its template is parts no trigger opens
 * (`stand.trigger` null) and the component it stands in, among `all`, draws nothing of what its
 * element holds (no slot but an outlet or a template its user gives): the package never puts its
 * element in the page, only its parts, where that component's code draws them. Its tag then leaves no choice: the first stands
 * for it in the run's markup. Any other as it is.
 */
function alone(one: IrComponent, all: readonly IrComponent[]): IrComponent {
  const parent = all.find((other) => other.name === one.stand.inside);
  const kept =
    parent?.origin.kind !== 'component' ||
    parent.slots.some((slot) => !slot.outlet && slot.template === undefined);
  if (one.stand.trigger !== null || kept) return one;
  return {
    ...one,
    host: { ...one.host, tags: one.host.tags.slice(0, 1) },
    stand: { ...one.stand, opens: one.stand.opens.slice(0, 1), alone: true },
  };
}

/**
 * `made`, the package's drawn declarations (`drawn`) as the IR in the same order, with what only
 * the package's code draws: the open state of a component whose template draws nothing, when a
 * trigger opens it (unchanged when none does), the service that draws a component nothing else
 * opens, and the component another's code draws stands within: the first that defines it as the
 * part of its definition, or, for a component no template draws, the first opened one whose code
 * hands it to a call, or the first whose code hands it as the fallback of a call's first argument
 * (it draws that one by default). The run finds such a part in what that one drew. One whose own
 * element the package never draws stands alone (`alone`). Each gains the input that shows it,
 * when one does (`showing`).
 */
export function openedByCode(
  made: readonly IrComponent[],
  drawn: readonly Declared[],
  services: readonly DeclaredService[],
  declarations: Declarations,
): IrComponent[] {
  const templated = drawnByTemplates(made);
  const components = made.filter((one) => one.origin.kind === 'component');
  const handed = drawn.map(handedBy);
  const opening = made.map((one, at): IrComponent => {
    const declared = drawn[at];
    if (one.origin.kind !== 'component' || declared === undefined || one.stand.trigger) return one;
    const code = handed[at] ?? new Set<string>();
    const part = components.find((other) => other !== one && code.has(other.name));
    if (one.template.length === 0 && part !== undefined) {
      const call = callOf(declared.className, declarations);
      const trigger = triggerOf(declared, drawn, declarations, call !== undefined);
      const open = opened({ ...one, template: [nodeOf(part)] }, trigger, call);
      return open.stand.trigger ? open : one;
    }
    const service = serviceOf(declared.className, services, declarations);
    return service === null ? one : served(one, service);
  });
  const defaulted = drawn.map(defaultedBy);
  // Drawn by another's code: the code that draws a definition's part, an opened one's, or one
  // that draws it by default.
  const standsIn = (one: IrComponent, other: IrComponent, at: number): boolean =>
    other.stand.defines?.part === one.name ||
    (one.origin.kind === 'component' &&
      !templated.has(one.name) &&
      ((Boolean(other.stand.trigger) && handed[at]?.has(one.name) === true) ||
        defaulted[at]?.has(one.name) === true));
  const placed = opening.map((one) => {
    if (one.stand.trigger) return one;
    const parent = opening.find((other, at) => other !== one && standsIn(one, other, at));
    return parent === undefined
      ? alone(one, opening)
      : { ...one, stand: { ...one.stand, within: parent.name } };
  });
  return showing(placed, drawn);
}

/** An effect of a class's code, up to the brace its function's body opens with. */
const EFFECT = /\beffect\(\(\) => \{/g;
/** A method of a class's body with its first parameter, up to the brace its body opens with. */
const METHOD = /^ {2}([\w$]+)\(([\w$]+)[,)][^\n]*\{$/gm;
/** What only an event a person makes holds: the element it happened on, and where. */
const EVENT_READ = '(?:currentTarget|target|pageX|pageY|clientX|clientY)';

/**
 * The states of its class `one`'s template draws nothing until: each node of it stands in the one
 * branch of a test of such a state alone. Undefined when a node draws otherwise.
 */
function testedStates(one: IrComponent): string[] | undefined {
  const states = one.template.flatMap((node) => {
    const test = node.kind === 'if' && node.branches.length === 1 ? node.branches[0]?.test : null;
    const read = test?.kind === 'call' && test.args.length === 0 ? test.callee : test;
    return read?.kind === 'read' && read.from === 'open' ? [read.name] : [];
  });
  return states.length === one.template.length ? states : undefined;
}

/** True when `code` sets one of `states` true. */
const setsTrue = (code: string, states: string[]): boolean =>
  states.some((state) =>
    new RegExp(`\\bthis\\.${pattern(state)}(?:\\.set\\(true\\)| = true\\b)`).test(code),
  );

/**
 * The input that shows `one`, whose class `declared` is: its template draws nothing until a state
 * of its class is true (`testedStates`), and an effect of its code reads the input and sets one of
 * those states true. Undefined for any other.
 */
function ownShows(one: IrComponent, declared: Declared): string | undefined {
  const states = testedStates(one);
  if (states === undefined) return undefined;
  const code = declared.bodies.join('\n');
  const effects = [...code.matchAll(EFFECT)].map((found) =>
    balancedAt(code, (found.index ?? 0) + found[0].length - 1),
  );
  const reads = (effect: string, input: string): boolean =>
    new RegExp(`\\bthis\\.${pattern(input)}\\(\\)`).test(effect);
  return one.props.find(({ name }) =>
    effects.some((effect) => setsTrue(effect, states) && reads(effect, name)),
  )?.name;
}

/**
 * `one`, whose class `declared` is, opened by a person's event: with no prop of the open state's
 * name, and a template that draws nothing until a state of its class is true (`testedStates`), the
 * first method of its class that reads of its first parameter what only an event holds
 * (`EVENT_READ`) and sets one of those states true. It gains the open state, first among its props,
 * shown in each example (`stand.shows`), and that method (`stand.call`), which the run calls with
 * an event made on its own element. Any other as it is.
 */
function byEvent(one: IrComponent, declared: Declared): IrComponent {
  const states = testedStates(one);
  if (namesOpen(one) || states === undefined) return one;
  const code = declared.bodies.join('\n');
  for (const found of code.matchAll(METHOD)) {
    const [head, method = '', event = ''] = found;
    const body = balancedAt(code, (found.index ?? 0) + head.length - 1);
    const reads = new RegExp(`\\b${pattern(event)}\\.${EVENT_READ}\\b`).test(body);
    if (reads && setsTrue(body, states))
      return {
        ...one,
        props: [OPEN, ...one.props],
        stand: { ...one.stand, call: method, shows: OPEN_PROP },
      };
  }
  return one;
}

/**
 * `made` with the input that shows each component its own code shows (`ownShows`), else the open
 * state of one a person's event opens (`byEvent`), and, for one whose template is one such
 * component, the prop of its own it gives that input.
 */
function showing(made: IrComponent[], drawn: readonly Declared[]): IrComponent[] {
  const shown = (one: IrComponent, shows: string | undefined): IrComponent =>
    shows === undefined ? one : { ...one, stand: { ...one.stand, shows } };
  const own = made.map((one, at) => {
    const declared = drawn[at];
    if (declared === undefined) return one;
    const shows = ownShows(one, declared);
    return shows === undefined ? byEvent(one, declared) : shown(one, shows);
  });
  return own.map((one) => {
    const [node, ...more] = one.template;
    if (node?.kind !== 'component' || more.length > 0) return one;
    const part = own.find((other) => other.name === node.name);
    const shows = part?.stand.shows;
    const input = part?.props.find(({ name }) => name === shows)?.source;
    const given = node.bound.find(({ name }) => name === input)?.value;
    return given?.kind === 'read' && given.from === 'prop' ? shown(one, given.name) : one;
  });
}
