// The tidy rounds of the trial, after the end rounds: a component whose kept example stands in a
// component of another family (it gave a context first, in kit order) is drawn in plainer places, one
// that has several flags on, or whose wrapper has, is drawn with one of them, and the first variant
// that draws takes the place of that example.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { wrapped } from './chains.ts';
import { elementOf, tagOf } from './elements.ts';
import { propStates } from './enum-values.ts';
import { familyOf, levelOf, nameChain, otherParents, pluralTwin } from './family.ts';
import { missedBy } from './first-phase.ts';
import { rewritten } from './holder.ts';
import { type Round, roundOf, type Trial, type Tried, type Variant } from './trial.ts';
import { writes } from './variants.ts';

/** The most variants of one component a tidy round draws: the ones after them are never drawn. */
const MOST = 40;

/** The family of `name`, a `<P>Root` in the one of its `P`. */
const homeOf = (name: string, names: string[]): string => familyOf(levelOf(name, names), names);

/** The components of `chain` that are of another family than `name`: no provider, and nothing `name` may be a part of. */
function strangersIn(chain: string[], name: string, names: string[]): string[] {
  const own = [...otherParents(name, names), pluralTwin(name, names)];
  const home = homeOf(name, names);
  return chain.filter(
    (w) => !w.endsWith('Provider') && !own.includes(w) && homeOf(w, names) !== home,
  );
}

/** The optional booleans of `c` its first element in `code` writes. */
function flagsOn(c: DescribedComponent, code: string): string[] {
  const tag = tagOf(c.name, code);
  return c.props
    .filter((p) => p.type === 'boolean' && p.required !== true && writes(tag, p.name))
    .map((p) => p.name);
}

/** The kept example of `c` with each flag alone of those its own element has on, when it has several. */
function ownFlags(c: DescribedComponent, kept: Tried): Variant[] {
  const { code } = kept.example;
  const tag = tagOf(c.name, code);
  const on = flagsOn(c, code).filter((name) => !tag.includes(` ${name}=`));
  if (on.length < 2) return [];
  return on.map((flag) => {
    const others = on.filter((name) => name !== flag).join('|');
    const own = tag.replace(new RegExp(` (?:${others})(?=[\\s>/])`, 'g'), '');
    return rewritten(kept, { ...kept.example, code: code.replace(tag, () => own) });
  });
}

/** The kept example with each wrapper that has two or more flags on written as described, in each single state. */
const withOneFlag = (components: DescribedComponent[], kept: Tried): Variant[] =>
  components.flatMap((w) => {
    const { opening } = w;
    const { code } = kept.example;
    if (!kept.chain.includes(w.name) || opening === null || flagsOn(w, code).length < 2) return [];
    const plain = code.replace(tagOf(w.name, code), () => opening);
    return propStates(w, { ...kept.example, code: plain }).map((one) => rewritten(kept, one));
  });

/** The component's own element as its kept example writes it, with the imports that element names. */
function ownPart(name: string, { title, code, imports }: DescribedExample): DescribedExample {
  const own = elementOf(name, code);
  return {
    title,
    code: own,
    imports: imports.filter((one) => new RegExp(`\\b${one}\\b`).test(own)),
  };
}

/**
 * The plainer places of `c`, kept as `kept` in `strangers`, best first: `held`, its own element, in its
 * nearest name parent as that one is kept; alone in each single state of `c`; in each component that
 * provides a context `c` missed, written plain, a stranger only with fewer flags on: those of its own
 * family, then those that are no part of another component, then the parts of other families, in each
 * the one that provides the fewest first. One whose chain holds its own family too goes into that
 * family's components only. Both kinds of holder stand plain, then in each single state of the
 * innermost wrapper that has any. The list ends before the kept example: what follows is no better.
 */
