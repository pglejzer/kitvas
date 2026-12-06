// The starter of an Angular package, bundled with the package's entry points and run in one
// offline page: it starts the framework once, mounts each example in the source's own markup (in
// the part that may hold it, for one that has no box alone), opens each one that stands with a trigger marked for pressing or a component marked with the
// method to call, hands each example a service draws to that service, and hands back what the
// package drew, as data: for an example whose element draws nothing, what its components drew
// outside every example. Between the stand at rest and the first opening it hands the run the
// examples to walk, and after each opening the example it opened (`walked.ts`, ADR 0129). The
// framework is the project's own, handed in beside the package's modules: this file takes only
// types from it.

import type * as Core from '@angular/core';
import type * as Platform from '@angular/platform-browser';
import {
  EVENT_MARK,
  OPEN_MARK,
  OPENED_MARK,
  PRESS_MARK,
  SCOPE_MARK,
} from '../../src/checks/domain/kit/original-page.ts';
import type {
  ReferenceDrawn,
  ReferenceExample,
  Started,
  StartInput,
} from '../../src/kit/ports/package-reference.ts';
import { isRecord } from '../../src/shared/values/guards.ts';
import { markupOf, withMark } from './angular-markup.ts';
import {
  firstLine,
  type Modules,
  mount,
  noRoutes,
  noZone,
  packageProviders,
  type Standing,
  type Stood,
} from './angular-mount.ts';
import { boxless, drawsNothing } from './boxes.ts';
import { memberOf, NONE } from './data.ts';
import { eventOn } from './event.ts';
import { settle } from './settle.ts';
import { type Opened, type Stand, walkOf, withStates } from './walked.ts';

type Read = ReferenceExample['reads'][number];
/** The page's framework, its application, the package's modules, and the host of every example. */
type Page = { core: typeof Core; app: Core.ApplicationRef; modules: Modules; hosts: Element[] };
/** What opening an example drew, read again each time it is asked. */
type Reads = Opened['read'];

const DREW_NOTHING = 'pressing its trigger drew nothing';
const OPENED_NOTHING = 'opening it drew nothing';
const NO_PART = 'the package drew no element of the component';
const NO_METHOD = 'the package has no such method to open it with';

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

/**
 * What an example drew at rest, read on its root, or why it drew nothing. One with no root is a
 * part another component draws, found in what its example drew (`partOf`), or again by opening.
 * One the run stood in a parent (its root marked in the mount, drawn or not; `viewed`: stood again
 * in one whose template draws it, which gave it all, so nothing is read), or that draws nothing
 * there, while the parent draws, is held whole: its original is all the run stood. */
function drawnOf(page: Page, example: ReferenceExample, stood: Stood): ReferenceDrawn {
  const { key, reads } = example;
  if ('why' in stood) return { key, state: 'refused', why: stood.why };
  const root = stood.host.querySelector(`[${SCOPE_MARK}]`);
  const own = root ?? partIn(page, new Set(), stood.host, stood.type);
  const stand = [...stood.host.children].find((one) => own === undefined || one.contains(own));
  const viewed = root === null && example.held !== undefined;
  const placed = example.markup.includes(SCOPE_MARK) || viewed || drawsNothing(own);
  if (stand && stand !== own && placed && !drawsNothing(stand)) {
    const values = own && !viewed ? valuesOf(page, stood.type, [own, [own]], reads) : {};
    const html = [...stood.host.children].map((one) => markupOf(one)).join('');
    return { key, state: 'drawn', html, values, whole: true };
  }
  if (root === null) return partOf(page, example, [stood.type, undefined], own);
  // A root that draws nothing is what its components drew outside every example.
  const moved = drawsNothing(root) ? movedFrom(page, root) : [];
  if (moved.length > 0) {
    const values = valuesOf(page, stood.type, [root, moved], reads);
    return { key, state: 'drawn', html: markedOf(root, moved), values };
  }
  const values = valuesOf(page, stood.type, [root, [root]], reads);
  return { key, state: 'drawn', html: markupOf(root), values };
}

