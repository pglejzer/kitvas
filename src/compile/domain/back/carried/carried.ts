// A component whose package's own class code its copy carries (`IrComponent.carried`): which open
// members that code answers, the component as left open without them, the view's part that reads
// them, and the files the kit gets.

import { MODEL, MODEL_CHANGE, takesModel } from '../../form-model.ts';
import { CARRIED_RUNTIME, type Ir, type IrComponent } from '../../ir.ts';
import { directivesMade, inputsRead, stateOf } from '../../ir-walk.ts';
import { alternatives } from '../../selector.ts';
import { memberValues } from '../behaviour.ts';
import type { Measuring } from '../measured.ts';
import { each, eventName, expressions, openMembers, propNames, slotProp } from '../names.ts';
import { key } from '../view-script.ts';
import { CLASS_RUNTIME } from './runtime.ts';
import { CARRIED_TYPES, CLASS_RUNTIME_TYPES } from './types.ts';

/** The members the view reads whose value is known only where the component stands alone (`member`): that value. */
function aloneMembers(component: IrComponent): Map<string, string> {
  const found = new Map<string, string>();
  for (const { expr } of expressions(component))
    each(expr, (inner) => {
      if (inner.kind === 'literal' && inner.member !== undefined)
        found.set(inner.member, JSON.stringify(inner.value));
    });
  return found;
}

/**
 * The members the view reads that the component's carried class answers: open ones, and inputs its
 * code starts or writes, as the last write wins. A copy that makes its class for one of them, or though it
 * answers none (`made`), reads from it each member known only standing alone too, as the class's
 * code runs there and may hold a value, each input with a transform, which the class holds
 * transformed, each input whose first value the source does not tell (`initial` null), which only
 * the class holds, and each input where another may hold the component (`stand.holder`) or a tag of
 * it brings a directive (`host.onTag`): a getter may ask that one, and its code may set one.
 */
export function carriedMembers(component: IrComponent): Set<string> {
  const open = openMembers(component);
  const inputs = inputsRead(component);
  const answered = (component.carried?.members ?? []).filter(
    (name) => open.has(name) || inputs.has(name),
  );
  if (answered.length === 0 && component.carried?.made !== true) return new Set();
  const held = [...inputs.keys()].filter(
    (name) =>
      component.stand.holder !== undefined ||
      component.host.onTag !== undefined ||
      component.props.some(
        (prop) => prop.name === name && (prop.transformed || prop.initial === null),
      ),
  );
  return new Set([...answered, ...aloneMembers(component).keys(), ...held]);
}

/**
 * The members a view reads from `self`: its open ones, and each other its carried class answers
 * (`carriedMembers`), which the view reads and never calls.
 */
export function selfMembers(component: IrComponent): Map<string, { called: boolean }> {
  const members = new Map<string, { called: boolean }>(openMembers(component));
  for (const name of carriedMembers(component))
    if (!members.has(name)) members.set(name, { called: false });
  return members;
}

/**
 * Whether the copy makes its carried class: it answers a member the view reads, or is made though
 * it answers none (`made`). One carried only for the directives its view makes does not.
 */
export const makesClass = (component: IrComponent): boolean =>
  carriedMembers(component).size > 0 || component.carried?.made === true;

/**
 * The component as left open: without the open entries and definitions of the members its carried
 * class answers, or of the member its copy reads from the parts it is given (`stand.queried`). No
 * brief asks for those, and no skeleton holds them.
 */
export function leftOpen(component: IrComponent): IrComponent {
  const answered = carriedMembers(component);
  const kept = component.stand.queried?.member;
  if (kept !== undefined) answered.add(kept);
  if (answered.size === 0) return component;
  return {
    ...component,
    open: component.open.filter((entry) => !answered.has(entry.name)),
    definitions: component.definitions.filter((one) => !answered.has(one.name)),
  };
}

/** The inputs the component's selector asks for by an attribute. */
function askedInputs(component: IrComponent): IrComponent['props'] {
  const attributes = new Set(alternatives(component.selector).flatMap((one) => one.attributes));
  return component.props.filter((prop) => attributes.has(prop.source.toLowerCase()));
}

/**
 * The inputs the selector's bare attribute gives the empty text: those the package's own render
 * held so in every example drawn that sets no input the selector asks for, and in one at least.
 */
export function bareInputs(component: IrComponent, examples: Measuring[]): string[] {
  const asked = askedInputs(component).map((prop) => prop.name);
  const resting = examples.flatMap(({ set, drawn }) =>
    drawn === undefined || asked.some((name) => Object.hasOwn(set, name)) ? [] : [drawn.values],
  );
  if (resting.length === 0) return [];
  return asked.filter((name) => resting.every((values) => values[name] === ''));
}

/** The local of a view that holds its copy's instance of the carried class. */
export const MADE = '$made';

