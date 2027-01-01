// A page of a build, and of a published draft. Classic scripts, so the page also opens from disk.

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** A draft's page loads its vendor part, then its own part (ADR 0102). */
export const DRAFT_SCRIPTS = ['../js/vendor.js', '../js/index.js'] as const;

type Page = {
  title: string;
  /** Addresses of the scripts, run in this order. */
  scripts: readonly string[];
  /** The sheet's address; a build's own by default. */
  style?: string;
  meta?: { name: string; content: string } | undefined;
};

export function pageHtml({ title, scripts, style = '../css/index.css', meta }: Page): string {
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    ...(meta
      ? [`<meta name="${escapeHtml(meta.name)}" content="${escapeHtml(meta.content)}">`]
      : []),
    '<style>body { margin: 0; }</style>',
    `<link rel="stylesheet" href="${style}">`,
    '</head>',
    '<body>',
    '<div id="root"></div>',
    ...scripts.map((script) => `<script src="${script}"></script>`),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
