// Reads the outlines of a font.

import type { SetName } from '../domain/letters.ts';

/**
 * Sets `text` in a font: a font file (absolute, or relative to the project), or `npm:<package>` for
 * a font package of the project. A variable font takes `weight`, held to its range; a static file
 * keeps its own. Throws KIT_PACKAGE_MISSING, FONT_INVALID, or FONT_LETTER_MISSING with the letters.
 */
export type FontReader = (font: string, weight: number, text: string) => Promise<SetName>;