/**
 * The outermost elements outside every example that a component standing on or in `root` drew:
 * what its code moved out of it, to the end of the page.
 */
function movedFrom(page: Page, root: Element): Element[] {
  const ownerOf = (one: Element): unknown => page.core.getDebugNode(one)?.componentInstance;
  const owners = new Set([root, ...root.querySelectorAll('*')].map(ownerOf));
  owners.delete(undefined);
  owners.delete(null);
  const moved = [...document.body.querySelectorAll('*')].filter(
    (one) => !page.hosts.some((host) => host.contains(one)) && owners.has(ownerOf(one)),
  );
  return moved.filter((one) => !moved.some((other) => other !== one && other.contains(one)));
}

/** The markup of `drawn`, its first element carrying the mark `root` carries. */
function markedOf(root: Element, drawn: Element[]): string {
  const [first = '', ...others] = drawn.map((one) => markupOf(one));
  return [withMark(first, root.getAttribute(SCOPE_MARK) ?? ''), ...others].join('');
}

/**
 * What opening an example drew since `before`, `trigger` being what opened it. With a root, what
 * opening its component drew (`drawnBy`), in order, the first element carrying its mark: the
 * component's own element stays out, as its sheet may hide it where it stands; its values are read
 * once opened. What it drew inside the root alone is the root with it; `why` refuses it when it
 * drew nothing. With none, the example is of a part
 * another component's opening draws, found in what it drew (`openedPart`). Each element it drew
 * carries the example's key (`OPENED_MARK`), which the walk finds it by.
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
  // A root the opening drew inside carries the key, and the walk stands it at the end of the page.
  const root =
    host.querySelector(`[${SCOPE_MARK}]`) ??
    document.querySelector(`[${OPENED_MARK}="${key}"][${SCOPE_MARK}]`);
  if (root === null) return openedPart(page, example, [type, undefined], [before, host]);
  const fresh = drawnBy(page, before, { host, root, trigger });
  // What the opening drew, as its first read marked it: what the walk's pointer draws later (a tip
  // on a hover) is no part of it, as it is none of an example walked at rest.
  const marked = fresh.filter((one) => one.getAttribute(OPENED_MARK) === key);
  const outside = marked.length > 0 ? marked : fresh;
  // What opening drew inside the root alone: the root with it.
  const drawn = outside.length > 0 || drawsNothing(root) ? outside : [root];
  if (drawn.length === 0) return { key, state: 'refused', why };
  for (const one of drawn) one.setAttribute(OPENED_MARK, key);
  const html = drawn[0] === root ? markupOf(root) : markedOf(root, drawn);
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
): Promise<Reads> {
  const before = new Set(document.body.querySelectorAll('*'));
  trigger.focus();
  trigger.click();
  await settle(page.app.whenStable());
  return () => openedOf(page, example, stood, [before, trigger], DREW_NOTHING);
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
 * A part's own element `part`, marked as the component the example is of (its first import), with
 * what the run made for it (`made`) standing as what it holds; its values are read on its own
 * instance.
 */
