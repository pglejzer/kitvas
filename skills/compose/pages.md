# kitvas: several pages in one draft

Read by compose (steps 2 to 4). `KITVAS` is as in the skill that sent you here.

## When

The person chose several pages, or said so. One draft, one link, a menu that opens the pages. Screens that are drafts of their own already, or that the person wants apart, go by `flow.md`.

## The brief

Write `## Pages`: a line per page in the menu's order (id, name, address, what it is for, what the person can do there), then what goes from page to page. At most ten pages, one subject a page.

## Before the makers

- `v<N>/src/json/options.json`: the option `page`, a value per page, the first the default.
- `v<N>/src/json/shared.json`: the value `page` with the choices `start` (default) and the same page ids. What a person picks on one page and sees on another is a shared value too: at most 12 values in all, a text default at most 80 characters.
- The layout: every section belongs to one page, or to the frame (the top bar, the foot) that all pages share. The frame's sections stand first and last; the first free line of every other section is `On page <id>.` A page has its own first thing, one main action and its own state texts. The Idea leads on the first page; the others keep its look in a quieter form.
- Write `v<N>/src/tsx/pages.ts` as below; only `PATHS` differs from draft to draft.

```ts
// The pages of this draft: which one is open, the address of each, and what a press on a link does.
import { useEffect, useRef } from 'react';
import type { Options } from './options.ts';
import type { SetShared, Shared } from './shared.ts';

export type PageId = Options['page'];

/** The address of each page, the one its route gets in the project. */
const PATHS: Record<PageId, string> = { home: '/', prices: '/prices', contact: '/contact' };

export const pageHref = (page: PageId): string => `#${PATHS[page]}`;

/** The open page: the one a link opened, or the one the option names. */
export const pageOf = (shared: Shared, options: Options): PageId =>
  shared.page === 'start' ? options.page : shared.page;

/** Called once, in the section every page shares: a link with a `pageHref` opens its page. */
export function usePages(options: Options, shared: Shared, setShared: SetShared): void {
  const page = pageOf(shared, options);

  // The option opens its page; what the person picked stays.
  const option = useRef(options.page);
  useEffect(() => {
    if (option.current !== options.page) setShared({ page: 'start' });
    option.current = options.page;
  }, [options.page]);

  // Set by a press on a link: no other change of the page moves the window or the focus.
  const pressed = useRef(false);
  useEffect(() => {
    if (!pressed.current) return;
    pressed.current = false;
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('section:not([hidden]) h1')?.focus({ preventScroll: true });
  }, [page]);

  // Captured on `document`: a kit may stop the press at its link, and drawers hold links too. The
  // kit's handlers hear a press nobody answered (some drawers close only on one), then the page
  // opens. The path of the press holds a link inside a web component too.
  useEffect(() => {
    const press = (event: MouseEvent) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      const path = event.composedPath() as Element[];
      const href = path.find((one) => one.matches?.('a[href^="#/"]'))?.getAttribute('href');
      const next = (Object.keys(PATHS) as PageId[]).find((id) => pageHref(id) === href);
      if (!next) return;
      event.preventDefault();
      Object.defineProperty(event, 'defaultPrevented', { value: false });
      setTimeout(() => {
        if (next === page) return window.scrollTo(0, 0);
        pressed.current = true;
        // The frame's address belongs to the studio, so Back finds the page in the entry itself.
        history.replaceState({ page }, '');
        history.pushState({ page: next }, '');
        setShared({ page: next });
      });
    };
    const back = (event: PopStateEvent) => {
      // An entry without a page is a jump to a place on the open one.
      if (event.state?.page) setShared({ page: event.state.page });
    };
    document.addEventListener('click', press, true);
    window.addEventListener('popstate', back);
    return () => {
      document.removeEventListener('click', press, true);
      window.removeEventListener('popstate', back);
    };
  });
}
```

## For `## shared` of the layout

Copy this paragraph there, so that it reaches every maker:

> A section of a page is `<section id="…" className="…" hidden={pageOf(shared, options) !== '<its page>'}>`, so it stays in the page while hidden and keeps what was typed. Its root class never sets `display`; lay out an element inside. The frame's section calls `usePages(options, shared, setShared)` once and marks the open page's menu link with `aria-current="page"`. A link to a page is the kit's link or button with `href={pageHref('<id>')}`; its `onClick` (or `onPress`) never opens the page, it only sets a shared value the next page reads. A page the menu does not list has its own link back. Each page has one level 1 heading with `tabIndex={-1}`. All of `pageHref`, `pageOf` and `usePages` come from `pages.ts`. These rules win over R-COMPOSE-21 (the first section holds the page's level 1) and over the form of an address in R-CONTROL-13.

## Look and report

Read the shots of every page (`build/shots/<state>-<width>.page-<id>.png`). Press every menu link and then Back in the studio when a browser is at hand; otherwise say they were not pressed. The report names the pages and gives the one link. The check costs one more pass a page, and one more for each pair with a value of another option (such as `theme`).
