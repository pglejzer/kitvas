// Who may come in: each guest's link and code, and once they joined their session and key. All of it
// is in memory only and ends with the door.

import { createHash, randomInt } from 'node:crypto';
import { KitvasError } from '../../shared/errors/errors.ts';
import { CODE_LENGTH, CODE_LETTERS, CODE_TRIES } from '../../shared/values/share.ts';
import { newFrameKey, newToken, secretMatches } from '../security/token.ts';

/** What a guest has once they joined: the cookie's session and the key of the draft's files. */
type Seat = { session: string; key: string };

export type Guest = {
  readonly id: string;
  /**
   * The host's word for them: what the studio's API and the CLI say. Claude reads those, so
   * nothing a guest writes may get here.
   */
  readonly name: string;
  /** What the room calls them: `name`, until they pick one. */
  called: string;
  readonly tone: number;
  /** The SHA-256 of the link's secret; the secret itself is not kept. */
  link: string;
  code: string;
  tries: number;
  seat: Seat | null;
};

/** A new link, told once. */
export type Pass = { id: string; secret: string; code: string };

export type Passes = {
  guests(): readonly Guest[];
  add(name: string): Pass;
  /** A new link and code; the old link, session and key are dead. */
  renew(id: string): Pass;
  end(id: string): void;
  byLink(secret: string): Guest | undefined;
  bySession(session: string | undefined): Guest | undefined;
  byKey(key: string): Guest | undefined;
  /** The new session; `wrong` for a wrong code while tries are left; `null` for a link that is dead. */
  join(secret: string, code: string): string | 'wrong' | null;
};

const digest = (secret: string): string => createHash('sha256').update(secret).digest('hex');

const newCode = (): string =>
  Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');

export const isBlocked = (guest: Guest): boolean =>
  guest.seat === null && guest.tries >= CODE_TRIES;

/** `changed`: someone joined, or a link closed. */
export function createPasses(changed: () => void): Passes {
  let guests: Guest[] = [];

  const freeTone = (): number => {
    let tone = 1;
    while (guests.some((guest) => guest.tone === tone)) tone += 1;
    return tone;
  };
  const byLink = (secret: string): Guest | undefined => {
    const link = digest(secret);
    return guests.find((guest) => guest.link === link);
  };

  return {
    guests: () => guests,
    add(name) {
      const secret = newToken();
      const code = newCode();
      const id = newFrameKey();
      const tone = freeTone();
      guests.push({
        id,
        name,
        called: name,
        tone,
        link: digest(secret),
        code,
        tries: 0,
        seat: null,
      });
      return { id, secret, code };
    },
    renew(id) {
      const guest = guests.find((one) => one.id === id);
      if (guest === undefined) throw new KitvasError('INTERNAL', { detail: 'no such guest' });
      const secret = newToken();
      const code = newCode();
      Object.assign(guest, { link: digest(secret), code, tries: 0, seat: null });
      return { id, secret, code };
    },
    end(id) {
      guests = guests.filter((guest) => guest.id !== id);
    },
    byLink,
    bySession: (session) =>
      guests.find((guest) => guest.seat !== null && secretMatches(session, guest.seat.session)),
    byKey: (key) =>
      guests.find((guest) => guest.seat !== null && secretMatches(key, guest.seat.key)),
    join(secret, code) {
      const guest = byLink(secret);
      if (guest === undefined || guest.seat !== null || isBlocked(guest)) return null;
      // Counted before the look, so no way out of the comparison leaves a try free.
      guest.tries += 1;
      if (!secretMatches(code, guest.code)) {
        if (!isBlocked(guest)) return 'wrong';
        changed();
        return null;
      }
      guest.seat = { session: newToken(), key: newFrameKey() };
      changed();
      return guest.seat.session;
    },
  };
}
