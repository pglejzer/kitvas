// build/html/index.html. Classic scripts, so the page also opens from disk.

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** A draft's page loads its vendor part, then its own part (ADR 0102). */
export const DRAFT_SCRIPTS = ['vendor.js', 'index.js'] as const;

type Page = {
  title: string;
  /** Files of `build/js`, run in this order. */
  scripts: readonly string[];
};

export function pageHtml({ title, scripts }: Page): string {
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    '<style>body { margin: 0; }</style>',
    '<link rel="stylesheet" href="../css/index.css">',
    '</head>',
    '<body>',
    '<div id="root"></div>',
    ...scripts.map((script) => `<script src="../js/${script}"></script>`),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
