// The project's colour swaps: `colors.<theme>.json` in the kit's additions folder gives the colours
// of the design system's own styles new values in a theme the project designs. Pure. A swapped
// colour is a variable in the kit's CSS (`swap-css.ts`), and the token sheet sets it per theme.

import { z } from '../../../shared/index.ts';
import type { KitIssue } from '../issues.ts';
import type { KitThemes } from '../themes.ts';
import { colorKey, type SwapRole } from './css-colors.ts';

export type ColorSwap = {
  /** The colour as the styles have it: `#rrggbb` or `#rrggbbaa`. */
  color: string;
  role: SwapRole;
  /** One class: the swap is for the rules whose selector names it, where it wins over a plain one. */
  at?: string;
  /** The theme's colour, in the same form as `color`. */
  value: string;
};

/** The swaps by theme id. */
export type ThemeSwaps = Readonly<Record<string, readonly ColorSwap[]>>;

const COLORS_FILE = /^colors\.(.+)\.json$/;
const ROLE = /^(?:ground|text|line|shadow|--[\w-]+)$/;
const CLASS = /^\.[A-Za-z_-][\w-]*$/;

const ColorsSchema = z.strictObject({
  schemaVersion: z.literal(1),
  swaps: z.array(
    z.strictObject({
      color: z.string(),
      role: z.custom<SwapRole>((role) => typeof role === 'string' && ROLE.test(role)),
      at: z.string().regex(CLASS).optional(),
      value: z.string(),
    }),
  ),
});

/**
 * The swaps of the additions folder's `files` (by name; `null` for one that is not JSON). A file is
 * for a theme the project adds: never the default one, nor one the kit has itself (`kitThemeIds`).
 * A file with a problem is one issue that names it, and gives no swap. Colours come out as hex, so
 * no text of a file reaches a sheet as it was written.
 */
export function layColors(
  files: Readonly<Record<string, unknown>>,
  themes: KitThemes,
  kitThemeIds: ReadonlySet<string>,
  additionsAt: string,
): { swaps: ThemeSwaps; issues: KitIssue[] } {
  const swaps: Record<string, ColorSwap[]> = {};
  const issues: KitIssue[] = [];
  for (const [name, raw] of Object.entries(files)) {
    const file = `${additionsAt}/${name}`;
    const refuse = (key: string, params: KitIssue['params'] = {}): void => {
      issues.push({ path: file, key, params: { file, ...params } });
    };
    const id = COLORS_FILE.exec(name)?.[1];
    const theme = themes.list.find((one) => one.id === id)?.id;
    if (theme === undefined || theme === themes.default || kitThemeIds.has(theme)) {
      refuse('kitIssue.swapsTheme');
      continue;
    }
    const parsed = ColorsSchema.safeParse(raw);
    if (!parsed.success) {
      refuse('kitIssue.swapsFile', { at: parsed.error.issues[0]?.path.join('.') || name });
      continue;
    }
    const read: ColorSwap[] = [];
    let unread: string | undefined;
    for (const swap of parsed.data.swaps) {
      const color = colorKey(swap.color);
      const value = colorKey(swap.value);
      if (color === undefined) unread ??= swap.color;
      else if (value === undefined) unread ??= swap.value;
      else {
        const at = swap.at === undefined ? {} : { at: swap.at };
        read.push({ color, role: swap.role, ...at, value });
      }
    }
    if (unread === undefined) swaps[theme] = read;
    else refuse('kitIssue.swapsValue', { value: unread });
  }
  return { swaps, issues };
}

/** The variable of a swap: `--kit-swap-ground-ffffff`, with the class of `at` behind it. */
export function swapVar({ color, role, at }: Pick<ColorSwap, 'color' | 'role' | 'at'>): string {
  return `--kit-swap-${role}-${color.slice(1)}${at === undefined ? '' : `-${at.slice(1)}`}`;
}

/**
 * What `theme` sets of the variables of every theme: the kit's CSS is one for all of them, so a
 * variable this theme has no own swap for takes the value of its plain swap, or is left out and
 * the old colour stands.
 */
export function swapValues(swaps: ThemeSwaps, theme: string): { name: string; value: string }[] {
  const own = new Map((swaps[theme] ?? []).map((swap) => [swapVar(swap), swap.value]));
  const found = new Map<string, string>();
  for (const { color, role, at } of Object.values(swaps).flat()) {
    const name = swapVar({ color, role, ...(at === undefined ? {} : { at }) });
    const value = own.get(name) ?? own.get(swapVar({ color, role }));
    if (value !== undefined) found.set(name, value);
  }
  return [...found].map(([name, value]) => ({ name, value }));
}
