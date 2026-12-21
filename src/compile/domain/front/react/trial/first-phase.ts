// Phase one of the trial: a component's own variants, then inside what provides a context it missed
// or what its error names, inside and beside each sibling that drew, and in the place of its item.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { inWords } from '../words.ts';
import {
  htmlChain,
  outOfChain,
  outsideInteractive,
  wrapped,
  wrappedIn,
  wrappersOf,
} from './chains.ts';
import { nameChain, pluralTwin } from './family.ts';
import { PARENT_TAGS } from './html-content.ts';
import type { Phase, Round, Tried, Variant } from './trial.ts';
import { withAttrs, withButton, withOwnFlags, withStrings } from './variants.ts';

/** The words of a name in any order, as one text. */
const wordsOf = (name: string): string => inWords(name).toLowerCase().split(' ').sort().join(' ');

/** The kit names that errors name: a capitalised name of the same words, in any order. */
function namedIn(errors: string[], names: string[]): string[] {
  const said = new Set((errors.join('\n').match(/\b[A-Z]\w*/g) ?? []).map(wordsOf));
  return names.filter((name) => said.has(wordsOf(name)));
}

/**
 * A variant inside each component that provides a context it missed: the last one of a variant that
 * did not show (the read that threw), each one of a variant that showed (read with its default).
 * Never one its code already holds (its imports name the chain's wrappers too), and none of a context
 * its chain already holds a provider of: the nearest provider wins. In its name chain, or alone, it is
 * tried inside each component its errors name too, and each holder stands at every depth of the chain,
 * outermost first, then innermost with its optional booleans on. Deeper in, only one that threw goes
 * on, innermost: a level above that misses a second context is not covered.
 */
function inHolders(round: Round, c: DescribedComponent, t: Tried): Variant[] {
  const { chosen, names, of, providing, tags } = round;
  const { tag, family } = round.shapeOf(c);
  const { shown, missing, errors } = t.drawing;
  const inside = outOfChain(of(t.chain), t.example);
  const placed = t.chain.every((n) => family.some((f) => f.name === n));
  if (inside === undefined || (shown && !placed)) return [];
  const providers = (shown ? missing : missing.slice(-1)).flatMap((id) => {
    const all = providing.get(id) ?? [];
    return t.chain.some((n) => all.includes(n)) ? [] : all;
  });
  const named = placed ? namedIn(errors, names) : [];
  const holders = of([...new Set([...providers, ...named])]).filter(
    (h) => !inside.imports.includes(h.name),
  );
  const at = (holder: DescribedComponent, depth: number): Variant => {
    const around = (chosen.get(holder.name)?.chain ?? []).filter((n) => !t.chain.includes(n));
    const outer = of([...t.chain.slice(0, depth), ...around]);
    const chain = [...outer, holder, ...of(t.chain.slice(depth))];
    return wrapped(outsideInteractive(chain, tag, tags), inside);
  };
  const innermost = t.chain.length;
  if (!placed) return holders.map((h) => at(h, innermost));
  return [
    ...holders.flatMap((h) => [...t.chain.keys(), innermost].map((depth) => at(h, depth))),
    ...holders.map((h) => at(withOwnFlags(h), innermost)),
  ];
}

/** `code` with the one id every example writes on the first element of `c`, when `c` takes an id and `code` writes none. */
const withId = (c: DescribedComponent, code: string): string =>
  c.props.some((p) => p.name === 'id') && !code.includes(' id=')
    ? withAttrs(c.name, code, ' id="id"')
    : code;

/**
 * `held` in its name chain right after what each other component drew there, both with one id: a
 * part may show only beside the one that names it.
 */
function beside(round: Round, c: DescribedComponent, held: DescribedExample): Variant[] {
  const { kit, chosen } = round;
  const { family } = round.shapeOf(c);
  const around = wrappersOf(family).map((w) => w.name);
  if (around.length === 0) return [];
  return kit.flatMap((m) => {
    const drew = chosen.get(m.name);
    if (drew === undefined || drew.chain.includes(c.name)) return [];
    const inside = around.every((n, i) => drew.chain[i] === n)
      ? outOfChain(family, drew.example)
      : undefined;
    if (inside === undefined) return [];
    const code = `${withId(m, inside.code)}${withId(c, held.code)}`;
    return [wrapped(family, { ...inside, code, imports: [...inside.imports, ...held.imports] })];
  });
}

/** `held`, which holds another component's example (its item), in the place of the first such item in each chosen example that holds one. */
function asGroup(round: Round, c: DescribedComponent, held: DescribedExample): Variant[] {
  const { kit, chosen } = round;
  return kit.flatMap((item) => {
    const code = item.alone?.code;
    if (item.name === c.name || code === undefined || !held.code.includes(code)) return [];
    return kit.flatMap((h) => {
      const drew = chosen.get(h.name);
      if (h.name === item.name || drew === undefined || !drew.example.code.includes(code))
        return [];
      if (drew.example.imports.includes(c.name)) return [];
      const example = {
        ...drew.example,
        code: drew.example.code.replace(code, () => held.code),
        imports: [...new Set([...drew.example.imports, ...held.imports])],
      };
      return [{ example, chain: [...drew.chain, h.name] }];
    });
  });
}

/** Phase one: its own variants, then the ones that need what other components drew. */
export function firstPhase(round: Round, c: DescribedComponent, tried: Tried[]): Phase {
  const { kit, names, of, parents, chosen, tags, inner } = round;
  const { tag, held, family } = round.shapeOf(c);
  const button = withButton(c);
  const own: Variant[] = [];
  if (c.alone !== null) own.push({ example: c.alone, chain: [] });
  if (c.bare !== null) own.push({ example: c.bare, chain: [] });
  if (button !== null) own.push({ example: button, chain: [] });
  if (held !== null) {
    // The HTML chain, for an element that stands only in certain others.
    const table =
      tag === undefined || PARENT_TAGS[tag] === undefined
        ? undefined
        : htmlChain(c.name, tag, kit, tags, inner, false);
    if (table !== undefined) own.push(wrappedIn(table, held));
    own.push(wrapped(family, held));
  }
  if (button !== null) own.push(wrapped(family, button));
  if (c.alone !== null) {
    const strings = withStrings(c, c.alone);
    own.push({ example: strings, chain: [] }, wrapped(family, strings));
  }
  // In the plural of its name, as a part stands in its list.
  const twin = pluralTwin(c.name, names);
  if (held !== null && twin !== undefined) {
    own.push(wrapped(of([...nameChain(twin, names), twin]), held));
  }
  // One that showed reads the same contexts whatever it holds: the first of each chain says it all.
  const chains = new Set<string>();
  const missed = tried.filter((t) => {
    const chain = t.chain.join();
    if (!t.drawing.shown) return true;
    if (chains.has(chain)) return false;
    chains.add(chain);
    return true;
  });
  const rest = missed.flatMap((t) => inHolders(round, c, t));
  if (held === null) return { own, rest };
  const parent = parents.get(c.name);
  // Inside each sibling that drew, in the name chain, a level the sibling drew in written once.
  const siblings = kit.flatMap((s) => {
    const drew = chosen.get(s.name);
    if (parent === undefined || parents.get(s.name) !== parent) return [];
    if (s.name === c.name || drew === undefined) return [];
    const outer = family.filter((f) => !drew.chain.includes(f.name));
    const chain = outsideInteractive([...outer, ...of(drew.chain), s], tag, tags);
    return [wrapped(chain, held)];
  });
  rest.push(...siblings, ...beside(round, c, held), ...asGroup(round, c, held));
  return { own, rest };
}
