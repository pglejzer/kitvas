// The starter of an Angular package, bundled with the package's entry points and run in one
// offline page: it starts the framework once, mounts each example in the source's own markup,
// opens each one that stands with a trigger marked for pressing or a component marked with the
// method to call, hands each example a service draws to that service, and hands back what the
// package drew, as data. The framework is the project's own, handed in beside the package's
// modules: this file takes only types from it.

import type * as Core from '@angular/core';
import type * as Platform from '@angular/platform-browser';
import { OPEN_MARK, PRESS_MARK, SCOPE_MARK } from '../../src/checks/domain/kit/original-page.ts';
import type {
  ReferenceDrawn,
  ReferenceExample,
  StartInput,
  StartOutput,
} from '../../src/kit/ports/package-reference.ts';
import { isRecord } from '../../src/shared/values/guards.ts';
import { settle } from './settle.ts';

/** Bundled modules by the name they are imported under. */
type Modules = Record<string, Record<string, unknown>>;
type Read = ReferenceExample['reads'][number];
/**
 * Where an example stands and the class its values are read from, or the package's own words
 * when it did not mount.
 */
type Stood = Standing | { why: string };
type Standing = { host: Element; type: Core.Type<object> | undefined };
/** The page's framework, its application, the package's modules, and the host of every example. */
type Page = { core: typeof Core; app: Core.ApplicationRef; modules: Modules; hosts: Element[] };

const WHY_MAX = 200;
/** How many lists and objects a value may hold inside one another. */
const DEPTH = 4;
/** The attributes the framework writes only for a person who debugs. */
const DEBUG = 'ng-reflect-';
const DREW_NOTHING = 'pressing its trigger drew nothing';
const OPENED_NOTHING = 'opening it drew nothing';
const NO_PART = 'the package drew no element of the component';
const NO_METHOD = 'the package has no such method to open it with';
/** The segment of a field's path that stands for each item of a list. */
const EACH = '[]';
/** A member that is no data: it gets no entry. */
const NONE = Symbol('none');

const firstLine = (cause: unknown): string => {
  const text = cause instanceof Error ? cause.message : String(cause);
  return (text.split('\n')[0] ?? '').slice(0, WHY_MAX);
};

/** What each provider function of the package that takes no argument gives, each called once. */
function packageProviders(modules: Modules): Core.EnvironmentProviders[] {
  const functions = new Set<() => unknown>();
  for (const exported of Object.values(modules)) {
    for (const [name, value] of Object.entries(exported)) {
      if (typeof value === 'function' && value.length === 0 && /^provide[A-Z]/.test(name)) {
        functions.add(value as () => unknown);
      }
    }
  }
  return Array.from(functions, (give) => give() as Core.EnvironmentProviders);
}

/** One example in a host of its own, as the template of a component made for it. */
function mount(
  core: typeof Core,
  app: Core.ApplicationRef,
  modules: Modules,
  example: ReferenceExample,
): Stood {
  const host = document.body.appendChild(document.createElement('div'));
  try {
    // The component first, then each part it stands in.
    const imports = example.imports.map(
      ({ name, from }) => modules[from]?.[name] as Core.Type<object>,
    );
    const wrap = core.Component({ standalone: true, template: example.markup, imports });
    const mounted = core.createComponent(wrap(class {}), {
      environmentInjector: app.injector,
      hostElement: host,
    });
    mounted.changeDetectorRef.detectChanges();
    // Attached, so what the package changes while the page settles is drawn too.
    app.attachView(mounted.hostView);
    return { host, type: imports[0] };
  } catch (cause) {
    host.remove();
    return { why: firstLine(cause) };
  }
}

/** A value as JSON data, at most `depth` lists and objects deep; NONE when it is none. */
function dataOf(value: unknown, depth: number): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : NONE;
  if (typeof value !== 'object' || depth === 0) return NONE;
  if (Array.isArray(value)) {
    const items = Array.from(value, (item: unknown) => dataOf(item, depth - 1));
    return items.includes(NONE) ? NONE : items;
  }
  const kind: unknown = Object.getPrototypeOf(value);
  if (kind !== Object.prototype && kind !== null) return NONE;
  const data: Record<string, unknown> = {};
  for (const [name, item] of Object.entries(value)) {
    const inner = dataOf(item, depth - 1);
    if (inner === NONE) return NONE;
    data[name] = inner;
  }
  return data;
}