function partOf(
  page: Page,
  { key, imports, reads }: ReferenceExample,
  [type, made]: [Standing['type'], Core.Type<object> | undefined],
  part: Element | undefined,
): ReferenceDrawn {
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

/**
 * A part in what opening drew (`partOf`), its own element carrying the example's key
 * (`OPENED_MARK`), which the walk finds it by and each later read too: what the walk draws later
 * (a tip on a hover) may hold the same component.
 */
function openedPart(
  page: Page,
  example: ReferenceExample,
  [type, made]: [Standing['type'], Core.Type<object> | undefined],
  [before, host]: [Set<Element>, Element | null],
): ReferenceDrawn {
  const marked = document.querySelector(`[${OPENED_MARK}="${example.key}"]`);
  const part = marked ?? partIn(page, before, host, type);
  part?.setAttribute(OPENED_MARK, example.key);
  return partOf(page, example, [type, made], part);
}

/** Calls the method `method` of `instance` with `args`; false when it has none. */
function called(instance: unknown, method: string, args: unknown[]): boolean {
  const own: unknown = isRecord(instance) ? instance[method] : undefined;
  if (typeof own !== 'function') return false;
  Reflect.apply(own, instance, args);
  return true;
}

/** An example opening refused, in the package's own words or the run's. */
const refusal =
  (key: string, why: string): Reads =>
  () => ({ key, state: 'refused', why });

/**
 * An example opened as the package's own code opens it: the method the mark names called on the
 * marked component, given a person's event made on it when it carries `EVENT_MARK`, a throw refused
 * with its first line; its original is what the call drew (`openedOf`).
 */
async function calledOf(
  page: Page,
  example: ReferenceExample,
  stood: Standing,
  marked: Element,
): Promise<Reads> {
  const { key } = example;
  const before = new Set(document.body.querySelectorAll('*'));
  try {
    const instance: unknown = page.core.getDebugNode(marked)?.componentInstance;
    const args = marked.hasAttribute(EVENT_MARK) ? [eventOn(marked)] : [];
    if (!called(instance, marked.getAttribute(OPEN_MARK) ?? '', args))
      return refusal(key, NO_METHOD);
  } catch (cause) {
    return refusal(key, firstLine(cause));
  }
  await settle(page.app.whenStable());
  return () => openedOf(page, example, stood, [before, marked], OPENED_NOTHING);
}

/**
 * An example a service draws: the service's method given the example's markup, as text or as the
 * template of a component the run makes for it, and an empty object for each settings object it
 * requires, a throw refused with its first line. Its original
 * is the component's own element in what the service drew (`openedPart`), the made component
 * standing as what it holds.
 */
async function servedOf(
  page: Page,
  modules: Modules,
  example: ReferenceExample,
  service: NonNullable<ReferenceExample['service']>,
): Promise<Reads> {
  const { key, markup, imports } = example;
  const own = imports[0];
  const type = own && (modules[own.from]?.[own.name] as Core.Type<object> | undefined);
  const before = new Set(document.body.querySelectorAll('*'));
  let made: Core.Type<object> | undefined;
  try {
    const token = modules[service.from]?.[service.name] as Core.Type<object>;
    // One the root does not give is made beside it, as a component that provides it would.
    const instance: unknown =
      page.app.injector.get(token, null) ??
      page.core.createEnvironmentInjector([token], page.app.injector).get(token);
    if (service.gives === 'content')
      made = page.core.Component({ standalone: true, template: markup })(class {});
    const settings = Array.from({ length: service.settings ?? 0 }, () => ({}));
    if (!called(instance, service.method, [made ?? markup, ...settings]))
      return refusal(key, NO_METHOD);
  } catch (cause) {
    return refusal(key, firstLine(cause));
  }
  await settle(page.app.whenStable());
  return () => openedPart(page, example, [type, made], [before, null]);
}

/**
 * How an example is opened, if it is: one a service draws through the service, one that stands with
 * a component marked with a method by calling it, and one that stands with a trigger marked for
 * pressing by pressing it.
 */
function opening(
  page: Page,
  { example, stood }: { example: ReferenceExample; stood: Stood | null },
): Promise<Reads> | undefined {
  if (example.service !== undefined) return servedOf(page, page.modules, example, example.service);
  if (stood === null || 'why' in stood) return undefined;
  const marked = stood.host.querySelector(`[${OPEN_MARK}]`);
  if (marked !== null) return calledOf(page, example, stood, marked);
  const trigger = stood.host.querySelector(`[${PRESS_MARK}]`);
  return trigger instanceof HTMLElement ? pressedOf(page, example, stood, trigger) : undefined;
}

/**
 * Each example that may be held (`held`) and whose root has no box with an area alone (`boxless`),
 * mounted again in the part that may hold it, in place of its stand alone. One its own code only
 * hides alone draws there, and keeps standing alone.
 */
function heldAgain(
  core: typeof Core,
  app: Core.ApplicationRef,
  modules: Modules,
  mounted: { example: ReferenceExample; stood: Stood | null }[],
): void {
  for (const one of mounted) {
    const { example, stood } = one;
    if (example.held === undefined || stood === null || 'why' in stood) continue;
    if (!boxless(stood.host.querySelector(`[${SCOPE_MARK}]`) ?? undefined)) continue;
    stood.mounted.destroy();
    stood.host.remove();
    one.stood = mount(core, app, modules, { ...example, ...example.held });
  }
}

/**
 * The text of each of `sheets` (the style elements the run added, in page order) that the
 * package's own code wrote: every one the framework did not add for a component. The framework
 * keeps the elements it adds in its styles host (`host`), by style text. A host that keeps them
 * otherwise tells none apart, so none is taken.
 */
function writtenBy(host: object, sheets: HTMLStyleElement[]): string[] {
  const inline: unknown = Reflect.get(host, 'inline');
  if (!(inline instanceof Map)) return [];
  const records: Iterable<unknown> = inline.values();
  const added = new Set<unknown>();
  for (const kept of records) {
    if (!isRecord(kept) || !Array.isArray(kept.elements)) continue;
    for (const element of kept.elements as unknown[]) added.add(element);
  }
  return sheets.filter((sheet) => !added.has(sheet)).map((sheet) => sheet.textContent ?? '');
}

/**
 * Starts the framework once with what the package's own provider functions give, mounts every
 * example a service does not draw, in order, waits for the page to settle, mounts again in the part
 * that may hold it each that draws nothing alone (`heldAgain`), waits again and reads each root.
 * There it answers: the run walks the examples that stand at rest (`walkOf`) while nothing is open
 * that could cover one. Its `open` then opens the next example that is opened (`opening`), one at a
 * time, so what opening draws is that example's, and the run walks it before it asks for the next.
 * Its `end`, given the states the walk kept, opens each one left and answers, with the style text
 * the run added to the page and, of it, the sheets the package's own code wrote (`writtenBy`).
 * `framework` and `modules` are the page's modules by the name they are imported under; `calls`
 * makes each call the project's own code makes of a provider function, by the function's name.
 */
export async function start(
  framework: Modules,
  modules: Modules,
  input: StartInput,
  calls: Record<string, () => unknown>,
): Promise<Started> {
  const core = framework['@angular/core'] as unknown as typeof Core;
  const platform = framework['@angular/platform-browser'] as unknown as typeof Platform;
  // The kit's sheets stand in the page before the framework adds its own.
  const before = new Set(document.querySelectorAll('style'));
  // A component gone before the run ends keeps its sheet, which the run reads at its end.
  const kept = { provide: platform.REMOVE_STYLES_ON_COMPONENT_DESTROY, useValue: false };
  const app = await platform.createApplication({
    providers: [...noZone(core), ...noRoutes(framework), kept, ...packageProviders(modules, calls)],
  });
  const imported = { ...framework, ...modules };
  const mounted = input.examples.map((example) => ({
    example,
    stood: example.service === undefined ? mount(core, app, imported, example) : null,
  }));
  await settle(app.whenStable());
  heldAgain(core, app, imported, mounted);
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
  const stands = mounted.flatMap(({ example, stood }, at): Stand[] => {
    const rest = examples[at];
    if (stood === null || 'why' in stood || rest === undefined) return [];
    return [
      { host: stood.host, rest, read: () => drawnOf(page, example, stood), again: stood.again },
    ];
  });
  let next = 0;
  // One at a time, and none is closed: the next one starts from what this one drew.
  const opens = async (): Promise<Opened | undefined> => {
    for (let one = mounted[next]; one !== undefined; one = mounted[next]) {
      const at = next;
      next += 1;
      const read = await opening(page, one);
      if (read === undefined) continue;
      const rest = read();
      examples[at] = rest;
      return { rest, read };
    }
    return undefined;
  };
  const end: Started['end'] = async (states) => {
    let left = await opens();
    while (left !== undefined) left = await opens();
    const sheets = [...document.querySelectorAll('style')].filter((sheet) => !before.has(sheet));
    const css = sheets.map((sheet) => sheet.textContent ?? '').join('\n');
    const written = writtenBy(app.injector.get(platform.ɵSharedStylesHost), sheets);
    return { examples: withStates(examples, states), css, written };
  };
  return { ...walkOf(stands, opens), end };
}
