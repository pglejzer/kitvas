// What a theme the project designed asks of the design system: each swapped colour as a variable,
// its value in every such theme the draft offers, and the first selectors of the kit's own CSS that
// paint it (the CSS before the swap, which the catalog keeps as `build/css/kit.css`).

import { relative } from 'node:path';
import { cssColors, type LoadedKit, swapValues, swapVar } from '../../../kit/index.ts';
import { catalogDir, type DraftOption, THEME_OPTION } from '../../../shared/index.ts';
import type { CodeBrief } from '../../domain/code/brief.ts';

const MOST_SELECTORS = 3;
const KIT_CSS = 'build/css/kit.css';

/**
 * The proposal of the draft's option `theme`: the themes it offers that carry colour swaps. Absent
 * when it offers none. `read` reads a file of the kit's workspace, by its path from there.
 */
export function proposalOf(
  loaded: LoadedKit,
  options: readonly DraftOption[],
  read: (file: string) => string | undefined,
): CodeBrief['proposal'] {
  const offered = options.find((option) => option.id === THEME_OPTION)?.values ?? [];
  const themes = offered
    .map((value) => value.id)
    .filter((theme) => (loaded.swaps[theme]?.length ?? 0) > 0);
  if (themes.length === 0) return undefined;
  const { workspace } = loaded;
  const folder =
    workspace === undefined
      ? undefined
      : relative(workspace, catalogDir(workspace, loaded.kit.id)).replaceAll('\\', '/');
  const found = folder === undefined ? [] : cssColors(read(`${folder}/${KIT_CSS}`) ?? '');
  const values = new Map(
    themes.map((theme) => [
      theme,
      new Map(swapValues(loaded.swaps, theme).map((one) => [one.name, one.value])),
    ]),
  );
  const seen = new Set<string>();
  const swaps: NonNullable<CodeBrief['proposal']>['swaps'] = [];
  for (const swap of themes.flatMap((theme) => loaded.swaps[theme] ?? [])) {
    const name = swapVar(swap);
    if (seen.has(name)) continue;
    seen.add(name);
    const selectors = found
      .filter(
        (one) =>
          one.color === swap.color &&
          one.role === swap.role &&
          (swap.at === undefined || one.selector.includes(swap.at)),
      )
      .map((one) => one.selector);
    swaps.push({
      var: name,
      color: swap.color,
      role: swap.role,
      ...(swap.at === undefined ? {} : { at: swap.at }),
      values: Object.fromEntries(
        themes.flatMap((theme) => {
          const value = values.get(theme)?.get(name);
          return value === undefined ? [] : [[theme, value]];
        }),
      ),
      selectors: [...new Set(selectors)].slice(0, MOST_SELECTORS),
    });
  }
  return { themes, swaps };
}
