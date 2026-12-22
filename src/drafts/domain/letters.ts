// The letters of a name set in a typeface, as outlines in one box (ADR 0170).

/** The box of a name: its height, and the baseline from its top, for every font. */
const HEIGHT = 100;
const BASELINE = 75;

const PATH_LETTER = {
  moveTo: 'M',
  lineTo: 'L',
  quadraticCurveTo: 'Q',
  bezierCurveTo: 'C',
  closePath: 'Z',
} as const;

export type GlyphCommand = {
  command: keyof typeof PATH_LETTER;
  /** x and y in turn. */
  args: readonly number[];
};

/** One glyph of the name in the font's units, y up; `advance` holds the kerning with the next one. */
export type SetGlyph = {
  char: string;
  advance: number;
  xOffset: number;
  yOffset: number;
  path: readonly GlyphCommand[];
};

/** A name as the font sets it, in the font's units; `descent` is under zero. */
export type SetName = {
  family: string;
  weight: number;
  licenceText: string | null;
  ascent: number;
  descent: number;
  capHeight: number;
  xHeight: number;
  glyphs: readonly SetGlyph[];
};

/** `v<N>/letters/<font>-<weight>.json`. */
export type Letters = {
  text: string;
  font: string;
  weight: number;
  licence: string | null;
  height: number;
  baseline: number;
  capHeight: number;
  xHeight: number;
  width: number;
  letters: { char: string; x: number; width: number; d: string }[];
};

const LICENCES: readonly [RegExp, string][] = [
  [/SIL Open Font Licen[sc]e|scripts\.sil\.org\/OFL|openfontlicense/i, 'SIL Open Font License'],
  [/Apache Licen[sc]e,?\s+Version 2|apache\.org\/licenses\/LICENSE-2/i, 'Apache 2.0'],
  [/Ubuntu Font Licen[sc]e/i, 'Ubuntu Font Licence'],
  [/\bMIT Licen[sc]e|licenses\/MIT\b/i, 'MIT'],
  [/\bCC0\b|creativecommons\.org\/publicdomain\/zero/i, 'CC0'],
];

/** The open licence a font's own text names; null for any other text. */
export const licenceName = (text: string | null): string | null =>
  LICENCES.find(([pattern]) => pattern.test(text ?? ''))?.[1] ?? null;

const round = (value: number): number => Math.round(value * 100) / 100;

/** The name in its box, y down. A glyph that draws nothing, a space, only takes its room. */
export function lettersOf(text: string, set: SetName): Letters {
  const scale = Math.min(BASELINE / set.ascent, (HEIGHT - BASELINE) / Math.abs(set.descent));
  const letters: Letters['letters'] = [];
  let pen = 0;
  for (const { char, advance, xOffset, yOffset, path } of set.glyphs) {
    const place = (value: number, at: number): number =>
      round(at % 2 === 0 ? (pen + xOffset + value) * scale : BASELINE - (yOffset + value) * scale);
    const d = path
      .map(({ command, args }) => `${PATH_LETTER[command]}${args.map(place).join(' ')}`)
      .join('');
    if (d !== '') letters.push({ char, x: round(pen * scale), width: round(advance * scale), d });
    pen += advance;
  }
  return {
    text,
    font: set.family,
    weight: set.weight,
    licence: licenceName(set.licenceText),
    height: HEIGHT,
    baseline: BASELINE,
    capHeight: round(set.capHeight * scale),
    xHeight: round(set.xHeight * scale),
    width: round(pen * scale),
    letters,
  };
}

/** The whole word in black, to look at. */
export const lettersSvg = ({ width, height, letters }: Letters): string =>
  [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="#000">`,
    ...letters.map(({ d }) => `  <path d="${d}"/>`),
    '</svg>',
    '',
  ].join('\n');

/** `Acme Sans` at 700 gives `acme-sans-700`. */
export const letterFileName = ({ font, weight }: Letters): string =>
  `${font.toLowerCase().replace(/[^a-z0-9]+/g, () => '-')}-${weight}`;
