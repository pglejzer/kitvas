// A draft builds into two classic scripts (ADR 0102). `build/js/vendor.js` holds every module from
// outside the version's `src/` folder (React, the kit, kitvas's runtimes) and is built again only
// when its key changes; `build/js/index.js` holds the draft's own modules and reads the others from
// the vendor part when it runs. The first lines of `index.js` tie the two together and hand the
// page's runtimes what they read of the draft.

/** Where the vendor part leaves its key, React Refresh and the namespaces of its modules, by id. */
export const VENDOR_GLOBAL = '__KITVAS_VENDOR__';

/** The element ids for the JSX dev runtime (`client/jsx/`), which reads them when it is called. */
export const idsLine = (ids: Readonly<Record<string, string>>): string =>
  `globalThis.__KITVAS_IDS__ = ${JSON.stringify(ids)};`;

export type DraftBanner = {
  /** The key of the vendor part the draft part was built for. */
  key: string;
  /** A name for the draft part's text: the same name, the same scripts. */
  script: string;
  /** A stamp of the entry: a frame refreshes into its render a script on its own entry alone. */
  entry: string;
  ids: Readonly<Record<string, string>>;
};

/** How many lines `draftBanner` writes. */
const BANNER_LINES = 3;

/**
 * The first lines of `index.js`. On a page whose vendor part has another key it throws before any
 * of its modules runs: a swap then gets no bundle and answers `failed` (ADR 0058), and the page is
 * loaded again with both parts. Then the script says what it is (`__KITVAS_SCRIPT__`): its name, so
 * a build that changed only the sheets is taken without a script, and its vendor key and entry, so
 * a frame knows a script it can refresh into its render (`client/frame/page/swap.ts`). The first
 * script of a page sets the element ids; the frame sets them for each script it takes later, so a
 * script that ran and was not taken never changes them.
 */
export function draftBanner({ key, script, entry, ids }: DraftBanner): string {
  return [
    `if (globalThis.${VENDOR_GLOBAL}?.key !== ${JSON.stringify(key)}) throw new Error("kitvas: this index.js was built for another vendor.js");`,
    `globalThis.__KITVAS_SCRIPT__ = ${JSON.stringify({ name: script, key, entry, ids })};`,
    'globalThis.__KITVAS_IDS__ ??= globalThis.__KITVAS_SCRIPT__.ids;',
  ].join('\n');
}

/** The draft part's own text in an `index.js` that `draftBanner` starts; `undefined` for none. */
export function draftBody(js: string): string | undefined {
  const lines = js.split('\n');
  return lines.length > BANNER_LINES ? lines.slice(BANNER_LINES).join('\n') : undefined;
}
