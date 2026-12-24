// What the host's panel and button show of the guests, apart from the page: the actions of each,
// the links the page still holds, the code as it is read out.

import type {
  GuestPass,
  GuestView,
  Person,
  SharingView,
} from '../../../src/shared/values/share.ts';

export type RowAction = 'show' | 'end' | 'remove' | 'renew';

/**
 * A guest who has not joined and whose link this page no longer holds can be given a new one. So can
 * one who is away: they may have moved to another browser, where their link opens nothing.
 */
export function actionsOf(state: GuestView['state'], hasPass: boolean): RowAction[] {
  if (state === 'here') return ['show', 'end'];
  if (state === 'away') return ['renew', 'end'];
  if (state === 'blocked') return ['renew'];
  return hasPass ? ['remove'] : ['renew', 'remove'];
}

/**
 * Forgets the links that are spent: a guest who joined or whose link was blocked, and all of them
 * once the sharing is off. A guest the view does not name yet keeps theirs.
 */
export function dropSpent(passes: Map<string, GuestPass>, view: SharingView): void {
  if (!view.on) {
    passes.clear();
    return;
  }
  for (const guest of view.guests) if (guest.state !== 'waiting') passes.delete(guest.id);
}

/** `K7M4QX` as `K7M 4QX`. */
export const spacedCode = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`;

export const magicLink = (pass: GuestPass): string => `${pass.link}#${pass.code}`;

/** The most discs a bar holds; the rest are a number, so the bar never overflows. */
const BAR_DISCS = 3;

export const isIn = (guest: GuestView): guest is GuestView & Person =>
  guest.state === 'here' || guest.state === 'away';

export function barDiscs(people: readonly Person[]): { shown: Person[]; more: number } {
  return { shown: people.slice(0, BAR_DISCS), more: Math.max(0, people.length - BAR_DISCS) };
}
