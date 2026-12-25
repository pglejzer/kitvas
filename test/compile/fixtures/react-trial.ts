// Builders of the trial's components and drawings, and a player of its rounds, for the React
// trial's tests. Every name in them is invented.

import assert from 'node:assert/strict';
import type {
  DescribedComponent,
  DescribedExample,
} from '../../../src/compile/domain/described.ts';
import type {
  Drawing,
  Trial,
  Variant,
} from '../../../src/compile/domain/front/react/trial/trial.ts';
import { firstRound, nextRound } from '../../../src/compile/domain/front/react/trial/trial.ts';
import { inWords } from '../../../src/compile/domain/front/react/words.ts';

export const ex = (code: string, imports: string[], title = 'Default'): DescribedExample => ({
  title,
  code,
  imports,
});

/** A component with its words inside, an opening and a bare form; `over` changes any field. */
export function unit(name: string, over: Partial<DescribedComponent> = {}): DescribedComponent {
  const alone = ex(`<${name}>${inWords(name)}</${name}>`, [name]);
  return {
    name,
    import: { from: 'shapes-kit', name },
    description: '',
    deprecated: false,
    host: { tags: [], role: null },
    controls: [],
    props: [],
    pairs: [],
    parts: [],
    styling: [],
    example: alone,
    opening: `<${name}>`,
    alone,
    bare: ex(`<${name} />`, [name]),
    full: null,
    fullOpening: null,
    last: [],
    open: [],
    ...over,
  };
}

/** A drawing that threw and read nothing missing; `over` changes any field. */
export const drawing = (over: Partial<Drawing> = {}): Drawing => ({
  shown: false,
  clean: false,
  errors: [],
  tags: {},
  classed: [],
  missing: [],
  misses: {},
  provides: {},
  through: {},
  inner: {},
  // A mark given has a box, unless `drawn` says otherwise.
  drawn: Object.keys(over.tags ?? {}),
  rendered: {},
  effects: {},
  silent: [],
  blank: [],
  roles: {},
  hosts: {},
  expands: false,
  content: false,
  text: '',
  ...over,
});
export const THREW: Drawing = drawing();
/** Shown and clean: `drawn` lands every name its example imports, as no tag or class is given. */
export const CLEAN: Drawing = drawing({ shown: true, clean: true });
/** Tags that say no mark landed: `drawn` leaves a drawing with them as it is. */
export const NO_MARKS: Record<string, string> = {};
/** Shown and clean, and nothing of the example on the page: no mark, no class, no content. */
export const EMPTY: Drawing = drawing({ shown: true, clean: true, tags: NO_MARKS });

/** The element-child example of a component with a plain opening: a button holding its name in words. */
export const withButton = (name: string, opening = `<${name}>`): string =>
  `${opening}<button type="button">${inWords(name)}</button></${name}>`;

export type Draw = (name: string, variant: Variant) => Drawing;

/**
 * What `draw` drew of `variant` of `name`: one shown and clean that gives no tag and no class lands
 * every name its example imports, by class, so a test that only says "it drew" keeps its meaning; tags
 * given (`NO_MARKS` too) or classes given stay as they are. `name` itself missed what is `missing`,
 * unless `misses` says who did: each name there was mounted, with nothing in layout unless `rendered`
 * says otherwise.
 */
function landing(name: string, variant: Variant, drew: Drawing): Drawing {
  const named =
    drew.tags === NO_MARKS || Object.keys(drew.tags).length > 0 || drew.classed.length > 0;
  const readers = Object.keys(drew.misses);
  const read = {
    ...drew,
    misses: readers.length > 0 ? drew.misses : { [name]: drew.missing },
    rendered: { ...Object.fromEntries(readers.map((one) => [one, ''])), ...drew.rendered },
  };
  return drew.shown && drew.clean && !named
    ? { ...read, classed: [...variant.example.imports] }
    : read;
}

/** The trial with `round` drawn by `draw`, appended to what each component drew before. */
export function drawn(trial: Trial, round: Map<string, Variant[]>, draw: Draw): Trial {
  const next: Trial = new Map([...trial].map(([name, tried]) => [name, [...tried]]));
  for (const [name, variants] of round) {
    const tried = variants.map((variant) => ({
      ...variant,
      drawing: landing(name, variant, draw(name, variant)),
    }));
    next.set(name, [...(next.get(name) ?? []), ...tried]);
  }
  return next;
}

/** Draws round after round with `draw` until the trial ends, with the rounds after round 0; fails past twenty rounds. */
export function played(
  components: DescribedComponent[],
  draw: Draw,
): { trial: Trial; rounds: Map<string, Variant[]>[] } {
  let trial = drawn(new Map(), firstRound(components), draw);
  const rounds: Map<string, Variant[]>[] = [];
  for (let i = 0; i < 20; i++) {
    const next = nextRound(components, trial, new Set());
    if (next.size === 0) return { trial, rounds };
    rounds.push(next);
    trial = drawn(trial, next, draw);
  }
  assert.fail('the trial did not end in twenty rounds');
}

export const untilDone = (components: DescribedComponent[], draw: Draw): Trial =>
  played(components, draw).trial;

/** What `name` is given after round 0, in the order tried, the trial drawn until done. */
export const triedOf = (components: DescribedComponent[], draw: Draw, name: string): Variant[] =>
  played(components, draw).rounds.flatMap((round) => round.get(name) ?? []);

/** How many variants `name` is given in each round after round 0, the trial drawn until done. */
export const perRound = (components: DescribedComponent[], draw: Draw, name: string): number[] =>
  played(components, draw).rounds.map((round) => round.get(name)?.length ?? 0);
