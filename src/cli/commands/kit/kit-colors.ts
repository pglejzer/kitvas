// `kitvas kit colors <kit> [--theme <theme>]`: the colours of a kit's own styles, and how a theme of
// the kit stands on its examples. `kit.ts` routes here.

import type { KitColors } from '../../../checks/index.ts';
import type { Translate } from '../../../shared/index.ts';
import { columns } from '../../output/columns.ts';
import type { CommandContext } from '../../registry.ts';
import type { KitDeps } from './kit.ts';

export type KitColorsView = { view: 'colors' } & KitColors;

export async function colorsView(
  deps: KitDeps,
  ctx: CommandContext,
  id: string,
): Promise<KitColorsView> {
  return { view: 'colors', ...(await deps.colors(ctx.cwd, id, ctx.flags.theme, ctx.t)) };
}

export function renderColors(data: KitColorsView, t: Translate): string {
  const { id, colors, unread, theme } = data;
  const section = (title: string, rows: string[][]): string[] =>
    rows.length === 0 ? [] : [title, ...columns(rows).map((line) => `  ${line}`)];
  const lines =
    colors.length === 0
      ? [t('kits.colors.none', { id })]
      : section(
          t('kits.colors.title', { id, count: colors.length }),
          colors.map((one) => [
            one.color,
            ...(theme === undefined ? [] : [one.value ?? '']),
            one.role,
            `x${one.count}`,
            one.components.join(', ') || t('kits.colors.noExample'),
          ]),
        );
  lines.push(
    ...section(
      t('kits.colors.unread'),
      unread.map((literal) => [literal]),
    ),
  );
  if (theme === undefined) return lines.join('\n');
  lines.push(
    t('kits.colors.theme', { theme: theme.id, unswapped: theme.unswapped }),
    ...section(
      t('kits.colors.unused'),
      theme.unused.map((swap) => [swap.color, [swap.role, swap.at ?? []].flat().join('  ')]),
    ),
    ...section(
      t('kits.colors.stays'),
      theme.stays.map((one) => [one.component, one.element, one.role, one.color]),
    ),
    ...(theme.images.length === 0
      ? []
      : [t('kits.colors.images', { components: theme.images.join(', ') })]),
    ...section(
      t('kits.colors.lowContrast'),
      theme.lowContrast.map((one) => [one.component, one.element, String(one.ratio), one.text]),
    ),
  );
  return lines.join('\n');
}