/** The items of an object that iterates (an array, a list a query keeps); null for any other. */
const listOf = (value: unknown): unknown[] | null =>
  typeof value === 'object' && value !== null && Symbol.iterator in value
    ? Array.from(value as Iterable<unknown>)
    : null;

/**
 * The asked fields of a value, each nested by its path (`paths`), a signal read by calling it: a
 * field that is no data is left out, and one the value lacks is null. `[]` in a path stands for
 * each item of a list, an array, or any other object that iterates when a path asks for its items:
 * the list keeps each item picked so, and a path without it asks nothing of a list. NONE when
 * nothing is.
 */
function fieldsIn(core: typeof Core, read: unknown, paths: string[][]): unknown {
  const value = core.isSignal(read) ? read() : read;
  if (paths.some((path) => path.length === 0)) return dataOf(value, DEPTH);
  const each = paths.flatMap(([first, ...rest]) => (first === EACH ? [rest] : []));
  const items = Array.isArray(value) || each.length > 0 ? listOf(value) : null;
  if (items !== null) {
    if (each.length === 0) return NONE;
    return items.map((item) => {
      const inner = fieldsIn(core, item, each);
      return inner === NONE ? null : inner;
    });
  }
  const record = isRecord(value) ? value : {};
  const picked: Record<string, unknown> = {};
  for (const name of new Set(paths.map(([first = '']) => first))) {
    const rest = paths.flatMap(([first, ...more]) => (first === name ? [more] : []));
    const inner = fieldsIn(core, record[name], rest);
    if (inner !== NONE) picked[name] = inner;
  }
  return Object.keys(picked).length === 0 ? NONE : picked;
}

/**
 * Only the asked fields of a value that is no data as a whole (`fieldsIn`); an object with none
 * that is data is an object with nothing in it.
 */
function pickedOf(core: typeof Core, value: object, fields: string[][]): unknown {
  const picked = fieldsIn(core, value, fields);
  return picked === NONE && !Array.isArray(value) ? {} : picked;
}

/** One member of the instance as data; NONE when it is none. */
function memberOf(core: typeof Core, instance: object, { member, fields, args }: Read): unknown {
  try {
    let value: unknown = Reflect.get(instance, member);
    if (args !== null) {
      if (typeof value !== 'function') return NONE;
      value = Reflect.apply(value, instance, args);
    } else if (core.isSignal(value)) {
      value = value();
    }
    const whole = dataOf(value, DEPTH);
    if (whole !== NONE || fields.length === 0 || typeof value !== 'object') return whole;
    return value === null ? NONE : pickedOf(core, value, fields);
  } catch {
    // A member that throws when it is read is no data.
    return NONE;
  }
}

/** The first instance of `type` an element of `elements` holds or stands inside, if any. */
function instanceIn(page: Page, type: Standing['type'], elements: Element[]): object | undefined {
  if (type === undefined) return undefined;
  for (const one of elements) {
    try {
      const node = page.core.getDebugNode(one);
      const found: unknown = node?.injector.get(type, null, { optional: true });
      if (typeof found === 'object' && found !== null) return found;
    } catch {
      // An element the framework cannot answer for holds none.
    }
  }
  return undefined;
}

/**
 * Each value asked of the component that stands on `root`, by the name it is asked under. A read
 * of a component its template draws (`on`) is made on the first instance of that one in what the
 * example drew (`drew`, each with all it holds).
 */
function valuesOf(
  page: Page,
  type: Standing['type'],
  [root, drew]: [Element, Element[]],
  reads: Read[],
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  const own = instanceIn(page, type, [root]);
  const inside = drew.flatMap((one) => [one, ...one.querySelectorAll('*')]);
  for (const read of reads) {
    const { on } = read;
    const nested = on && (page.modules[on.from]?.[on.name] as Standing['type']);
    const instance = on === undefined ? own : instanceIn(page, nested, inside);
    if (instance === undefined) continue;
    const value = memberOf(page.core, instance, read);
    if (value !== NONE) values[read.as] = value;
  }
  return values;
}

