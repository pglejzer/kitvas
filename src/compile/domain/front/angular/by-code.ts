// Components only the package's code draws. One whose template draws nothing, whose class's code
// hands another component of the package to a call, gains an open state that draws that component,
// opened as one whose template is parts (`opened`). The part a definition holds, and a component no
// template draws that the code of an opened one hands to a call, or that one's code draws by
// default, stand within the first component that draws them so. And a component a service of the package draws (`serviceOf`) gains the open
// state the service draws it in. A component whose parts only the code of the component it stands
// in draws, its own element never, stands alone (`alone`). One whose template draws nothing until a
// state its code sets once an input is true is shown by that input (`showing`); one whose method
// sets that state given a person's event, or a number above an input, gains an open state that
// method opens (`byEvent`). An effect counts whether it runs at once or after drawing. One that
// shows nothing until an input makes its class call the method that opens it is shown by that
// input and opened by that method (`byCall`). A component a directive's class makes stands within
// that directive, which is given the texts it shows (`textsFor`). Read from the classes' code and
// the declared types: nothing of the package runs.

import { type IrComponent, type IrNode, OPEN_PROP } from '../../ir.ts';
import { childLists, drawnLists } from '../../ir-walk.ts';
import { balancedAt, pattern } from './members.ts';
import { WRITES_DISPLAY } from './package/functions.ts';
import type { Declared, DeclaredService } from './read-package.ts';
import { serviceOf } from './service.ts';
import {
  callOf,
  type Declarations,
  memberType,
  namesOpen,
  OPEN,
  opened,
  parted,
  served,
  triggerOf,
  unaliased,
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

/** The names of the components the templates draw where they stand. */
function drawnByTemplates(components: readonly IrComponent[]): Set<string> {
  const names = new Set<string>();
  const walk = (nodes: IrNode[]): void => {
    for (const node of nodes) {
      if (node.kind === 'component') names.add(node.name);
      for (const children of drawnLists(node)) walk(children);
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
 * True when the package shows nothing of `one` where it stands until something opens it: its
 * template is empty, parts no trigger opens, or templates handed on to be drawn somewhere else.
 */
const showsNothing = (one: IrComponent): boolean =>
  one.stand.trigger === null ||
  one.template.every((node) => node.kind === 'views' && node.elsewhere !== undefined);

/**
 * `one` with no element of its own (`stand.alone`), when its template is parts no trigger opens
 * (`stand.trigger` null) and the component it stands in, among `all`, draws nothing of what its
 * element holds (no slot but an outlet or a template its user gives, and not the template of its
 * content, `drawsTemplatesOf`): the package never puts its element in the page, only its parts,
 * where that component's code draws them. Its tag then leaves no choice: the first stands for it
 * in the run's markup. Any other as it is.
 */
function alone(one: IrComponent, all: readonly IrComponent[]): IrComponent {
  const parent = all.find((other) => other.name === one.stand.inside);
  const kept =
    parent?.origin.kind !== 'component' ||
    parent.stand.drawsTemplatesOf === one.name ||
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
 * (it draws that one by default). The run finds such a part in what that one drew. One that shows
 * nothing alone stands within the first directive whose class makes it. A directive whose code names
 * a component no template draws is given the texts that one shows (`textsFor`). One whose own
 * element the package never draws stands alone (`alone`). Each gains the input that shows it, when
 * one does (`showing`).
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
  // The directives whose class, or a base of it, makes components.
  const makers = new Set(
    drawn
      .filter((one) => one.kind === 'directive' && one.bodies.join().includes('.createComponent('))
      .map((one) => one.className),
  );
  const makes = (maker: IrComponent, one: IrComponent): boolean =>
    makers.has(maker.name) && one.template.length > 0 && showsNothing(one);
  // Drawn by another's code: the code that draws a definition's part, an opened one's, one that
  // draws it by default, or a directive's that makes it.
  const standsIn = (one: IrComponent, other: IrComponent, at: number): boolean =>
    other.stand.defines?.part === one.name ||
    (one.origin.kind === 'component' &&
      !templated.has(one.name) &&
      (((Boolean(other.stand.trigger) || makes(other, one)) &&
        handed[at]?.has(one.name) === true) ||
        defaulted[at]?.has(one.name) === true));
  const placed = opening.map((one) => {
    if (one.stand.trigger) return one;
    const parent = opening.find((other, at) => other !== one && standsIn(one, other, at));
    return parent === undefined
      ? alone(one, opening)
      : { ...one, stand: { ...one.stand, within: parent.name } };
  });
  const worded = placed.map((one, at) => {
    const declared = drawn[at];
    const part = placed.find(
      (other) =>
        other.stand.within === one.name ||
        (other.origin.kind === 'component' &&
          !templated.has(other.name) &&
          declared?.bodies.some((body) => new RegExp(`\\b${pattern(other.name)}\\b`).test(body))),
    );
    return declared?.kind !== 'directive' || part === undefined
      ? one
      : withTexts(one, textsFor(one, part, declared, declarations));
  });
  return showing(worded, drawn, declarations);
}

/** A member of a type an input made for a text takes: the text, a template, a component, nothing. */
const TEXT_OR_TEMPLATE = /^(?:string|null|undefined|(?:\w+\.)?(?:TemplateRef|Type)<.*>)$/;
/** A member of a type an input made for a plain text takes: the text, a number, nothing. */
const PLAIN_TEXT = /^(?:string|number|null|undefined)$/;
const NOTHING: unknown[] = [null, 'null', "''", '""'];

/**
 * The inputs of `one`, whose class `declared` is, that are made for a text to show: each starts
 * with nothing, and its declared type, each alias in it read, takes a text or a template in its
 * place, and nothing else that draws; or, when `plain`, a text alone.
 */
const textInputs = (
  one: IrComponent,
  declared: Declared,
  declarations: Declarations,
  plain = false,
): string[] =>
  one.props.flatMap(({ name, initial }) => {
    const type = memberType(declared.className, name, declarations) ?? '';
    const members = parted(type, '|').flatMap((each) => parted(unaliased(each, declarations), '|'));
    const taken =
      members.includes('string') &&
      members.some((each) => plain || each.includes('TemplateRef<')) &&
      members.every((each) => (plain ? PLAIN_TEXT : TEXT_OR_TEMPLATE).test(each));
    return taken && NOTHING.includes(initial) ? [name] : [];
  });

/** `one` given a text in each of `texts` in its examples (`stand.texts`); as it is with none. */
const withTexts = (one: IrComponent, texts: string[]): IrComponent =>
  texts.length === 0 ? one : { ...one, stand: { ...one.stand, texts } };

/** The members of its class a template draws as text; one only other code sets is read as a literal. */
const textsDrawn = (nodes: IrNode[]): string[] =>
  nodes.flatMap((node) => {
    const expr = node.kind === 'value' ? node.expr : undefined;
    const member = expr?.kind === 'read' ? expr.name : expr?.kind === 'literal' && expr.member;
    return [...(member ? [member] : []), ...childLists(node).flatMap(textsDrawn)];
  });

/**
 * The inputs the directive `one`, whose class `declared` is, hands a text by to `part`, the
 * component its class makes: for each member `part` draws as text, the first input made for a text
 * (`textInputs`: a plain one when none may be a template) that a line of the class names together
 * with that member.
 */
function textsFor(
  one: IrComponent,
  part: IrComponent,
  declared: Declared,
  declarations: Declarations,
): string[] {
  const rich = textInputs(one, declared, declarations);
  const inputs = rich.length > 0 ? rich : textInputs(one, declared, declarations, true);
  const lines = declared.bodies.join('\n').split('\n');
  const texts = textsDrawn(part.template).flatMap((member) => {
    const named = lines.filter((line) => new RegExp(`["'.]${pattern(member)}\\b`).test(line));
    const read = (input: string): RegExp => new RegExp(`\\b${pattern(input)}\\b`);
    return inputs.find((input) => named.some((line) => read(input).test(line))) ?? [];
  });
  return [...new Set(texts)];
}

/**
 * An effect of a class's code, run at once or after the framework draws, up to the brace its
 * function's body opens with.
 */
const EFFECT = /\b(?:effect|afterRenderEffect)\(\(\) => \{/g;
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
  return one.props.find(({ name }) =>
    effectsOf(code).some((effect) => setsTrue(effect, states) && readsInput(code, effect, name)),
  )?.name;
}

/** The effects of a class's code, each as its body. */
const effectsOf = (code: string): string[] =>
  [...code.matchAll(EFFECT)].map((found) =>
    balancedAt(code, (found.index ?? 0) + found[0].length - 1),
  );

/** The body of the member `name` of `code` that the class computes, as one expression or a block. */
function computedBody(code: string, name: string): string {
  const head = new RegExp(`\\b${pattern(name)} = computed\\(\\(\\) => `).exec(code);
  if (head === null) return '';
  const at = head.index + head[0].length;
  return code.charAt(at) === '{' ? balancedAt(code, at) : (code.slice(at).split('\n')[0] ?? '');
}

/**
 * True when `text` of the class code `code` reads the input `input`, itself or by a member the class
 * computes that does (`seen` holds the members read already, so a cycle ends).
 */
function readsInput(
  code: string,
  text: string,
  input: string,
  seen: Set<string> = new Set(),
): boolean {
  if (new RegExp(`\\bthis\\.${pattern(input)}\\(\\)`).test(text)) return true;
  return [...text.matchAll(/\bthis\.([\w$]+)\(\)/g)].some(([, name = '']) => {
    if (seen.has(name)) return false;
    seen.add(name);
    return readsInput(code, computedBody(code, name), input, seen);
  });
}

/**
 * True when `text` writes a display, itself or by a call of a function of its module that does
 * (`writers`).
 */
const writesIn = (text: string, writers: readonly string[]): boolean =>
  WRITES_DISPLAY.test(text) ||
  writers.some((name) => new RegExp(`(?<![\\w$.])${pattern(name)}\\(`).test(text));

/** True when `effect` writes a display, itself or in a method of its class it calls. */
function writesDisplay(declared: Declared, code: string, effect: string): boolean {
  if (writesIn(effect, declared.writers)) return true;
  return [...effect.matchAll(/\bthis\.([\w$]+)\(/g)].some(([, name = '']) => {
    const head = new RegExp(`(?:^|\\s)${pattern(name)}\\([^)]*\\)\\s*\\{`).exec(code);
    return (
      head !== null && writesIn(balancedAt(code, head.index + head[0].length - 1), declared.writers)
    );
  });
}

/**
 * The input that shows `one`, whose class `declared` is, when its template tests no state: an
 * effect of its code reads the input and writes the display of its element, itself or by a method
 * of its class. Undefined for any other.
 */
function hostShows(one: IrComponent, declared: Declared): string | undefined {
  const code = declared.bodies.join('\n');
  return one.props.find(({ name }) =>
    effectsOf(code).some(
      (effect) => readsInput(code, effect, name) && writesDisplay(declared, code, effect),
    ),
  )?.name;
}

/** True when `body` compares its parameter `given` above an input of `one`: `>` or `>=` it. */
const comparedAbove = (one: IrComponent, body: string, given: string): boolean =>
  one.props.some(({ name }) =>
    new RegExp(`\\b${pattern(given)} >=? this\\.${pattern(name)}\\b`).test(body),
  );

/** A method of a class's body that takes nothing, up to the brace its body opens with. */
const BARE_METHOD = /^ {2}[\w$]+\(\) \{$/gm;
/** What a body compares a value it reads itself above: `this.depth() > this.limit()`. */
const ABOVE = /[\w$)] >=? this\.([\w$]+)/g;

/**
 * `one`, of the class code `code`, given -1 in the input a method that takes nothing compares a value
 * it reads itself (how far the page scrolled) above, when that method then sets one of `states`
 * true, or turns it: at rest that value is 0, so the class draws. The input is compared itself, or
 * a field of the class made of it. Any other as it is.
 */
function pastAtRest(one: IrComponent, code: string, states: string[]): IrComponent {
  const turns = states.map(
    (state) => new RegExp(`\\bthis\\.${pattern(state)}\\.update\\(\\(([\\w$]+)\\) => !\\1\\)`),
  );
  for (const found of code.matchAll(BARE_METHOD)) {
    const body = balancedAt(code, (found.index ?? 0) + found[0].length - 1);
    if (!setsTrue(body, states) && !turns.some((turn) => turn.test(body))) continue;
    for (const [, member = ''] of body.matchAll(ABOVE)) {
      const made = new RegExp(`^ {2}${pattern(member)} = .*$`, 'm').exec(code)?.[0] ?? '';
      const input = one.props.find(
        ({ name }) =>
          name === member || new RegExp(`\\bthis\\.${pattern(name)}(?![\\w$])`).test(made),
      );
      if (input === undefined) continue;
      const starts = { ...one.stand.starts, [input.name]: '-1' };
      return { ...one, stand: { ...one.stand, starts } };
    }
  }
  return one;
}

/**
 * `one`, whose class `declared` is, opened by a person's event: with no prop of the open state's
 * name, and a template that draws nothing until a state of its class is true (`testedStates`), the
 * first method of its class that reads of its first parameter what only an event holds
 * (`EVENT_READ`), or compares that parameter above an input (`comparedAbove`, a scroll's depth), and
 * sets one of those states true. It gains the open state, first among its props, shown in each
 * example (`stand.shows`), and that method (`stand.call`), which the run calls with an event made
 * on its own element, which stands above any number it is compared with. Any other as `pastAtRest`
 * gives it.
 */
function byEvent(one: IrComponent, declared: Declared): IrComponent {
  const states = testedStates(one);
  if (namesOpen(one) || states === undefined) return one;
  const code = declared.bodies.join('\n');
  for (const found of code.matchAll(METHOD)) {
    const [head, method = '', given = ''] = found;
    const body = balancedAt(code, (found.index ?? 0) + head.length - 1);
    const reads = new RegExp(`\\b${pattern(given)}\\.${EVENT_READ}\\b`).test(body);
    if ((reads || comparedAbove(one, body, given)) && setsTrue(body, states))
      return {
        ...one,
        props: [OPEN, ...one.props],
        stand: { ...one.stand, call: method, shows: OPEN_PROP },
      };
  }
  return pastAtRest(one, code, states);
}

/**
 * True when the method or setter `member` of the class code `code` calls the method `call` in a
 * test that reads `given`, its own parameter when none is named, and not that it is false:
 * `if (this.shown) this.open();`, `value ? this.open() : this.close()`.
 */
function callsOnce(code: string, member: string, call: string, given?: string): boolean {
  const head = new RegExp(`^ *${member}\\(([^)\\n]*)\\) \\{$`, 'm').exec(code);
  if (head === null) return false;
  const body = balancedAt(code, head.index + head[0].length - 1);
  const read = new RegExp(`(?<!![\\w$.]*)\\b${pattern(given ?? head[1] ?? '')}\\b`);
  const calls = new RegExp(
    `(?:\\bif \\((.*)\\)(?: \\{)?\\s*|(\\S+) \\? )this\\.${call}\\(\\)`,
    'g',
  );
  return [...body.matchAll(calls)].some(([, test, chosen = '']) => read.test(test ?? chosen));
}

/**
 * `one`, whose class `declared` is, opened by an input: a component with no trigger and no service
 * that shows nothing where it stands (`showsNothing`), whose class has a method that opens it
 * (`callOf`), which its changes hook, or the input's own setter, calls once the input is true. Each
 * example sets that input (`stand.shows`) and gives each input made for a text its text, and the
 * run opens it by that method (`stand.call`). Undefined for any other.
 */
function byCall(
  one: IrComponent,
  declared: Declared,
  declarations: Declarations,
): IrComponent | undefined {
  const { trigger, service } = one.stand;
  const call = callOf(declared.className, declarations);
  const closed = one.origin.kind === 'component' && !trigger && !service && showsNothing(one);
  if (!closed || call === undefined) return undefined;
  const code = declared.bodies.join('\n');
  const shows = one.props.find(
    ({ name }) =>
      callsOnce(code, 'ngOnChanges', call, name) || callsOnce(code, `set ${pattern(name)}`, call),
  )?.name;
  if (shows === undefined) return undefined;
  return withTexts(
    { ...one, stand: { ...one.stand, shows, call } },
    textInputs(one, declared, declarations),
  );
}

/**
 * `made` with the input that shows each component its own code shows (`ownShows`, `hostShows`,
 * `byCall`), else the open state of one a person's event opens (`byEvent`), and, for one whose
 * template is one such component, the prop of its own it gives that input.
 */
function showing(
  made: IrComponent[],
  drawn: readonly Declared[],
  declarations: Declarations,
): IrComponent[] {
  const shown = (one: IrComponent, shows: string | undefined): IrComponent =>
    shows === undefined ? one : { ...one, stand: { ...one.stand, shows } };
  const own = made.map((one, at) => {
    const declared = drawn[at];
    if (declared === undefined) return one;
    const shows = ownShows(one, declared) ?? hostShows(one, declared);
    if (shows !== undefined) return shown(one, shows);
    return byCall(one, declared, declarations) ?? byEvent(one, declared);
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
