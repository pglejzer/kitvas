// Reading style text out of files that are not style files, and keeping the files it points to.

import { extname, join } from 'node:path';
import { pageAddress } from '../../shared/index.ts';

/** Where sheets stand that are not the project's own: a package's, and what kitvas keeps. */
export const NOT_OWN = /[\\/](?:node_modules|\.kitvas)[\\/]/;

const BLOCK = /<style\b([^>]*)>([\s\S]*?)<\/style\s*>/gi;
const LANG = /\blang\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i;

/** Each `<style>` block of `text`, in order; `lang` is `css` when the tag names none. */
export function styleBlocks(text: string): { lang: string; css: string }[] {
  return [...text.matchAll(BLOCK)].map((match) => {
    const named = LANG.exec(match[1] ?? '');
    const lang = (named?.[1] ?? named?.[2] ?? named?.[3] ?? 'css').trim().toLowerCase();
    return { lang: lang === '' ? 'css' : lang, css: match[2] ?? '' };
  });
}

/**
 * The strings of an Angular component's `styles` (one string or an array of them), as `css`
 * blocks; none when the file declares no component.
 */
export function decoratorStyles(text: string): { lang: string; css: string }[] {
  if (!/@Component\s*\(/.test(text)) return [];
  const found: { lang: string; css: string }[] = [];
  for (const match of text.matchAll(/\bstyles\s*:\s*(\[?)/g)) {
    let at = match.index + match[0].length;
    for (;;) {
      while (/[\s,]/.test(text[at] ?? '')) at += 1;
      const quote = text[at];
      if (quote !== '`' && quote !== "'" && quote !== '"') break;
      let end = at + 1;
      while (end < text.length && text[end] !== quote) end += text[end] === '\\' ? 2 : 1;
      if (end >= text.length) break;
      found.push({ lang: 'css', css: text.slice(at + 1, end) });
      at = end + 1;
      if (match[1] === '') break;
    }
  }
  return found;
}

const URL_CALL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]*))\s*\)/gi;
/** A scheme (`data:`, `https:`), a fragment, or an absolute path: never a file beside the sheet. */
const NOT_RELATIVE = /^(?:[a-z][a-z0-9+.-]*:|#|\/|\\)/i;

/**
 * Each relative `url(...)` of the CSS, handed to `to` with its file in `folder` and what followed
 * the path (`?v=2#x`); an address `to` gives nothing for, and any other address, stays as written.
 */
function mapRelativeUrls(
  css: string,
  folder: string,
  to: (file: string, rest: string) => string | undefined,
): string {
  return css.replace(URL_CALL, (call, double?: string, single?: string, bare?: string) => {
    const address = (double ?? single ?? bare ?? '').trim();
    if (address === '' || NOT_RELATIVE.test(address)) return call;
    const end = address.search(/[?#]/);
    const path = end === -1 ? address : address.slice(0, end);
    if (path === '') return call;
    const url = to(join(folder, path), end === -1 ? '' : address.slice(end));
    return url === undefined ? call : `url("${url}")`;
  });
}

/**
 * Every relative `url(...)` whose file exists in `folder` becomes the file's page address, where
 * a check's browser opens the pages these sheets go into (`pageAddress`). Any other address stays
 * as written.
 */
export const rebaseUrls = (
  css: string,
  folder: string,
  exists: (file: string) => boolean,
): string =>
  mapRelativeUrls(css, folder, (file, rest) =>
    exists(file) ? `${pageAddress(file)}${rest}` : undefined,
  );

/** The fonts and images a sheet may point to, by extension, as the bundler inlines them. */
const ASSET_TYPES: Record<string, string> = {
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.eot': 'application/vnd.ms-fontobject',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

/**
 * Every relative `url(...)` to a font or an image `read` finds in `folder` becomes a data URL, so
 * the sheet works wherever it is written, from disk and in the studio alike. Any other address
 * stays as written.
 */
export const inlineUrls = (
  css: string,
  folder: string,
  read: (file: string) => Uint8Array | undefined,
): string =>
  mapRelativeUrls(css, folder, (file) => {
    const type = ASSET_TYPES[extname(file).toLowerCase()];
    const bytes = type === undefined ? undefined : read(file);
    return bytes === undefined
      ? undefined
      : `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;
  });
