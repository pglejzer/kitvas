// The base a kit read from types takes from the project's root file: the source's providers around
// the application, the style sheets the root imports, and the Tailwind entry.

import { packageOf } from '../sources.ts';
import type { RootElement, RootFacts } from './root-facts.ts';

type Binding = { from: string; name: string };

export type RootProvider = {
  import: Binding;
  props: Record<string, string>;
  bindings: Record<string, Binding>;
};

/** A provider of the root file, and the props of it that hold no string or imported name. */
export type RootAround = { provider: RootProvider; open: string[] };

export type RootBase = {
  /** The source's own. */
  providers: RootProvider[];
  /** Those and the ones of `packages`, as the root nests them: the trial tells which the examples need. */
  around: RootAround[];
  imports: string[];
  tailwind: { entry: string } | undefined;
  /** The props of a kept provider that hold no string or imported name, and an entry not found. */
  open: string[];
};

export type RootBaseInput = {
  facts: RootFacts | undefined;
  source: { type: 'npm'; package: string } | { type: 'repo'; path: string };
  /** The packages a root may take style sheets and providers from: the kit's and the project's. */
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

/** An element of the root as kit.json holds a provider. */
function aroundOf({ name, from, props }: RootElement): RootAround {
  const provider: RootProvider = { import: { from, name }, props: {}, bindings: {} };
  const open: string[] = [];
  for (const { name: prop, value } of props) {
    if ('text' in value) provider.props[prop] = value.text;
    else if ('from' in value) provider.bindings[prop] = { from: value.from, name: value.name };
    else open.push(`${name}.${prop}`);
  }
  return { provider, open };
}

type Read = Pick<RootBaseInput, 'facts' | 'source' | 'packages'>;

/** Whether an import is of the source itself. */
function isOwn(source: RootBaseInput['source'], from: string): boolean {
  const base = source.type === 'npm' ? source.package : source.path;
  return from === base || from.startsWith(`${base}/`);
}

/** The root's providers of the source and of `packages`, outermost first. */
export const rootAround = ({ facts, source, packages }: Read): RootAround[] =>
  (facts?.elements ?? [])
    .filter(({ from }) => isOwn(source, from) || packages.includes(packageOf(from)))
    .map(aroundOf);

export function rootBase({ facts, source, packages, own, tailwind }: RootBaseInput): RootBase {
  const around = rootAround({ facts, source, packages });
  const mine = around.filter((one) => isOwn(source, one.provider.import.from));
  const open = mine.flatMap((one) => one.open);
  const known = new Set(packages);
  const imports = (facts?.styles ?? []).filter(
    (style) =>
      known.has(packageOf(style)) || (own.includes(style) && !(tailwind ?? []).includes(style)),
  );
  const [entry, ...more] = tailwind ?? [];
  const found = entry !== undefined && more.length === 0;
  if (tailwind !== undefined && !found) open.push(TAILWIND_OPEN);
  return {
    providers: mine.map((one) => one.provider),
    around,
    imports,
    tailwind: found ? { entry } : undefined,
    open,
  };
}
