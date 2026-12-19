// Families by name: a part's parent and the chain of parents a part stands in.

/** The proper prefixes of `name` that a capital letter follows, longest first. */
function prefixes(name: string): string[] {
  const found: string[] = [];
  for (let i = name.length - 1; i > 0; i--) {
    const c = name.charAt(i);
    if (c >= 'A' && c <= 'Z') found.push(name.slice(0, i));
  }
  return found;
}

/**
 * The parent of `name`: none for a provider; else the longest other name that is such a prefix;
 * else the longest `<P>Root` other than `name` where `P` is such a prefix.
 */
export function nameParent(name: string, names: readonly string[]): string | undefined {
  if (name.endsWith('Provider')) return undefined;
  const own = prefixes(name);
  return (
    own.find((prefix) => names.includes(prefix)) ??
    own.map((prefix) => `${prefix}Root`).find((root) => root !== name && names.includes(root))
  );
}

/** The parents of `name`, outermost first, after the outermost one's `<R>Provider` when it exists (`name`'s own when it has no parent). */
export function nameChain(name: string, names: readonly string[]): string[] {
  const chain: string[] = [];
  for (
    let parent = nameParent(name, names);
    parent !== undefined;
    parent = nameParent(parent, names)
  ) {
    chain.unshift(parent);
  }
  const provider = `${chain[0] ?? name}Provider`;
  return names.includes(provider) ? [provider, ...chain] : chain;
}
