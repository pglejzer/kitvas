// The published page of a draft as files for claude.ai: the texts as they go up, claude.ai's limits
// and what it says it cannot review. Pure: `app/claude/prepare.ts` reads and writes the files.

/**
 * A build's page keeps its pictures one folder up; the package keeps them beside the page.
 * claude.ai writes `data-theme` on the root for the viewer's own theme, and a kit that reads that
 * attribute would take it for the draft's.
 */
export const pageText = (text: string): string =>
  text
    .replaceAll('../img/', 'img/')
    .replaceAll('data-theme', 'data-kit-theme')
    .replaceAll('dataset.theme', 'dataset.kitTheme');

export const CLAUDE_LIMITS = { file: 32 * 1024 * 1024, all: 64 * 1024 * 1024, files: 256 };

const UNREVIEWED_PICTURE = /\.(?:avif|heic|heif)$/i;
/** "Several hundred" in Anthropic's words, read 2027-01-01. */
const MANY_ADDRESSES = 200;
/** A `data:` address as a quoted string of a script or a sheet, or bare in a sheet's `url()`. */
const DATA_ADDRESS = /(["'`])data:(?:\\.|(?!\1)[^\\\n])*\1|url\(data:[^)\n]*\)/g;

const manyAddresses = (text: string): boolean =>
  new Set(Array.from(text.matchAll(DATA_ADDRESS), (match) => match[0])).size >= MANY_ADDRESSES;

/** The paths of the package claude.ai cannot review. */
export const unreviewedOf = (files: readonly { path: string; text?: string }[]): string[] =>
  files
    .filter(
      ({ path, text }) =>
        UNREVIEWED_PICTURE.test(path) || (text !== undefined && manyAddresses(text)),
    )
    .map(({ path }) => path);