/**
 * The root's markup without the attributes written only for debugging. Each input and option holds
 * its live state as its attribute (`checked`, `selected`): a property binding sets only the
 * property, and the markup is written from the attributes. `unwrapped`, an element inside the
 * root, stands as what it holds.
 */
function markupOf(root: Element, unwrapped?: Element): string {
  const copy = root.cloneNode(true) as Element;
  // The copy's elements stand in the same order as the live ones.
  const live = [root, ...root.querySelectorAll('*')];
  const copied = [copy, ...copy.querySelectorAll('*')];
  for (const [at, element] of copied.entries()) {
    for (const name of element.getAttributeNames()) {
      if (name.startsWith(DEBUG)) element.removeAttribute(name);
    }
    const own = live[at];
    if (own instanceof HTMLInputElement) element.toggleAttribute('checked', own.checked);
    else if (own instanceof HTMLOptionElement) element.toggleAttribute('selected', own.selected);
  }
  const inner = unwrapped === undefined ? undefined : copied[live.indexOf(unwrapped)];
  if (inner !== undefined && inner !== copy) inner.replaceWith(...inner.childNodes);
  return copy.outerHTML;
}

/** Markup with the scope mark of `name` on its first element. */
const withMark = (html: string, name: string): string =>
  html.replace(/^<[^\s/>]+/, (tag) => `${tag} ${SCOPE_MARK}="${name}"`);

/** The example a press opens: its host, its component's element and the trigger pressed. */
type Pressed = { host: Element; root: Element; trigger: Element };

/**
 * What a press drew: the outermost elements new since `before` that a template of the package drew,
 * wherever the package put them (at the end of the page, or beside the trigger in the example), but
 * in no other example, the component's own element or the trigger. A pane the package's code made
 * around them has no component that draws it, so it is left out.
 */
function drawnBy(page: Page, before: Set<Element>, pressed: Pressed): Element[] {
  const others = page.hosts.filter((host) => host !== pressed.host);
  const pressDrew = (one: Element): boolean => {
    if (before.has(one) || pressed.root.contains(one) || pressed.trigger.contains(one)) {
      return false;
    }
    if (others.some((host) => host.contains(one))) return false;
    const owner: unknown = page.core.getDebugNode(one)?.componentInstance;
    return owner !== undefined && owner !== null;
  };
  const fresh = [...document.body.querySelectorAll('*')].filter(pressDrew);
  const kept = new Set(fresh);
  return fresh.filter((one) => {
    for (let up = one.parentElement; up !== null; up = up.parentElement) {
      if (kept.has(up)) return false;
    }
    return true;
  });
}

/** Whether a part draws nothing where it stands: no element, or no box of it shows an area. */
const drawsNothing = (part: Element | undefined): boolean =>
  part === undefined ||
  [part, ...part.querySelectorAll('*')].every((one) => {
    const { width, height } = one.getBoundingClientRect();
    return width === 0 || height === 0 || getComputedStyle(one).visibility !== 'visible';
  });

/**
 * What an example drew at rest, read on its root, or why it drew nothing. One with no root is a
 * part another component draws, found in what its example drew (`partOf`); when that one stands to
 * be opened, opening finds it again (`calledOf`, `pressedOf`). One the run stood in a parent, that
 * draws nothing there (`drawsNothing`) while the parent draws, is held whole: its original is the
 * parent with it. */
function drawnOf(page: Page, example: ReferenceExample, stood: Stood): ReferenceDrawn {
  const { key, reads } = example;
  if ('why' in stood) return { key, state: 'refused', why: stood.why };
  const root = stood.host.querySelector(`[${SCOPE_MARK}]`);
  const own = root ?? partIn(page, new Set(), stood.host, stood.type);
  const stand = [...stood.host.children].find((one) => own === undefined || one.contains(own));
  if (stand && stand !== own && drawsNothing(own) && !drawsNothing(stand)) {
    const values = own === undefined ? {} : valuesOf(page, stood.type, [own, [own]], reads);
    return { key, state: 'drawn', html: markupOf(stand), values, whole: true };
  }
  if (root === null) return partOf(page, example, [stood.type, undefined], [new Set(), stood.host]);
  const values = valuesOf(page, stood.type, [root, [root]], reads);
  return { key, state: 'drawn', html: markupOf(root), values };
}

