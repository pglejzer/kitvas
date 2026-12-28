// The page provider the trial of `kit compile` keeps: the first of the compiler's candidates under
// which the most of a sample of the examples draws, or reads the fewest names nothing sets.

import {
  type Described,
  type DescribedProvider,
  type Drawing,
  familyOf,
  landed,
  providerSample,
} from '../../compile/index.ts';
import { exampleKey } from '../domain/contract.ts';
import type { DrawnExample } from '../ports/draw.ts';

/** Component `name` drew in `one`: shown, clean, and it landed. */
const drew = (one: Drawing, name: string): boolean => one.shown && one.clean && landed(one, name);

/** Each example's drawing by its key. */
const byKey = (drawn: DrawnExample[]): Map<string, DrawnExample> =>
  new Map(drawn.map((one) => [one.key, one]));

/**
 * The provider for the components `names`, whose compiled examples drew `drawn`; undefined when none
 * helps. It is judged on the components outside its family that failed, or that draw and read custom
 * properties nothing sets (`unresolved`). `drawUnder` draws the examples of `keys` in a candidate.
 */
export async function keptProvider(
  described: Described,
  names: string[],
  drawn: DrawnExample[],
  drawUnder: (candidate: DescribedProvider, keys: string[]) => Promise<DrawnExample[]>,
): Promise<DescribedProvider | undefined> {
  const found = byKey(drawn);
  const first = (name: string): DrawnExample | undefined => found.get(exampleKey(name, 0));
  const shown = names.flatMap((name) => {
    const one = first(name);
    return one !== undefined && drew(one, name) ? [one] : [];
  });
  const pool = names.filter((name) => {
    const one = first(name);
    return one === undefined || !drew(one, name) || one.unresolved > 0;
  });
  let kept: DescribedProvider | undefined;
  let best: { total: number; count: number; light: number } | undefined;
  for (const candidate of described.providers) {
    const sample = providerSample(candidate, pool);
    if (sample.length === 0) continue;
    // One not named for a provider is a candidate only while none named for one is kept (the
    // name is the package's own statement that it gives context), and then when its clean
    // drawing gives a context that examples of at least two families miss (one family's need is
    // met by its own wrapper), or when its own example, its own mark landed, reads at most half
    // the unset names most examples do (it sets them); a count read with no marked element says
    // nothing.
    const name = candidate.import.name;
    if (!name.endsWith('Provider')) {
      if (kept?.import.name.endsWith('Provider')) continue;
      const home = first(name);
      const homeDrew = home !== undefined && drew(home, name);
      const gives = homeDrew ? (home.provides[name] ?? []) : [];
      const needing = sample.filter((one) => first(one)?.missing.some((id) => gives.includes(id)));
      const lighter =
        homeDrew &&
        name in home.tags &&
        shown.filter((one) => one.unresolved > 0 && one.unresolved >= home.unresolved * 2).length *
          2 >
          shown.length;
      if (new Set(needing.map((one) => familyOf(one, names))).size < 2 && !lighter) continue;
    }
    const keys = sample.map((one) => exampleKey(one, 0));
    const under = byKey(await drawUnder(candidate, keys));
    // `count`: examples that drew now, their component landed (a provider that drops its
    // children shows the page and scores nothing). `fixed`: of those, the ones that failed
    // before. `before` and `total`: the unset names of the sampled examples that drew before,
    // and now. A provider must show its children: an example that drew before and does not
    // now stopped drawing (`regressed`).
    let count = 0;
    let fixed = 0;
    let before = 0;
    let total = 0;
    let light = 0;
    let regressed = false;
    for (const one of sample) {
      const was = first(one);
      const now = under.get(exampleKey(one, 0));
      const draws = now !== undefined && drew(now, one);
      if (draws) count += 1;
      if (was !== undefined && drew(was, one)) {
        before += was.unresolved;
        if (now !== undefined && draws) {
          total += now.unresolved;
          light += now.lightness;
        } else regressed = true;
      } else if (draws) {
        fixed += 1;
      }
    }
    // A theme sets most of the names the page reads unset: the total falls to at most half.
    if (regressed || (fixed === 0 && (total >= before || total * 2 > before))) continue;
    if (
      best === undefined ||
      total < best.total ||
      (total === best.total && (count > best.count || (count === best.count && light > best.light)))
    ) {
      best = { total, count, light };
      kept = candidate;
    }
  }
  return kept;
}
