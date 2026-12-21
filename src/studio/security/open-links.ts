// One-time links that open the studio in a browser: a code that works once, until the studio stops.

import { createHash } from 'node:crypto';
import { WIDTHS } from '../views/widths.ts';
import { newToken } from './token.ts';

const SLUG = '[a-z0-9][a-z0-9-]{0,62}';

/** Codes kept at once; the oldest goes first. */
const MAX_LINKS = 20;
/**
 * The pages a link may lead to: the drafts, one draft (alone, or with `?width=` of one preset and
 * nothing else), or one kit's page.
 */
export const PAGE_PATH = new RegExp(
  `^/((?:drafts/${SLUG}(?:\\?width=(?:${WIDTHS.join('|')}))?)|kit/${SLUG})?$`,
);

export const pagePathAllowed = (path: string): boolean => PAGE_PATH.test(path);

export type OpenLinks = {
  /** A new code. */
  issue(): string;
  /** True once for a known code; the code is gone afterwards either way. */
  redeem(code: string | null): boolean;
};

const hashOf = (code: string): string => createHash('sha256').update(code).digest('hex');

export function createOpenLinks(): OpenLinks {
  /** sha256 of each code not used yet, the oldest first. Codes themselves are never kept. */
  const codes = new Set<string>();
  return {
    issue() {
      const code = newToken();
      codes.add(hashOf(code));
      for (const hash of codes) {
        if (codes.size <= MAX_LINKS) break;
        codes.delete(hash);
      }
      return code;
    },
    redeem(code) {
      return code !== null && code.length <= 100 && codes.delete(hashOf(code));
    },
  };
}
