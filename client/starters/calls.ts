// The calls the starter of an Angular package makes to open an example as the package's own code
// opens it: the method the mark names of the marked component (`OPEN_MARK`, given a person's event
// with `EVENT_MARK`), or the method of a service whose stream feeds the marked component
// (`FEED_MARK`), as the compiler wrote them. The framework is the project's own: this file takes
// only types from it.

import type * as Core from '@angular/core';
import { EVENT_MARK, FEED_MARK, OPEN_MARK } from '../../src/checks/domain/kit/original-page.ts';
import { isRecord } from '../../src/shared/values/guards.ts';
import type { Modules } from './angular-mount.ts';
import { eventOn } from './event.ts';

/** A call the run makes to open an example: the instance, its method, and the arguments. */
export type Call = [instance: unknown, method: string, args: unknown[]];

/** Calls the method `method` of `instance` with `args`; false when it has none. */
export function called(instance: unknown, method: string, args: unknown[]): boolean {
  const own: unknown = isRecord(instance) ? instance[method] : undefined;
  if (typeof own !== 'function') return false;
  Reflect.apply(own, instance, args);
  return true;
}

/**
 * The call of the method the mark names on the marked component, given a person's event made on it
 * when it carries `EVENT_MARK`.
 */
export const ownCall = (core: typeof Core, marked: Element): Call => [
  core.getDebugNode(marked)?.componentInstance,
  marked.getAttribute(OPEN_MARK) ?? '',
  marked.hasAttribute(EVENT_MARK) ? [eventOn(marked)] : [],
];

/** What a component marked to be fed carries, as the compiler writes it. */
type Feed = {
  name: string;
  from: string;
  method: string;
  given: 'text' | Record<string, 'text' | 'element'>;
  text: string;
};

/**
 * The call that feeds `marked`: the method its mark names, of the service it takes, given the
 * mark's text, or an object whose members hold that text or `marked` itself.
 */
export function feedOf(core: typeof Core, modules: Modules, marked: Element): Call {
  const feed = JSON.parse(marked.getAttribute(FEED_MARK) ?? '') as Feed;
  const token = modules[feed.from]?.[feed.name] as Core.Type<object>;
  const service: unknown = core.getDebugNode(marked)?.injector.get(token);
  const { given, text } = feed;
  const made =
    given === 'text'
      ? text
      : Object.fromEntries(
          Object.entries(given).map(([member, kind]) => [member, kind === 'text' ? text : marked]),
        );
  return [service, feed.method, [made]];
}
