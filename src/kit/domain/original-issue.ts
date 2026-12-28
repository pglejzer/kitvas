// What an original of a `code` kit may hold (ADR 0093): a fragment of markup, with nothing that runs
// or reaches outside the page. Every original passes it before it is opened or written.

/** An original over this many characters is refused. */
export const ORIGINAL_MAX = 200_000;

const REFUSED_TAGS =
  'html|head|body|script|style|link|iframe|object|embed|base|meta|frame|frameset|applet';
/** The sheets an element's own tree starts with: they reach nothing outside that tree. */
const TREE_SHEETS =
  /(<template shadowrootmode="open">)(?:<style>[^<]*(?:<(?!\/style)[^<]*)*<\/style>)+/gi;
const ADDRESS_ATTRIBUTES = 'src|href|srcset|action|formaction|poster|data|ping|background';

/** Why an original is not a fragment kitvas may open, in English; undefined when it is one. */
export function originalIssue(markup: string): string | undefined {
  if (markup.length > ORIGINAL_MAX) return `it is over ${ORIGINAL_MAX} characters`;
  if (/<!doctype/i.test(markup)) return 'it holds a doctype';
  if (!/<[A-Za-z]/.test(markup)) return 'it holds no element';
  const tag = new RegExp(`<\\s*(${REFUSED_TAGS})(?![\\w-])`, 'i').exec(
    markup.replace(TREE_SHEETS, '$1'),
  )?.[1];
  if (tag !== undefined) return `it holds a <${tag.toLowerCase()}> tag`;
  const handler = /<[^>]*?[\s"'/](on[a-z]+)\s*=/i.exec(markup)?.[1];
  if (handler !== undefined) return `it holds the attribute "${handler.toLowerCase()}"`;
  if (/javascript\s*:/i.test(markup)) return 'it holds a javascript: address';
  const outside = new RegExp(
    `(?:\\b(?:${ADDRESS_ATTRIBUTES})\\s*=\\s*["']?\\s*|url\\(\\s*["']?\\s*|@import\\s*["']\\s*)(?:[a-z][a-z0-9+.-]*:)?//`,
    'i',
  );
  if (outside.test(markup)) return 'it holds an outside address';
  return undefined;
}
