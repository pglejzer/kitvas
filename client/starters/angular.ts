// The starter of an Angular package, bundled with the package's entry points and run in one
// offline page: it starts the framework once, mounts each example in the source's own markup and
// hands back what the package drew, as data. The framework is the project's own, handed in beside
// the package's modules: this file takes only types from it.

import type * as Core from '@angular/core';
import type * as Platform from '@angular/platform-browser';
import { SCOPE_MARK } from '../../src/checks/domain/kit/original-page.ts';
import type {
  ReferenceDrawn,
  ReferenceExample,
  StartInput,
  StartOutput,
} from '../../src/kit/ports/package-reference.ts';
import { isRecord } from '../../src/shared/values/guards.ts';

/** Bundled modules by the name they are imported under. */
type Modules = Record<string, Record<string, unknown>>;
type Read = ReferenceExample['reads'][number];
/**
 * Where an example stands and the class its values are read from, or the package's own words
 * when it did not mount.
 */
type Stood = { host: Element; type: Core.Type<object> | undefined } | { why: string };

/** How long the framework's stable signal is waited for. */
const STABLE_MS = 5000;
const WHY_MAX = 200;
/** How many lists and objects a value may hold inside one another. */
const DEPTH = 4;
/** The attributes the framework writes only for a person who debugs. */
const DEBUG = 'ng-reflect-';
const NO_ROOT = `the example drew no element with ${SCOPE_MARK}`;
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

/** Only the asked fields of an object that is no data as a whole, each nested by its path. */
function pickedOf(value: object, fields: string[][]): Record<string, unknown> {
  const picked: Record<string, unknown> = {};
  for (const path of fields) {
    let at: unknown = value;
    for (const name of path) at = isRecord(at) ? at[name] : undefined;
    const leaf = dataOf(at, DEPTH);
    const last = path.at(-1);
    if (leaf === NONE || last === undefined) continue;
    let into = picked;
    for (const name of path.slice(0, -1)) {
      const held = into[name];
      const inner = isRecord(held) ? held : {};
      into[name] = inner;
      into = inner;
    }
    into[last] = leaf;
  }
  return picked;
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
    return value === null ? NONE : pickedOf(value, fields);
  } catch {
    // A member that throws when it is read is no data.
    return NONE;
  }
}

/** Each value asked of the component that stands on the root, by its member. */
function valuesOf(
  core: typeof Core,
  type: Core.Type<object> | undefined,
  root: Element,
  reads: Read[],
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  let instance: object | null | undefined;
  try {
    instance = type && core.getDebugNode(root)?.injector.get(type, null, { optional: true });
  } catch {
    // The class is not on the root: nothing is read.
  }
  if (!instance) return values;
  for (const read of reads) {
    const value = memberOf(core, instance, read);
    if (value !== NONE) values[read.member] = value;
  }
  return values;
}

/** The root's markup without the attributes written only for debugging. */
function markupOf(root: Element): string {
  const copy = root.cloneNode(true) as Element;
  for (const element of [copy, ...copy.querySelectorAll('*')]) {
    for (const name of element.getAttributeNames()) {
      if (name.startsWith(DEBUG)) element.removeAttribute(name);
    }
  }
  return copy.outerHTML;
}

/**
 * Starts the framework once with what the package's own provider functions give, mounts every
 * example in order, waits once for the page to settle and reads each root. `framework` and
 * `modules` are the page's modules by the name they are imported under.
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
    stood: mount(core, app, modules, example),
  }));
  const waited = new Promise((resolve) => setTimeout(resolve, STABLE_MS));
  await Promise.race([app.whenStable(), waited]);
  await new Promise((resolve) => requestAnimationFrame(resolve));

  const examples = mounted.map(({ example: { key, reads }, stood }): ReferenceDrawn => {
    if ('why' in stood) return { key, state: 'refused', why: stood.why };
    const root = stood.host.querySelector(`[${SCOPE_MARK}]`);
    if (root === null) return { key, state: 'refused', why: NO_ROOT };
    const values = valuesOf(core, stood.type, root, reads);
    return { key, state: 'drawn', html: markupOf(root), values };
  });
  const sheets = [...document.querySelectorAll('style')].filter((sheet) => !before.has(sheet));
  return { examples, css: sheets.map((sheet) => sheet.textContent ?? '').join('\n') };
}
