// What an example of an Angular package drew, as its starter (`angular.ts`) reads it: on the root of
// its component, in what holds it whole, or in what its components drew outside every example, at
// rest and once it is opened.

import type * as Core from '@angular/core';
import { OPENED_MARK, SCOPE_MARK } from '../../src/checks/domain/kit/original-page.ts';
import type { ReferenceDrawn, ReferenceExample } from '../../src/kit/ports/package-reference.ts';
import { markupOf, withMark } from './angular-markup.ts';
import { instanceIn, type Modules, type Standing, type Stood } from './angular-mount.ts';
import { drawsNothing } from './boxes.ts';
import { memberOf, NONE } from './data.ts';

type Read = ReferenceExample['reads'][number];
/** The page's framework, its application, the package's modules, and every example as it stands. */
export type Page = {
  core: typeof Core;
  app: Core.ApplicationRef;
  modules: Modules;
  stands: Standing[];
};

/** The component whose view drew an element, or that stands on it; nothing for one plain code made. */
const ownerOf = (page: Page, one: Element): unknown =>
  page.core.getDebugNode(one)?.componentInstance ?? undefined;

/** Whether an element stands in an example, or in one but `host`'s. */
const inExample = (page: Page, one: Element, host?: Element): boolean =>
  page.stands.some((other) => other.host !== host && other.host.contains(one));

export const NO_PART = 'the package drew no element of the component';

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
  const pressDrew = (one: Element): boolean =>
    !before.has(one) &&
    !pressed.root.contains(one) &&
    !pressed.trigger.contains(one) &&
    !inExample(page, one, pressed.host) &&
    ownerOf(page, one) !== undefined;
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
 * What opening drew (`one`), whole: the outermost element around it, outside every example, that the
 * same view drew. A body that stood there before it was opened is one, with the mask it was given.
 */
function wholeOf(page: Page, one: Element): Element {
  const owner = ownerOf(page, one);
  let whole = one;
  for (let up = one.parentElement; up !== null; up = up.parentElement) {
    if (inExample(page, up)) break;
    if (ownerOf(page, up) === owner) whole = up;
  }
  return whole;
}

/**
 * `drew`, in the page's order, with each layer the package's code laid on the page beside it as it
 * opened and that is seen there: a mask, which no component draws. With one, all stand as that code
 * stood them: in the element it made for them, or, where what holds them stood there `before`, each
 * in what the code made around it.
 */
function withMasks(page: Page, before: Set<Element>, drew: Element[]): Element[] {
  const masks = [...document.body.querySelectorAll('*')].filter(
    (one) =>
      !before.has(one) &&
      ownerOf(page, one) === undefined &&
      !inExample(page, one) &&
      !drew.some((other) => other.contains(one) || one.contains(other)) &&
      !drawsNothing(one) &&
      !/^rgba\(.*, 0\)$/.test(getComputedStyle(one).backgroundColor),
  );
  const inPage = (a: Element, b: Element): number =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  if (masks.length === 0) return drew.sort(inPage);
  const all = [...drew, ...masks];
  const { body } = document;
  let holder: Element = body;
  for (let up = masks[0]?.parentElement; up; up = up.parentElement) {
    if (!all.every((one) => up?.contains(one))) continue;
    holder = up;
    break;
  }
  if (holder !== body && !before.has(holder)) return [holder];
  const stood = all.map((one) =>
    inExample(page, one) ? one : ([...holder.children].find((child) => child.contains(one)) ?? one),
  );
  return [...new Set(stood)].sort(inPage);
}

/** Whether an instance of `type` stands on `one` itself, not on an element or a view around it. */
const standsOn = (page: Page, type: Standing['type'], one: Element): boolean =>
  type !== undefined &&
  Boolean(page.core.getDebugNode(one)?.injector.get(type, null, { optional: true, self: true }));

/**
 * What an example drew at rest, read on its root, or why it drew nothing. One with no root is a
 * part another component draws, found in what its example drew (`partOf`), or again by opening.
 * Where its markup marks the root and the page has none, an element an instance stands on is
 * another instance's, whose values are not the example's: none is read in what holds it. What the
 * example's own drew there without its element is read.
 * One the run stood in a parent (its root marked in the mount, drawn or not; `viewed`: stood again
 * in one whose template draws it, which gave it all, so nothing is read), or that draws nothing
 * there, is held whole when the parent draws, or when the parent draws no area (its children are
 * out of flow) and nothing of the root moved to the page end: its original is all the run stood,
 * marked `held` when the run stood it again as its `held` gives it (`stoodAgain`, `heldAgain`), as is
 * the part alone, where that stand left it to be found as another component drew it. One held whole
 * at rest (`whole`) is held whole at each later read: a part a click draws outside it is no more
 * than what that click opened. */
