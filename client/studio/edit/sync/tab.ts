// One draft open in two tabs (plan 32): each page has an id of its own, which goes with every
// edit request it posts and comes back on the `source` event of what that request wrote. So a page
// tells its own write, whose answer it gets, from the write of another tab, which is another
// writer's to it. It only tells pages apart, nothing secret.

import type { SourceEvent } from '../../../../src/studio/api/edit/edit-schemas.ts';

const hex = (byte: number): string => byte.toString(16).padStart(2, '0');

/** This page's id for as long as it is open. */
export const TAB: string = Array.from(crypto.getRandomValues(new Uint8Array(16)), hex).join('');

/** Whether this page's own request wrote what `source` names. */
export const ownWrite = (source: SourceEvent): boolean =>
  source.by === 'editor' && source.tab === TAB;
