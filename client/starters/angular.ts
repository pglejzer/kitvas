// The starter of an Angular package, bundled with the package's entry points and run in an offline
// page of some of its examples: it starts the framework once, mounts each in the source's own markup
// (in the part that may hold it, for one that has no box alone), opens each one that stands with a
// trigger marked for pressing or a component marked with the method to call or with the service
// whose stream feeds it (`calls.ts`), hands each example a service draws to that service, and hands
// back what the package drew, as data: for an example whose element draws nothing, what its
// components drew outside every example. At rest it hands the run the examples to walk, after each
// opening the one it opened (`walked.ts`, ADR 0129). The framework is the project's own.

import type * as Core from '@angular/core';
import type * as Platform from '@angular/platform-browser';
import {
  FEED_MARK,
  OPEN_MARK,
  PRESS_MARK,
  SCOPE_MARK,
} from '../../src/checks/domain/kit/original-page.ts';
import type {
  ReferenceDrawn,
  ReferenceExample,
  Started,
  StartInput,
} from '../../src/kit/ports/package-reference.ts';
import { drawnOf, NO_PART, openedOf, openedPart, type Page } from './angular-drawn.ts';
import { markupOf } from './angular-markup.ts';
import {
  firstLine,
  givenTo,
  heldAgain,
  type Modules,
  mount,
  named,
  noRoutes,
  noZone,
  packageProviders,
  type Standing,
  type Stood,
  thrownAgain,
} from './angular-mount.ts';
import { type Call, called, feedOf, ownCall } from './calls.ts';
import { hearPage } from './kept.ts';
import { settle, settleIn } from './settle.ts';
import { sheetsOf } from './sheets.ts';
import { type Opened, type Stand, walkOf, withStates } from './walked.ts';

/** What opening an example drew, read again each time it is asked. */
type Reads = Opened['read'];

const DREW_NOTHING = 'pressing its trigger drew nothing';
const OPENED_NOTHING = 'opening it drew nothing';
const NO_METHOD = 'the package has no such method to open it with';
/** What an example is opened by where it stands (`opening`). */
const OPENS = [FEED_MARK, OPEN_MARK, PRESS_MARK].map((mark) => `[${mark}]`).join(',');

/** How long a trigger the pointer came over is given to open: it may wait before it does. */
const HOVER_MS = 1000;

/**
 * An example opened as a person opens it: its trigger focused, then clicked; its original is what
 * the press drew (`openedOf`). When that drew nothing, the pointer comes over the trigger, which may
 * open on that alone.
 */
