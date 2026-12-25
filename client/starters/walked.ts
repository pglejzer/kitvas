// What a starter hands the run's walk (ADR 0129): which of the examples that stand at rest may be
// walked, each example it opens as one to walk once open, where each one's controls are, how its
// markup is read again while it is walked, and the states the walk kept, put on the run's answer.

import {
  EXAMPLE_MARK,
  FEED_MARK,
  OPEN_MARK,
  OPENED_MARK,
  PRESS_MARK,
  SCOPE_MARK,
} from '../../src/checks/domain/kit/original-page.ts';
import type {
  ReferenceDrawn,
  ReferenceState,
  Started,
} from '../../src/kit/ports/package-reference.ts';

/**
 * An example that stands in the page: its host, what it drew at rest, what it draws now, and how it
 * is mounted anew as it stood at rest.
 */
export type Stand = { host: Element; rest: ReferenceDrawn; read(): ReferenceDrawn; again(): void };

/**
 * An example the starter opened: what opening drew, each element of it carrying the example's key
 * (`OPENED_MARK`), and what it draws now.
 */
export type Opened = Pick<Stand, 'rest' | 'read'>;

/**
 * The elements an example's markup is read from, as a selector: all the run stood for one held
 * whole, else its marked root. Undefined for one that is not walked at rest: one that drew nothing
 * at rest, one that stands to be opened (its original is what opening draws, not what stands here:
 * it is walked once open), and a part with no root of its own.
 */
function withinOf({ host, rest }: Stand): string | undefined {
  if (rest.state !== 'drawn') return undefined;
  if (host.querySelector(`[${OPEN_MARK}], [${PRESS_MARK}], [${FEED_MARK}]`) !== null)
    return undefined;
  const own = `[${EXAMPLE_MARK}="${rest.key}"]`;
  if (rest.whole) return `${own} > *`;
  return host.querySelector(`[${SCOPE_MARK}]`) === null ? undefined : `${own} [${SCOPE_MARK}]`;
}

/**
 * The examples of `stands` the run may walk at rest, each example `opens` opens as one to walk
 * (`opens` answers undefined once none is left), each one's markup as it is now and as its
 * original holds it, and each that stands at rest mounted anew (one opened is not opened again).
 */
export function walkOf(
  stands: Stand[],
  opens: () => Promise<Opened | undefined>,
): Omit<Started, 'markup' | 'end'> {
  const walked = new Map<string, Opened>();
  const walk: Started['walk'] = [];
  for (const stand of stands) {
    const within = withinOf(stand);
    if (within === undefined) continue;
    walked.set(stand.rest.key, stand);
    walk.push({ key: stand.rest.key, within });
  }
  return {
    walk,
    async open() {
      const opened = await opens();
      if (opened === undefined) return null;
      const { key } = opened.rest;
      if (opened.rest.state !== 'drawn') return { key };
      walked.set(key, opened);
      return { key, within: `[${OPENED_MARK}="${key}"]` };
    },
    again(key) {
      stands.find((one) => one.rest.key === key)?.again();
    },
    read(key) {
      const now = walked.get(key)?.read();
      return now?.state === 'drawn' ? now.html : '';
    },
    original(key) {
      const rest = walked.get(key)?.rest;
      return rest?.state === 'drawn' ? rest.html : '';
    },
  };
}

/** The answers with the states the walk kept of each: an example it did not finish has none. */
export const withStates = (
  examples: ReferenceDrawn[],
  states: Record<string, ReferenceState[]>,
): ReferenceDrawn[] =>
  examples.map((each) => {
    const kept = states[each.key];
    return each.state === 'drawn' && kept !== undefined ? { ...each, states: kept } : each;
  });
