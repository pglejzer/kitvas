// Use case: what a rework's makers see of the original, from its `before/`: the shots, their parts,
// the pictures saved into the version and the widths at which the layout changes. The drafts module may not read checks, so the CLI hands
// the answer to the section context.

import { join } from 'node:path';
import type { DraftStore, SectionOriginal } from '../../../drafts/index.ts';
import { BEFORE_DIR } from '../../domain/rework/before.ts';
import { readBefore } from '../before.ts';

/** The parts of the shot at `width`, `part01`, `part02` and on until one is missing. */
function partsAt(store: DraftStore, slug: string, width: number): string[] {
  const parts: string[] = [];
  for (let number = 1; ; number += 1) {
    const rel = `${BEFORE_DIR}/shots/parts/${width}.part${String(number).padStart(2, '0')}.png`;
    if (!store.exists(slug, rel)) return parts;
    parts.push(join(store.dir(slug), ...rel.split('/')));
  }
}

/** Absent for a draft with no `before/`. */
export function originalOf(store: DraftStore, slug: string): SectionOriginal | undefined {
  const before = readBefore(store, slug);
  if (before === null) return undefined;
  const folder = join(store.dir(slug), BEFORE_DIR);
  const { source, inventory, widths } = before;
  const shotsAt = (width: number): string[] => {
    const parts = partsAt(store, slug, width);
    return parts.length > 0 ? parts : [join(folder, 'shots', `${width}.png`)];
  };
  const shots =
    source.source === 'url'
      ? source.widths.map((width) => join(folder, 'shots', `${width}.png`))
      : source.files.map((file) => join(folder, 'images', file));
  return {
    shots,
    parts: source.source === 'url' ? source.widths.flatMap((w) => partsAt(store, slug, w)) : [],
    pictures: (inventory.pictures ?? []).flatMap(({ file, near, alt, natural, drawn }) =>
      file === undefined
        ? []
        : [{ file, near, ...(alt === undefined ? {} : { alt }), natural, drawn }],
    ),
    ...(widths === null
      ? {}
      : {
          widths: widths.map(({ width, changes }) => ({
            width,
            changes,
            shots: [width - 1, width].flatMap(shotsAt),
          })),
        }),
  };
}