function placesOf(
  components: DescribedComponent[],
  round: Round,
  c: DescribedComponent,
  held: DescribedExample,
  kept: Tried,
  strangers: string[],
): Variant[] {
  const { names, chosen, providing } = round;
  const tidyOf = (name: string): Tried | undefined => {
    const drew = chosen.get(name);
    return drew && strangersIn(drew.chain, name, names).length === 0 ? drew : undefined;
  };
  /** The named components, each opening as its own kept example writes it when that one is tidy. */
  const asKept = (chain: string[]): DescribedComponent[] =>
    round.of(chain).flatMap((w) => {
      const drew = tidyOf(w.name);
      if (drew === undefined || w.opening === null) {
        return components.filter((c) => c.name === w.name);
      }
      const tag = tagOf(w.name, drew.example.code);
      return [{ ...w, opening: tag.replace(/\s*\/>$/, () => '>') }];
    });
  /** What stands around the holder `name`: its own kept chain when that is tidy, else its name chain. */
  const around = (name: string): DescribedComponent[] =>
    asKept((tidyOf(name)?.chain ?? nameChain(name, names)).filter((n) => n !== c.name));
  const inside = (chain: DescribedComponent[]): Variant[] => {
    const plain = wrapped(chain, held);
    const states = [...chain]
      .reverse()
      .map((w) => propStates(w, plain.example))
      .find((all) => all.length > 0);
    return [plain, ...(states ?? []).map((example) => ({ example, chain: plain.chain }))];
  };
  const parent = nameChain(c.name, names).at(-1);
  const missed = new Set((round.trial.get(c.name) ?? []).flatMap((t) => missedBy(round, c, t)));
  const gives = new Set([...missed].flatMap((id) => providing.get(id) ?? []));
  const contexts = (name: string): number =>
    [...providing.values()].filter((all) => all.includes(name)).length;
  /** 0 for one of the family of `c`, 1 for one that is no part of another, 2 for a part of another family. */
  const distance = (name: string): number => {
    const home = homeOf(name, names);
    if (home === homeOf(c.name, names)) return 0;
    return home === levelOf(name, names) ? 1 : 2;
  };
  const atHome = kept.chain.some((name) => distance(name) === 0);
  const holders = components
    .filter((h) => gives.has(h.name) && h.opening !== null && !held.imports.includes(h.name))
    .filter((h) => !atHome || distance(h.name) === 0)
    .sort((a, b) => distance(a.name) - distance(b.name) || contexts(a.name) - contexts(b.name));
  const { code } = kept.example;
  const places = [
    ...(parent === undefined ? [] : inside([...around(parent), ...asKept([parent])])),
    ...propStates(c, held).map((example) => ({ example, chain: [] })),
    ...holders.flatMap((h) =>
      inside([...around(h.name), h]).filter(
        ({ example }) =>
          !strangers.includes(h.name) ||
          example.code === code ||
          flagsOn(h, example.code).length < flagsOn(h, code).length,
      ),
    ),
  ];
  const at = places.findIndex((one) => one.example.code === code);
  return at < 0 ? places : places.slice(0, at);
}

/**
 * The variants of one tidy round, at most `MOST` for a component: `placesOf` for one kept in a
 * component of another family, `ownFlags` and `withOneFlag` for any other. Empty when there is none.
 * One that failed before is not drawn again: every variant tried before the kept one did. Not covered: a component whose own element the kept example does not
 * write, one held by a component that draws only in that example (it would be left with none), a
 * place that needs two states at once, and a component that needs two of its flags.
 */
export function tidyRound(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Variant[]> {
  const round = roundOf(components, trial, unmarked);
  const { chosen, names } = round;
  const tidier = new Map<string, Variant[]>();
  for (const c of components) {
    const kept = chosen.get(c.name);
    if (kept === undefined) continue;
    const strangers = strangersIn(kept.chain, c.name, names);
    const held = ownPart(c.name, kept.example);
    if (held.code === '') continue;
    if (!strangers.every((name) => chosen.has(name))) continue;
    const tried = trial.get(c.name) ?? [];
    const failed = new Set(tried.slice(0, tried.indexOf(kept)).map((t) => t.example.code));
    const places =
      strangers.length === 0
        ? [...ownFlags(c, kept), ...withOneFlag(components, kept)]
        : placesOf(components, round, c, held, kept, strangers);
    const variants = [...new Map(places.map((one) => [one.example.code, one])).values()]
      .slice(0, MOST)
      .filter((one) => !failed.has(one.example.code));
    if (variants.length > 0) tidier.set(c.name, variants);
  }
  return tidier;
}

/** Puts what `round` just drew before what each component tried earlier: the first variant that drew is the one kept. */
export function putFirst(trial: Trial, round: Map<string, Variant[]>): void {
  for (const [name, variants] of round) {
    const tried = trial.get(name) ?? [];
    tried.unshift(...tried.splice(-variants.length));
  }
}
