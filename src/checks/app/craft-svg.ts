// Use case: the stand-alone SVG files of a picked icon or logo, for `craft export`. The draft's
// built page is the board with the picked sketch alone; the layer walk gives each svg with its final
// colours, and `craftSvgPlaces` says which of the board's svgs are the ones to write.

import { type CraftSubject, craftSvgPlaces } from '../../drafts/index.ts';
import { KitvasError } from '../../shared/index.ts';
import { type MeasureLayersDeps, measureLayers } from './measure-layers.ts';

/** The board is the same at any width; the laptop's is the one the checks know best. */
const WIDTH = 1280;
/** A craft draft has no states; the page takes any. */
const STATE = 'filled';

/**
 * The SVG files of the final: `<Name>.svg` for an icon, `<Name>.svg` and `<Name>-mono.svg` for a logo,
 * none for a component (nothing is built then). A draft that does not build, or a board with no svg
 * at the place, is `HANDOFF_BUILD_FAILED`.
 */
export async function craftSvgs(
  deps: MeasureLayersDeps,
  final: { slug: string; subject: CraftSubject; name: string },
): Promise<{ path: string; text: string }[]> {
  const { slug, subject, name } = final;
  if (subject === 'component') return [];
  const measured = await measureLayers(deps, {
    slug,
    state: STATE,
    widths: [WIDTH],
    svgMax: Number.MAX_SAFE_INTEGER,
  });
  const nodes = measured.frames[0]?.facts.nodes ?? [];
  const svgs = nodes.filter((node) => node.kind === 'svg');
  return craftSvgPlaces(subject).map(({ tone, place }) => {
    const markup = svgs[place]?.svg;
    if (markup === undefined || markup === null) {
      throw new KitvasError('HANDOFF_BUILD_FAILED', { slug });
    }
    return { path: tone === 'mono' ? `${name}-mono.svg` : `${name}.svg`, text: `${markup}\n` };
  });
}