export function drawnOf(
  page: Page,
  example: ReferenceExample,
  stood: Stood,
  stoodAgain: boolean,
  whole = false,
): ReferenceDrawn {
  const { key, reads } = example;
  if ('why' in stood) return { key, state: 'refused', why: stood.why };
  const root = stood.host.querySelector(`[${SCOPE_MARK}]`);
  // In its own host first: what another example drew at the page's end may hold such a part too.
  const own =
    root ??
    [...stood.host.querySelectorAll('*')].find((one) => instanceIn(page, stood.type, [one])) ??
    (whole ? undefined : partIn(page, new Set(), stood.host, stood.type));
  const stand = [...stood.host.children].find((one) => own === undefined || one.contains(own));
  const viewed = root === null && example.held !== undefined;
  const marked = example.markup.includes(SCOPE_MARK);
  const placed = marked || viewed || drawsNothing(own);
  // A root that draws nothing is what its components drew outside every example.
  const moved = root !== null && drawsNothing(root) ? movedFrom(page, root) : [];
  const standsIn = !drawsNothing(stand) || (root !== null && moved.length === 0);
  const held = stoodAgain ? { held: true as const } : {};
  if (stand && stand !== own && placed && standsIn) {
    const another = marked && root === null && own && standsOn(page, stood.type, own);
    const values =
      own && !viewed && !another ? valuesOf(page, stood.type, [own, [own]], reads) : {};
    const html = [...stood.host.children].map((one) => markupOf(one)).join('');
    return { key, state: 'drawn', html, values, whole: true, ...held };
  }
  if (root === null) {
    const part = partOf(page, example, [stood.type, undefined], own);
    return part.state === 'drawn' ? { ...part, ...held } : part;
  }
  if (moved.length > 0) {
    const values = valuesOf(page, stood.type, [root, moved], reads);
    return { key, state: 'drawn', html: markedOf(root, moved), values };
  }
  const values = valuesOf(page, stood.type, [root, [root]], reads);
  return { key, state: 'drawn', html: markupOf(root), values };
}

/**
 * The outermost elements outside every example that a component standing on or in `root` drew:
 * what its code moved out of it, to the end of the page. Never `root` itself, nor what is in it,
 * wherever the walk stood it: an opened root its code closed again draws nothing.
 */
function movedFrom(page: Page, root: Element): Element[] {
  const owners = new Set([root, ...root.querySelectorAll('*')].map((one) => ownerOf(page, one)));
  owners.delete(undefined);
  const moved = [...document.body.querySelectorAll('*')].filter(
    (one) => !root.contains(one) && !inExample(page, one) && owners.has(ownerOf(page, one)),
  );
  return moved.filter((one) => !moved.some((other) => other !== one && other.contains(one)));
}

/** The markup of `drawn`, its first element carrying the mark `root` carries. */
function markedOf(root: Element, drawn: Element[]): string {
  const [first = '', ...others] = drawn.map((one) => markupOf(one));
  return [withMark(first, root.getAttribute(SCOPE_MARK) ?? ''), ...others].join('');
}

/**
 * What opening an example drew since `before`, `trigger` being what opened it, `root` the element
 * its host held before it was opened: every read takes that one, though the walk moves it. With a
 * root, what opening its component drew (`drawnBy`), in order, the first element carrying its mark: the
 * component's own element stays out, as its sheet may hide it where it stands; its values are read
 * once opened. What it drew inside the root alone is the root with it; `why` refuses it when it
 * drew nothing. With none, the example is of a part another component's opening draws, found in what
 * it drew (`openedPart`). Each element it drew carries the example's key (`OPENED_MARK`).
 */
export function openedOf(
  page: Page,
  example: ReferenceExample,
  stood: Standing,
  [before, trigger, root]: [Set<Element>, Element, Element | null],
  why: string,
): ReferenceDrawn {
  const { key, reads } = example;
  const { host, type } = stood;
  if (root === null) return openedPart(page, example, [type, undefined], [before, host]);
  // What the component drew outside its host stands whole, as it is after the opening: a part of it
  // drawn at mount is part of what opening drew, and an opening that drew no new element draws it.
  const moved = movedFrom(page, root);
  const drew = drawnBy(page, before, { host, root, trigger });
  const whole = drew.map((one) => moved.find((all) => all.contains(one)) ?? wholeOf(page, one));
  const fresh = drew.length === 0 ? moved : withMasks(page, before, [...new Set(whole)]);
  // What the opening drew, as its first read marked it: what the walk's pointer draws later (a tip
  // on a hover) is no part of it, as it is none of an example walked at rest.
  const marked = [...document.querySelectorAll(`[${OPENED_MARK}="${key}"]`)].filter(
    (one) => one !== root,
  );
  const outside = marked.length > 0 ? marked : fresh;
  // What opening drew inside the root alone: the root with it.
  const drawn = outside.length > 0 || drawsNothing(root) ? outside : [root];
  if (drawn.length === 0) return { key, state: 'refused', why };
  for (const one of drawn) one.setAttribute(OPENED_MARK, key);
  const html = drawn[0] === root ? markupOf(root) : markedOf(root, drawn);
  return { key, state: 'drawn', html, values: valuesOf(page, type, [root, drawn], reads) };
}

/**
 * The outermost element new since `before`, in no example but `host`'s (null: in none) and drawn at
 * the end of the page by none of them, that holds an instance of `type`: the first in the page's
 * order, as one inside it comes after it.
 */
function partIn(
  page: Page,
  before: Set<Element>,
  host: Element | null,
  type: Standing['type'],
): Element | undefined {
  const others = page.stands.filter((one) => one.host !== host);
  return [...document.body.querySelectorAll('*')].find(
    (one) =>
      !before.has(one) &&
      instanceIn(page, type, [one]) !== undefined &&
      !others.some(
        ({ host: other, mounted }) =>
          other.contains(one) || instanceIn(page, mounted.componentType, [one]) !== undefined,
      ),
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
  const own = markupOf(part, holder);
  // What stood on a template until opening drew it carries its mark already.
  const html = part.hasAttribute(SCOPE_MARK) ? own : withMark(own, imports[0]?.name ?? '');
  return { key, state: 'drawn', html, values: valuesOf(page, type, [part, [part]], reads) };
}

/**
 * A part in what opening drew (`partOf`), its own element carrying the example's key
 * (`OPENED_MARK`), which the walk finds it by and each later read too: what the walk draws later
 * (a tip on a hover) may hold the same component.
 */
export function openedPart(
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
