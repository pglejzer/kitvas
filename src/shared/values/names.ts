// Name helpers shared by `src/` and `client/`. Package-free: imports nothing.

/** A draft slug, and a flow id. */
export const SLUG = /^[a-z0-9][a-z0-9-]{0,62}$/;

/** A state id: at most 63 characters, the longest the studio's frame channel takes (client/channel). */
export const STATE_ID = /^[a-z][a-z0-9-]{0,62}$/;

/** `section-hero` as `SectionHero`: split on `-`, drop empty parts, capitalise each, join. */
export function pascal(id: string): string {
  return id
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}
