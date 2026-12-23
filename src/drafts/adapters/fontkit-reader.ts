// Reads a font's outlines with fontkit: a font file, or the files of a font package of the project.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { KitvasError, loadDep, packageDirFrom } from '../../shared/index.ts';
import type { GlyphCommand, SetGlyph } from '../domain/letters.ts';
import type { FontReader } from '../ports/font-reader.ts';

/** The members of fontkit this reader calls, and nothing more: it ships no types. */
type Font = {
  readonly familyName: string;
  readonly ascent: number;
  readonly descent: number;
  /** Not in the oldest fonts. */
  readonly capHeight: number | undefined;
  readonly xHeight: number | undefined;
  readonly 'OS/2': { readonly usWeightClass: number };
  /** The axes of a variable font. */
  readonly fvar?: {
    readonly axis: readonly { axisTag: string; minValue: number; maxValue: number }[];
  };
  getName(key: 'preferredFamily' | 'preferredSubfamily' | 'license' | 'licenseURL'): string | null;
  getVariation(settings: { wght: number }): Font;
  hasGlyphForCodePoint(codePoint: number): boolean;
  layout(
    text: string,
    features: Record<string, boolean>,
  ): {
    glyphs: { codePoints: number[]; path: { commands: GlyphCommand[] } }[];
    positions: { xAdvance: number; xOffset: number; yOffset: number }[];
  };
};
type Fontkit = { create(data: Uint8Array): Font };
type Opened = { font: Font; weight: number };

const PACKAGE = 'npm:';
/** Two letters drawn as one shape would be one path, and a word mark has one a letter. */
const NO_LIGATURES = { liga: false, clig: false };

const invalid = (file: string): KitvasError => new KitvasError('FONT_INVALID', { file });

/** What fontkit cannot read, a missing file too, is FONT_INVALID. */
function openFont({ create }: Fontkit, file: string, weight: number): Opened {
  try {
    const font = create(readFileSync(file));
    const axis = font.fvar?.axis.find(({ axisTag }) => axisTag === 'wght');
    if (axis === undefined) return { font, weight: font['OS/2'].usWeightClass };
    const held = Math.min(axis.maxValue, Math.max(axis.minValue, weight));
    return { font: font.getVariation({ wght: held }), weight: held };
  } catch {
    throw invalid(file);
  }
}

/**
 * The upright files of a font package, `files/<font>-<set>-<weight>-normal.woff2`: the variable one,
 * else the nearest weight, the latin set first and then latin-ext.
 */
function packageFiles(dir: string, spec: string, weight: number): [string, ...string[]] {
  const folder = join(dir, 'files');
  const names = existsSync(folder) ? readdirSync(folder) : [];
  const distance = (one: string): number => (one === 'wght' ? 0 : Math.abs(Number(one) - weight));
  const [nearest] = names
    .flatMap((name) => /-latin-(wght|\d+)-normal\.woff2$/.exec(name)?.[1] ?? [])
    .sort((a, b) => distance(a) - distance(b));
  const [latin, ...more] = ['latin', 'latin-ext'].flatMap((set) =>
    names.filter((name) => name.endsWith(`-${set}-${nearest}-normal.woff2`)),
  );
  if (latin === undefined) throw invalid(spec);
  return [join(folder, latin), ...more.map((name) => join(folder, name))];
}

/** The files of a font and the licence text that comes with them. */
function find(project: string, spec: string, weight: number) {
  if (!spec.startsWith(PACKAGE)) {
    const file = resolve(project, spec);
    const files: [string, ...string[]] = [file];
    return { files, licence: join(dirname(file), 'LICENSE') };
  }
  const name = spec.slice(PACKAGE.length);
  const dir = packageDirFrom(project, name);
  if (dir === undefined) throw new KitvasError('KIT_PACKAGE_MISSING', { name });
  return { files: packageFiles(dir, spec, weight), licence: join(dir, 'LICENSE') };
}

/** The text cut where the font changes: each letter is taken from the first file that has it. */
function runsOf(text: string, fonts: Font[], family: string): { font: Font; text: string }[] {
  const runs: { font: Font; text: string }[] = [];
  const missing = new Set<string>();
  for (const char of text) {
    const font = fonts.find((one) => one.hasGlyphForCodePoint(char.codePointAt(0) ?? 0));
    const last = runs.at(-1);
    if (font === undefined) missing.add(char);
    else if (last?.font === font) last.text += char;
    else runs.push({ font, text: char });
  }
  if (missing.size > 0) {
    throw new KitvasError('FONT_LETTER_MISSING', { letters: [...missing].join(' '), font: family });
  }
  return runs;
}

function glyphsOf({ font, text }: { font: Font; text: string }): SetGlyph[] {
  const { glyphs, positions } = font.layout(text, { ...NO_LIGATURES });
  return positions.flatMap(({ xAdvance, xOffset, yOffset }, at) => {
    const glyph = glyphs[at];
    if (glyph === undefined) return [];
    const char = String.fromCodePoint(...glyph.codePoints);
    return [{ char, advance: xAdvance, xOffset, yOffset, path: glyph.path.commands }];
  });
}

/** The family with no style in it: a font whose lightest style is its default writes `Name Light`. */
const familyOf = (font: Font): string =>
  font.getName('preferredFamily') ??
  font.familyName.replace(new RegExp(` ${font.getName('preferredSubfamily')}$`), '');

/** The font's own licence text; a font cut for the web may have lost it, then the file's beside it. */
function licenceText(font: Font, file: string): string | null {
  const own = [font.getName('license'), font.getName('licenseURL')].filter(Boolean).join(' ');
  if (own !== '') return own;
  return existsSync(file) ? readFileSync(file, 'utf8') : null;
}

export function createFontReader(options: { roots: string[]; project: string }): FontReader {
  return async (spec, asked, text) => {
    const { files, licence } = find(options.project, spec, asked);
    const fontkit = await loadDep<Fontkit>('fontkit', options.roots);
    const [file, ...more] = files;
    const { font, weight } = openFont(fontkit, file, asked);
    const family = familyOf(font);
    const fonts = [font, ...more.map((one) => openFont(fontkit, one, asked).font)];
    return {
      family,
      weight,
      licenceText: licenceText(font, licence),
      ascent: font.ascent,
      descent: font.descent,
      capHeight: font.capHeight ?? 0,
      xHeight: font.xHeight ?? 0,
      glyphs: runsOf(text, fonts, family).flatMap(glyphsOf),
    };
  };
}
