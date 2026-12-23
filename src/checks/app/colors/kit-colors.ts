// Use case: `kitvas kit colors`. The colours the kit's own styles write, by colour and role, with the
// components whose examples each one reaches; with a theme, the new value of each and what the theme
// leaves on the examples: an old colour still painted, an image, a text of low contrast. A kit that
// sets its colours from JavaScript has none in its styles.

import { join } from 'node:path';
import {
  type ColorSwap,
  type CssColor,
  cssColors,
  requireKit,
  type SwapRole,
  swapOf,
} from '../../../kit/index.ts';
import { catalogDir, KitvasError, type Translate } from '../../../shared/index.ts';
import { componentOf } from '../../domain/kit/compared.ts';
import type { PaintedColor } from '../../ports/inspect.ts';
import type { DrawDeps } from '../draw/draw-examples.ts';
import { builtCatalog, inspectExamples } from '../verify/inspect-examples.ts';

export type KitColorsDeps = DrawDeps & { t: Translate };

export type KitColors = {
  id: string;
  /** The most used first. */
  colors: {
    color: string;
    role: SwapRole;
    /** How often the styles write it. */
    count: number;
    /** The first rules that write it. */
    selectors: string[];
    /** The components one of whose examples has an element of such a rule. */
    components: string[];
    /** The theme's colour, when the theme swaps every use. */
    value?: string;
  }[];
  /** The literals kitvas cannot read as a colour, each once. */
  unread: string[];
  theme?: {
    id: string;
    /** How many of `colors` have no new value. */
    unswapped: number;
    /** The swaps no colour of the styles takes. */
    unused: ColorSwap[];
    /** What still paints a colour the theme swaps. */
    stays: { component: string; color: string; role: SwapRole; element: string }[];
    /** The components that draw an image. */
    images: string[];
    lowContrast: { component: string; element: string; ratio: number; text: string }[];
  };
};

/** The rules a colour names. */
const SELECTORS_SHOWN = 5;

/**
 * `:not(…)`, pseudo-elements and the pseudo-classes of a state, with what stands before them when
 * nothing else of the compound does. Those of the structure (`:root`, `:first-child`, `:is(…)`) and
 * an escaped colon in a class name stay.
 */
const STATES =
  /(^|[\s>+~,(])?(?:(?<!\\):(?:not\((?:[^()]|\([^()]*\))*\)|:[\w-]+(?:\([^()]*\))?|(?!(?:root|host|empty|(?:first|last|only)-(?:child|of-type))(?![\w-]))[\w-]+(?![\w(-])))+/g;

/** The selector of the elements a rule is for, in any state: an example shows them at rest. */
const atRest = (selector: string): string =>
  selector.replace(STATES, (_, before?: string) => (before === undefined ? '' : `${before}*`));

const once = <T>(items: readonly T[]): T[] => [
  ...new Map(items.map((item) => [JSON.stringify(item), item])).values(),
];

/**
 * The colours the theme's plain swaps took away. One the theme gives in the same role is left out,
 * as nobody can tell the new use from the old; where a class gives it, that class is excepted.
 */
function replaced(swaps: readonly ColorSwap[]): PaintedColor[] {
  return swaps.flatMap(({ color, role, at }) => {
    const giving = swaps.filter((swap) => swap.role === role && swap.value === color);
    if (at !== undefined || giving.some((swap) => swap.at === undefined)) return [];
    const except = giving.map((swap) => swap.at).join(', ');
    return [{ color, role, ...(except === '' ? {} : { except }) }];
  });
}

export async function kitColors(
  deps: KitColorsDeps,
  id: string,
  project: string,
  theme?: string,
): Promise<KitColors> {
  const loaded = requireKit(deps.kits, id);
  const themes = loaded.themes.list.map((one) => one.id);
  if (theme !== undefined && !themes.includes(theme)) {
    const known = themes.join(', ') || deps.t('kits.colors.noThemes');
    throw new KitvasError('USAGE', {
      detail: deps.t('kits.colors.themeUnknown', { id, theme, themes: known }),
    });
  }
  const swaps = theme === undefined ? [] : (loaded.swaps[theme] ?? []);

  await builtCatalog(deps, project, id);
  const sheet = join(catalogDir(project, id), 'build', 'css', 'kit.css');
  const found = cssColors(deps.render.fs.readText(sheet) ?? '');
  const unread = once(found.flatMap((one) => (one.color === undefined ? [one.literal] : [])));
  const groups = new Map<string, { color: string; role: SwapRole; uses: CssColor[] }>();
  for (const use of found) {
    const { color, role } = use;
    if (color === undefined) continue;
    const group = groups.get(`${color} ${role}`) ?? { color, role, uses: [] };
    group.uses.push(use);
    groups.set(`${color} ${role}`, group);
  }
  if (groups.size === 0 && theme === undefined) return { id, colors: [], unread };

  const rows = [...groups.values()]
    .sort((one, other) => other.uses.length - one.uses.length)
    .map((group) => ({ ...group, rest: once(group.uses.map((use) => atRest(use.selector))) }));
  const reports = await inspectExamples(deps, project, id, {
    matches: once(rows.flatMap((row) => row.rest)),
    ...(theme === undefined ? {} : { theme, painted: replaced(swaps) }),
  });
  const pages = reports.map(({ key, report }) => ({
    component: componentOf(key),
    matched: new Set(report.matched),
    report,
  }));

  const colors = rows.map(({ color, role, uses, rest }): KitColors['colors'][number] => {
    const taken = uses.map((use) => swapOf(use, swaps));
    const swap = taken.includes(undefined)
      ? undefined
      : (taken.find((one) => one?.at === undefined) ?? taken[0]);
    return {
      color,
      role,
      count: uses.length,
      selectors: once(uses.map((use) => use.selector)).slice(0, SELECTORS_SHOWN),
      components: once(
        pages
          .filter(({ matched }) => rest.some((selector) => matched.has(selector)))
          .map(({ component }) => component),
      ),
      ...(swap === undefined ? {} : { value: swap.value }),
    };
  });
  if (theme === undefined) return { id, colors, unread };

  const used = new Set(found.map((use) => swapOf(use, swaps)));
  return {
    id,
    colors,
    unread,
    theme: {
      id: theme,
      unswapped: colors.filter((one) => one.value === undefined).length,
      unused: swaps.filter((swap) => !used.has(swap)),
      stays: once(
        pages.flatMap(({ component, report }) =>
          report.stays.map((stay) => ({ component, ...stay })),
        ),
      ),
      images: once(
        pages.filter(({ report }) => report.images > 0).map(({ component }) => component),
      ),
      lowContrast: once(
        pages.flatMap(({ component, report }) =>
          report.lowContrast.map((text) => ({ component, ...text })),
        ),
      ),
    },
  };
}
