// What a stored image must be (spec 4c, goal 10): its bytes match its type, and its stored name is
// safe and unique. Pure. The studio's upload and `rework images` both keep their files by these
// rules; nothing a person or a page typed reaches a path except through `safeImageName`.

/** The largest image file, in bytes. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Accepted types, by media type: the extension the stored file gets. SVG is refused (script). */
export const IMAGE_TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
} as const;
export type ImageType = keyof typeof IMAGE_TYPES;

const startsWith = (bytes: Uint8Array, head: readonly number[], at = 0): boolean =>
  head.every((byte, index) => bytes[at + index] === byte);

const ascii = (text: string): number[] => [...text].map((char) => char.charCodeAt(0));

/** The first bytes of each format; a file is what these say it is, whatever its name or type. */
export function sniffImageType(bytes: Uint8Array): ImageType | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, ascii('GIF87a')) || startsWith(bytes, ascii('GIF89a'))) return 'image/gif';
  if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)) return 'image/webp';
  // `ftyp`, then a brand: `avif` (a still) or `avis` (a sequence).
  if (startsWith(bytes, ascii('ftyp'), 4)) {
    if (startsWith(bytes, ascii('avif'), 8) || startsWith(bytes, ascii('avis'), 8)) {
      return 'image/avif';
    }
  }
  return null;
}

/** The most characters of a stored name before its extension. */
const MAX_STEM = 60;

/**
 * A file name made from the person's: lower case, `a-z`, `0-9` and `-` only, the extension of the
 * type, and `-2`, `-3` and on when `taken` (compared without case) already holds the name.
 */
export function safeImageName(name: string, type: ImageType, taken: Iterable<string>): string {
  const extension = IMAGE_TYPES[type];
  const base = name.split(/[\\/]/).pop() ?? '';
  const dot = base.lastIndexOf('.');
  const stem = (dot > 0 ? base.slice(0, dot) : base)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_STEM)
    .replace(/-+$/g, '');
  const used = new Set([...taken].map((file) => file.toLowerCase()));
  const root = stem === '' ? 'image' : stem;
  let file = `${root}.${extension}`;
  for (let count = 2; used.has(file); count += 1) file = `${root}-${count}.${extension}`;
  return file;
}