/**
 * What opening an example drew since `before`, `trigger` being what opened it. With a root, what
 * opening its component drew (`drawnBy`), in order, the first element carrying its mark: the
 * component's own element stays out, as its sheet may hide it where it stands; its values are read
 * once opened, and `why` refuses it when it drew nothing. With none, the example is of a part
 * another component's opening draws, found in what it drew (`partOf`).
 */
function openedOf(
  page: Page,
  example: ReferenceExample,
  stood: Standing,
  [before, trigger]: [Set<Element>, Element],
  why: string,
): ReferenceDrawn {
  const { key, reads } = example;
  const { host, type } = stood;
  const root = host.querySelector(`[${SCOPE_MARK}]`);
  if (root === null) return partOf(page, example, [type, undefined], [before, host]);
  const drawn = drawnBy(page, before, { host, root, trigger });
  if (drawn.length === 0) return { key, state: 'refused', why };
  const [first = '', ...others] = drawn.map((one) => markupOf(one));
  const html = [withMark(first, root.getAttribute(SCOPE_MARK) ?? ''), ...others].join('');
  return { key, state: 'drawn', html, values: valuesOf(page, type, [root, drawn], reads) };
}

/**
 * An example opened as a person opens it: its trigger focused, then clicked; its original is what
 * the press drew (`openedOf`).
 */
async function pressedOf(
  page: Page,
  example: ReferenceExample,
  stood: Standing,
  trigger: HTMLElement,
): Promise<ReferenceDrawn> {
  const before = new Set(document.body.querySelectorAll('*'));
  trigger.focus();
  trigger.click();
  await settle(page.app.whenStable());
  return openedOf(page, example, stood, [before, trigger], DREW_NOTHING);
}

/**
 * The outermost element new since `before`, in no example but `host`'s (null: in none), that holds
 * an instance of `type`: the first in the page's order, as one inside it comes after it.
 */
function partIn(
  page: Page,
  before: Set<Element>,
  host: Element | null,
  type: Standing['type'],
): Element | undefined {
  const others = page.hosts.filter((one) => one !== host);
  return [...document.body.querySelectorAll('*')].find(
    (one) =>
      !before.has(one) &&
      !others.some((other) => other.contains(one)) &&
      instanceIn(page, type, [one]) !== undefined,
  );
}

/**
 * A part's own element in what opening drew, marked as the component the example is of (its first
 * import), with what the run made for it (`made`) standing as what it holds; its values are read
 * on its own instance.
 */
function partOf(
  page: Page,
  { key, imports, reads }: ReferenceExample,
  [type, made]: [Standing['type'], Core.Type<object> | undefined],
  [before, host]: [Set<Element>, Element | null],
): ReferenceDrawn {
  const part = partIn(page, before, host, type);
  if (part === undefined) return { key, state: 'refused', why: NO_PART };
  const holder =
    made === undefined
      ? undefined
      : [...part.querySelectorAll('*')].find(
          (one) => page.core.getDebugNode(one)?.componentInstance instanceof made,
        );
  const html = withMark(markupOf(part, holder), imports[0]?.name ?? '');
  return { key, state: 'drawn', html, values: valuesOf(page, type, [part, [part]], reads) };
}

/** Calls the method `method` of `instance` with `args`; false when it has none. */
function called(instance: unknown, method: string, args: unknown[]): boolean {
  const own: unknown = isRecord(instance) ? instance[method] : undefined;
  if (typeof own !== 'function') return false;
  Reflect.apply(own, instance, args);
  return true;
}

/**
 * An example opened as the package's own code opens it: the method the mark names called on the
 * marked component, a throw refused with its first line; its original is what the call drew
 * (`openedOf`).
 */
