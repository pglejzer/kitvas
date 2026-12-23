// The words of sharing, handed over by the page in `#share-texts` (`src/studio/pages/shell.ts`), and
// what a refused request says.

import type { Answer } from '../api/request.ts';
import { textsOf } from '../shell/texts-of.ts';

/** `text('mark', { title })`: the short key under `studio.share.`, with `{name}` filled. */
export const text = textsOf('share-texts');

/** The studio's own words of a refusal, or that it did not answer. */
export const refusal = (answer: Extract<Answer<unknown>, { ok: false }>): string =>
  answer.detail ?? text('failed');
