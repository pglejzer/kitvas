// The base a kit read from types takes from the project's root file: the source's providers around
// the application, the style sheets the root imports, and the Tailwind entry.

import { packageOf } from '../sources.ts';
import type { RootFacts } from './root-facts.ts';

type Binding = { from: string; name: string };

export type RootProvider = {
  import: Binding;
  props: Record<string, string>;
  bindings: Record<string, Binding>;
};

export type RootBase = {
  providers: RootProvider[];
  imports: string[];
  tailwind: { entry: string } | undefined;
  /** The props of a kept provider that hold no string or imported name, and an entry not found. */
  open: string[];
};

export type RootBaseInput = {
  facts: RootFacts | undefined;
  source: { type: 'npm'; package: string } | { type: 'repo'; path: string };
  /** The packages whose style sheets a root may import: the kit's and the project's. */
  packages: readonly string[];
  /** Those of the root's sheets that are files of the project and dress what the source draws. */
  own: readonly string[];
  /**
   * The project's style files Tailwind builds, of the root or else under `src/`; undefined when the
   * source is not styled with the project's Tailwind.
   */
  tailwind: readonly string[] | undefined;
};

const TAILWIND_OPEN = 'styles.tailwind.entry';

export function rootBase({ facts, source, packages, own, tailwind }: RootBaseInput): RootBase {
  const base = source.type === 'npm' ? source.package : source.path;
  const open: string[] = [];
  const providers = (facts?.elements ?? [])
    .filter(({ from }) => from === base || from.startsWith(`${base}/`))
    .map(({ name, from, props }): RootProvider => {
      const provider: RootProvider = { import: { from, name }, props: {}, bindings: {} };
      for (const { name: prop, value } of props) {
        if ('text' in value) provider.props[prop] = value.text;
        else if ('from' in value) provider.bindings[prop] = { from: value.from, name: value.name };
        else open.push(`${name}.${prop}`);
      }
      return provider;
    });
  const known = new Set(packages);
  const imports = (facts?.styles ?? []).filter(
    (style) =>
      known.has(packageOf(style)) || (own.includes(style) && !(tailwind ?? []).includes(style)),
  );
  const [entry, ...more] = tailwind ?? [];
  const found = entry !== undefined && more.length === 0;
  if (tailwind !== undefined && !found) open.push(TAILWIND_OPEN);
  return { providers, imports, tailwind: found ? { entry } : undefined, open };
}