async function pressedOf(
  page: Page,
  example: ReferenceExample,
  stood: Standing,
  trigger: HTMLElement,
): Promise<Reads> {
  const before = new Set(document.body.querySelectorAll('*'));
  const root = stood.host.querySelector(`[${SCOPE_MARK}]`);
  trigger.focus();
  trigger.click();
  await settle(page.app.whenStable());
  const read: Reads = () => openedOf(page, example, stood, [before, trigger, root], DREW_NOTHING);
  if (read().state === 'drawn') return read;
  for (const type of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter'])
    trigger.dispatchEvent(new MouseEvent(type, { bubbles: type.endsWith('over') }));
  const until = Date.now() + HOVER_MS;
  while (read().state === 'refused' && Date.now() < until) await settle(page.app.whenStable());
  await settle(page.app.whenStable());
  return read;
}

/** An example opening refused, in the package's own words or the run's. */
const refusal =
  (key: string, why: string): Reads =>
  () => ({ key, state: 'refused', why });

/**
 * An example opened as the package's own code opens it: `call` made on the marked component's
 * behalf (`ownCall`, or `feedOf`: a service's stream fed), a throw refused with its first line; its
 * original is what the call drew (`openedOf`).
 */
async function calledOf(
  page: Page,
  example: ReferenceExample,
  [stood, marked]: [Standing, Element],
  call: () => Call,
): Promise<Reads> {
  const { key } = example;
  // A person who opens it has its opener in view: what places a panel by the room around it sees
  // that. The page hears of the scroll a frame later, and code that hears it may close what opened.
  marked.scrollIntoView({ block: 'start' });
  await settle(page.app.whenStable());
  const before = new Set(document.body.querySelectorAll('*'));
  const root = stood.host.querySelector(`[${SCOPE_MARK}]`);
  try {
    const [instance, method, args] = call();
    if (!called(instance, method, args)) return refusal(key, NO_METHOD);
  } catch (cause) {
    return refusal(key, firstLine(cause));
  }
  await settle(page.app.whenStable());
  return () => openedOf(page, example, stood, [before, marked, root], OPENED_NOTHING);
}

/**
 * An example a service draws: the service's method given the example's markup, as text or as the
 * template of a component the run makes for it (in the field of an object, where the method takes
 * it there), and an empty object for each settings object it requires, a throw refused with its
 * first line. Its original is the component's own element in what the service drew (`openedPart`), the made component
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
    const given = givenTo(service, made ?? markup);
    if (!called(instance, service.method, [given, ...settings])) return refusal(key, NO_METHOD);
  } catch (cause) {
    return refusal(key, firstLine(cause));
  }
  await settle(page.app.whenStable());
  return () => openedPart(page, example, [type, made], [before, null]);
}

/**
 * How an example is opened, if it is: one a service draws through the service, one a service's
 * stream feeds through that service, one that stands with a component marked with a method by
 * calling it, and one that stands with a trigger marked for pressing by pressing it.
 */
function opening(
  page: Page,
  { example, stood }: { example: ReferenceExample; stood: Stood | null },
): Promise<Reads> | undefined {
  if (example.service !== undefined) return servedOf(page, page.modules, example, example.service);
  if (stood === null || 'why' in stood) return undefined;
  const fed = stood.host.querySelector(`[${FEED_MARK}]`);
  if (fed !== null)
    return calledOf(page, example, [stood, fed], () => feedOf(page.core, page.modules, fed));
  const marked = stood.host.querySelector(`[${OPEN_MARK}]`);
  if (marked !== null)
    return calledOf(page, example, [stood, marked], () => ownCall(page.core, marked));
  const trigger = stood.host.querySelector(`[${PRESS_MARK}]`);
  return trigger instanceof HTMLElement ? pressedOf(page, example, stood, trigger) : undefined;
}

/**
 * Starts the framework once with what the package's own provider functions give, mounts every
 * example a service does not draw, in order, waits for the page to settle, mounts again in the part
 * that may hold it each that draws nothing alone (`heldAgain`), waits again, puts one that draws
 * nothing there back in its own stand (`thrownAgain`: one that threw there), and reads each root.
 * There it answers: the run walks the examples that stand at rest (`walkOf`) while nothing is open
 * that could cover one. Its `open` then opens the next example that is opened (`opening`), one at a
 * time, so what opening draws is that example's, and the run walks it before it asks for the next.
 * Its `end`, given the states the walk kept, opens each one left and answers, with the style text
 * the run added to the page and, of it, the sheets the package's own code wrote (`sheetsOf`), kept before each example is mounted anew.
 * `framework` and `modules` are the page's modules by the name they are imported under; `calls`
 * makes each call the project's own code makes of a provider function, by the function's name.
 */
export async function start(
  framework: Modules,
  modules: Modules,
  input: StartInput,
  calls: Record<string, () => unknown>,
): Promise<Started> {
  hearPage();
  const core = framework['@angular/core'] as unknown as typeof Core;
  const platform = framework['@angular/platform-browser'] as unknown as typeof Platform;
  // The kit's sheets stand in the page before the framework adds its own.
  const before = new Set(document.querySelectorAll('style'));
  // A component gone before the run ends keeps its sheet, which the run reads at its end.
  const kept = { provide: platform.REMOVE_STYLES_ON_COMPONENT_DESTROY, useValue: false };
  const app = await platform.createApplication({
    providers: [
      ...noZone(core),
      ...noRoutes(framework),
      kept,
      ...packageProviders(framework, modules, calls),
    ],
  });
  const imported = { ...framework, ...named(modules) };
  const mounted = input.examples.map((example) => ({
    example,
    stood: example.service === undefined ? mount(core, app, imported, example) : null,
    held: false,
  }));
  await settle(app.whenStable());
  heldAgain(core, app, imported, mounted);
  await settleIn(app.whenStable());
  thrownAgain(core, mounted);
  const stands = (): Standing[] =>
    mounted.flatMap(({ stood }) => (stood === null || 'why' in stood ? [] : [stood]));
  const page: Page = { core, app, modules: imported, stands: stands() };
  // What holds one and neither draws it nor opens is no original of it: its own stand comes back.
  for (const one of mounted) {
    const { example, stood, held } = one;
    if (!held || stood === null || drawnOf(page, example, stood, held).state === 'drawn') continue;
    if (!('why' in stood)) {
      if (stood.host.querySelector(OPENS) !== null) continue;
      stood.leave();
    }
    one.stood = mount(core, app, imported, example);
    one.held = false;
    page.stands = stands(); // The next one's part is looked for in no other example.
  }
  await settle(app.whenStable());

  // An example a service draws stands nowhere: what it drew is read once the service drew it.
  const examples = mounted.map(
    ({ example, stood, held }): ReferenceDrawn =>
      stood === null
        ? { key: example.key, state: 'refused', why: NO_PART }
        : drawnOf(page, example, stood, held),
  );
  const sheets = sheetsOf(app.injector.get(platform.ɵSharedStylesHost), before);
  const walked = mounted.flatMap(({ example, stood, held }, at): Stand[] => {
    const rest = examples[at];
    if (stood === null || 'why' in stood || rest === undefined) return [];
    // A class may take its sheet away with the instance the run mounts anew: it is kept first.
    const again = (): void => {
      sheets.keep();
      stood.again();
    };
    const whole = rest.state === 'drawn' && rest.whole === true;
    const read = (): ReferenceDrawn => drawnOf(page, example, stood, held, whole);
    return [{ host: stood.host, rest, read, again }];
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
    return { examples: withStates(examples, states), ...sheets.read() };
  };
  return { ...walkOf(walked, opens), markup: (one) => markupOf(one), end };
}
