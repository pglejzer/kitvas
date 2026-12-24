// Name helpers shared by `src/` and `client/`. Package-free: imports nothing.

/** A draft slug, and a flow id. */
export const SLUG = /^[a-z0-9][a-z0-9-]{0,62}$/;

/** A kit id: kitvas joins it to folders, so it never holds a dot or a separator. */
export const KIT_ID = /^[a-z0-9][a-z0-9-]{0,62}$/;

/** A state id: at most 63 characters, the longest the studio's frame channel takes (client/channel). */
export const STATE_ID = /^[a-z][a-z0-9-]{0,62}$/;

/** An element id as the build makes it: `sections/Pricing:section/Stack/Card.2` (render/domain/sites.ts). */
export const ELEMENT_ID =
  /^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*:[A-Za-z0-9_.$-]+(?:\/[A-Za-z0-9_.$-]+)*$/;

/** A plain picture's name, such as a file of a version's `src/img`: no folder, quote, space or bracket. */
export const IMAGE_FILE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}\.(?:avif|gif|jpe?g|png|svg|webp)$/i;

/** The one Trusted Types policy of the studio's pages (`client/studio/own-page.ts`). */
export const MARKUP_POLICY = 'kitvas-page';

/**
 * `Card` in `Pricing` for `sections/Pricing:section/Stack/Card.2`: the number only tells ids apart
 * and means nothing to a reader. A bare id stays as it is, with no section.
 */
export function elementIn(id: string): { element: string; section: string } {
  const colon = id.indexOf(':');
  if (colon < 0) return { element: id, section: '' };
  const section = id.slice(0, colon).split('/').pop() ?? '';
  const element =
    id
      .slice(colon + 1)
      .split('/')
      .pop()
      // `Card.2` is the second Card; `Card.Header` is a part and keeps its name.
      ?.replace(/\.\d+$/, '') ?? '';
  return { element: element === '' ? id : element, section };
}

/** `section-hero` as `SectionHero`: split on `-`, drop empty parts, capitalise each, join. */
export function pascal(id: string): string {
  return id
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}
