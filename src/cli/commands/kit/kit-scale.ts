// `kitvas kit scale <kit> [--draft <slug>]`: what a kit's drawn examples use of spacing, sizes of
// type, radii and shadows, and the tokens the kit lacks of them. `kit.ts` routes here.

import type { KitScale } from '../../../checks/index.ts';
import { isRecord, type Translate } from '../../../shared/index.ts';
import type { CommandContext } from '../../registry.ts';
import type { KitDeps } from './kit.ts';

export type KitScaleView = { view: 'scale' } & KitScale;

/** The most used values a group lists. */
const USED_SHOWN = 8;

export async function scaleView(
  deps: KitDeps,
  ctx: CommandContext,
  id: string,
): Promise<KitScaleView> {
  return { view: 'scale', ...(await deps.scale(ctx.cwd, id, ctx.flags.draft, ctx.t)) };
}

const dimension = (value: unknown): string =>
  isRecord(value) ? `${String(value.value)}${String(value.unit)}` : '';

/** `8px`, or the offsets, blur and spread of each layer of a shadow. */
function valueText(value: unknown): string {
  if (!Array.isArray(value)) return dimension(value);
  return value
    .map((layer) =>
      isRecord(layer)
        ? [layer.offsetX, layer.offsetY, layer.blur, layer.spread].map(dimension).join(' ')
        : '',
    )
    .join(', ');
}

export function renderScale(data: KitScaleView, t: Translate): string {
  if (data.classes) return t('kits.scale.classes', { id: data.id });
  const lines = [t('kits.scale.title', { id: data.id, examples: data.examples })];
  for (const { group, has, used } of data.groups) {
    const values = used.slice(0, USED_SHOWN).map((one) => `${one.value} x${one.count}`);
    lines.push(
      t('kits.scale.group', {
        group,
        has,
        used: values.length === 0 ? t('kits.scale.unused') : values.join(', '),
      }),
    );
  }
  const proposed = Object.entries(data.tokens).flatMap(([group, tokens]) =>
    Object.entries(isRecord(tokens) ? tokens : {})
      .filter(([name]) => !name.startsWith('$'))
      .map(
        ([name, token]) => `  ${group}.${name}  ${isRecord(token) ? valueText(token.$value) : ''}`,
      ),
  );
  lines.push(
    proposed.length === 0 ? t('kits.scale.nothing') : t('kits.scale.proposed'),
    ...proposed,
  );
  return lines.join('\n');
}