async function calledOf(
  page: Page,
  example: ReferenceExample,
  stood: Standing,
  marked: Element,
): Promise<ReferenceDrawn> {
  const { key } = example;
  const before = new Set(document.body.querySelectorAll('*'));
  try {
    const instance: unknown = page.core.getDebugNode(marked)?.componentInstance;
    if (!called(instance, marked.getAttribute(OPEN_MARK) ?? '', []))
      return { key, state: 'refused', why: NO_METHOD };
  } catch (cause) {
    return { key, state: 'refused', why: firstLine(cause) };
  }
  await settle(page.app.whenStable());
  return openedOf(page, example, stood, [before, marked], OPENED_NOTHING);
}

/**
 * An example a service draws: the service's method given the example's markup, as text or as the
 * template of a component the run makes for it, a throw refused with its first line. Its original
 * is the component's own element in what the service drew (`partOf`), the made component standing
 * as what it holds.
 */
async function servedOf(
  page: Page,
  modules: Modules,
  example: ReferenceExample,
  service: NonNullable<ReferenceExample['service']>,
): Promise<ReferenceDrawn> {
  const { key, markup, imports } = example;
  const own = imports[0];
  const type = own && (modules[own.from]?.[own.name] as Core.Type<object> | undefined);
  const before = new Set(document.body.querySelectorAll('*'));
  let made: Core.Type<object> | undefined;
  try {
    const token = modules[service.from]?.[service.name] as Core.Type<object>;
    const instance: unknown = page.app.injector.get(token);
    if (service.gives === 'content')
      made = page.core.Component({ standalone: true, template: markup })(class {});
    if (!called(instance, service.method, [made ?? markup]))
      return { key, state: 'refused', why: NO_METHOD };
  } catch (cause) {
    return { key, state: 'refused', why: firstLine(cause) };
  }
  await settle(page.app.whenStable());
  return partOf(page, example, [type, made], [before, null]);
}

/**
 * Starts the framework once with what the package's own provider functions give, mounts every
 * example a service does not draw, in order, waits once for the page to settle and reads each root.
 * Then it opens, one at a time, so what opening draws is that example's: each example a service
 * draws through the service, each that stands with a component marked with a method by calling it,
 * and each that stands with a trigger marked for pressing by pressing it. `framework` and `modules`
 * are the page's modules by the name they are imported under.
 */
export async function start(
  framework: Modules,
  modules: Modules,
  input: StartInput,
): Promise<StartOutput> {
  const core = framework['@angular/core'] as unknown as typeof Core;
  const platform = framework['@angular/platform-browser'] as unknown as typeof Platform;
  // The kit's sheets stand in the page before the framework adds its own.
  const before = new Set(document.querySelectorAll('style'));
  const app = await platform.createApplication({ providers: packageProviders(modules) });
  const mounted = input.examples.map((example) => ({
    example,
    stood: example.service === undefined ? mount(core, app, modules, example) : null,
  }));
  await settle(app.whenStable());
  const page: Page = {
    core,
    app,
    modules,
    hosts: mounted.flatMap(({ stood }) => (stood === null || 'why' in stood ? [] : [stood.host])),
  };

  // An example a service draws stands nowhere: what it drew is read once the service drew it.
  const examples = mounted.map(
    ({ example, stood }): ReferenceDrawn =>
      stood === null
        ? { key: example.key, state: 'refused', why: NO_PART }
        : drawnOf(page, example, stood),
  );
  for (const [at, { example, stood }] of mounted.entries()) {
    // One at a time: the next one starts from what this one drew.
    if (example.service !== undefined)
      examples[at] = await servedOf(page, modules, example, example.service);
    if (stood === null || 'why' in stood) continue;
    const marked = stood.host.querySelector(`[${OPEN_MARK}]`);
    const trigger = stood.host.querySelector(`[${PRESS_MARK}]`);
    if (marked !== null) examples[at] = await calledOf(page, example, stood, marked);
    else if (trigger instanceof HTMLElement)
      examples[at] = await pressedOf(page, example, stood, trigger);
  }
  const sheets = [...document.querySelectorAll('style')].filter((sheet) => !before.has(sheet));
  return { examples, css: sheets.map((sheet) => sheet.textContent ?? '').join('\n') };
}