/**
 * What a view reads of its carried class: the line that keeps the instance its copy keeps
 * (`made`: `useCarried` of the runtime, its host where nothing is drawn of the tag the view draws,
 * `tag` the view's text of it, given each prop the copy is given by its member, or the empty text
 * its selector's bare attribute gives (`bare`, from `bareInputs`), each template it is given by its reference name and each
 * callback by its output), and the
 * entries of what that instance answers (`fallback`, for `carry`), each member with the value the
 * skeleton would hold (`memberValues`), which answers when the class's code cannot. Null when the
 * copy makes no class (`makesClass`).
 */
export function carriedSelf(
  component: IrComponent,
  measured: Record<string, unknown>,
  tag: string,
  bare: string[],
): { made: string; fallback: string[] } | null {
  if (!makesClass(component)) return null;
  const carried = carriedMembers(component);
  const names = propNames(component);
  // The form's value and what hears it are no input and no output of the class: the runtime hands
  // them to it, only where the copy is given one of them.
  const modeled = takesModel(component);
  const model = modeled
    ? `, "${MODEL}" in given || "${eventName(MODEL_CHANGE)}" in given ? given : undefined`
    : '';
  // Only a prop the copy is given is bound: one given nothing is given nothing, one not given is not.
  const own = component.props.filter((prop) => !modeled || prop.name !== MODEL);
  const inputs = own.map((prop) => {
    const local = names.get(prop.name) ?? prop.name;
    return `...(${JSON.stringify(local)} in given ? { ${key(prop.name)}: given.${local} } : {})`;
  });
  // The bare attribute its selector asks for is an input the source gives the empty text, as the
  // package's own render held it (`bare`): given while the copy is given no input the selector
  // asks for.
  const locals = askedInputs(component).map((prop) => names.get(prop.name) ?? prop.name);
  for (const name of bare)
    inputs.push(
      `...(${JSON.stringify(locals)}.some((one) => one in given) ? {} : { ${key(name)}: "" })`,
    );
  // A template the user gives by a reference name goes to the class by that name (`#label`).
  for (const { name, template } of component.slots)
    if (template !== undefined && name !== null)
      inputs.push(`${JSON.stringify(`#${template}`)}: given.${slotProp(name)}`);
  const events = component.events
    .filter((event) => !modeled || event.name !== MODEL_CHANGE)
    .map((event) => `${key(event.name)}: ${eventName(event.source)}`);
  const values = memberValues(component, measured);
  // What answers for a member that is no open one: an input by what the copy is given, and any other
  // by what it holds standing alone.
  const alone = aloneMembers(component);
  const fallback = [...carried].map((name) => {
    const held = `${names.get(name) ?? alone.get(name) ?? 'null'} as unknown`;
    return `${key(name)}: ${values.get(name)?.value ?? held}`;
  });
  return {
    made: `  const ${MADE} = useCarried($carried, ${tag}, { ${inputs.join(', ')} }, { ${events.join(', ')} }${model});`,
    fallback,
  };
}

/**
 * The lines of a view that carries its class, makes a directive of the package on an element
 * (`directed`) or where a template stands (`drawnBy`, `elsewhere`), or a pipe of the package (`piped`): its carried file and the runtime's functions its `body` calls; none when it calls
 * none.
 */
export function carriedImports(name: string, body: string): string[] {
  const calls = [
    'apart',
    'asOpened',
    'asParent',
    'awaited',
    'carry',
    'contentAt',
    'directed',
    'drawnBy',
    'drawsAgain',
    'elsewhere',
    'emits',
    'fragmentOf',
    'inPart',
    'keptBy',
    'makes',
    'named',
    'outlet',
    'piped',
    'projected',
    'refer',
    'templateOf',
    'useCarried',
    'write',
  ];
  const used = calls.filter((one) => body.includes(`${one}(`));
  if (used.length === 0) return [];
  return [
    `import $carried from './${name}.carried';`,
    `import { ${used.join(', ')} } from './carried/runtime';`,
  ];
}

/**
 * The carried files of the kit: for each component its users reach (`reached`) that carries its
 * class or whose view makes a directive of the package, `<Name>.carried.js` and its types; then,
 * when there is one, the runtime, its types and the package's code they share (`Ir.carried`).
 */
export function carriedFiles(ir: Ir, reached: ReadonlySet<string>): [string, string][] {
  const seen = new Set<string>();
  const own = ir.components.flatMap((component): [string, string][] => {
    const { name, carried } = component;
    if (seen.has(name)) return [];
    seen.add(name);
    if (carried === undefined || !reached.has(name) || stateOf(component) === 'not-compiled')
      return [];
    if (!makesClass(component) && directivesMade(component).length === 0) return [];
    return [
      [`components/${name}.carried.js`, carried.text],
      [`components/${name}.carried.d.ts`, CARRIED_TYPES],
    ];
  });
  if (own.length === 0) return [];
  return [
    ...own,
    [CARRIED_RUNTIME, CLASS_RUNTIME],
    [CARRIED_RUNTIME.replace(/\.js$/, '.d.ts'), CLASS_RUNTIME_TYPES],
    ...(ir.carried ?? []).map(({ path, text }): [string, string] => [path, text]),
  ];
}
