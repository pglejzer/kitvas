// The search of a library page (markup: `src/studio/pages/library/`). Typing filters as it goes,
// with no request: everything in the body with `data-search` words stays when every typed word is
// in them, case and accents aside, the folded rest of a group with a hit is opened, and one line
// says when nothing matches. Escape in the field clears it. The page's body is swapped in place
// (`trash/gallery-swap.ts`), so the work is looked at again whenever the page's nodes change.
// Without the script the field does nothing and everything shows.

/** Lower case, accents taken off: `Café` and `cafe` are the same word. */
export function normalise(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** The typed words, normalised; none for an empty or blank query. */
export function wordsOf(query: string): string[] {
  return normalise(query)
    .split(/\s+/)
    .filter((word) => word !== '');
}

/** Whether every typed word is somewhere in `haystack`; an empty query matches everything. */
export function matches(query: string, haystack: string): boolean {
  const words = wordsOf(query);
  if (words.length === 0) return true;
  const text = normalise(haystack);
  return words.every((word) => text.includes(word));
}

const FIELD = '[data-library-search]';
const BODY = '[data-library-body]';
/** Marks a folded rest the search opened, so that only that one is shut again. */
const OPENED = 'data-search-opened';

/** What the search needs of a group's folded rest (`details.lib-more`). */
export type Folded = {
  open: boolean;
  querySelector(selector: string): unknown;
  hasAttribute(name: string): boolean;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
};

/** A folded rest opens while it holds a hit, and shuts again after unless the person had it open. */
export function openFolded(rests: Iterable<Folded>, searching: boolean): void {
  for (const rest of rests) {
    const hit = searching && rest.querySelector('[data-search]:not([hidden])') !== null;
    if (hit && !rest.open) {
      rest.open = true;
      rest.setAttribute(OPENED, '');
    } else if (!hit && rest.hasAttribute(OPENED)) {
      rest.open = false;
      rest.removeAttribute(OPENED);
    }
  }
}

/** Shows what the field's words match and hides the rest; every write is made only on a change. */
function apply(): void {
  const body = document.querySelector<HTMLElement>(BODY);
  if (!body) return;
  const field = document.querySelector<HTMLInputElement>(FIELD);
  const query = field?.value ?? '';
  const searching = wordsOf(query).length > 0;
  if (body.hasAttribute('data-searching') !== searching) {
    body.toggleAttribute('data-searching', searching);
  }
  let shown = 0;
  for (const card of body.querySelectorAll<HTMLElement>('[data-search]')) {
    const hit = matches(query, card.dataset.search ?? '');
    if (card.hidden === hit) card.hidden = !hit;
    if (hit) shown += 1;
  }
  openFolded(body.querySelectorAll<HTMLDetailsElement>('.lib-more'), searching);
  const none = body.querySelector<HTMLElement>('[data-search-empty]');
  const nothing = searching && shown === 0;
  if (none && none.hidden === nothing) none.hidden = !nothing;
}

export function mountSearch(): void {
  document.addEventListener('input', (event) => {
    if (event.target instanceof Element && event.target.matches(FIELD)) apply();
  });
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (event.key !== 'Escape' || !(target instanceof HTMLInputElement)) return;
    if (!target.matches(FIELD) || target.value === '') return;
    target.value = '';
    event.preventDefault();
    apply();
  });
  const page = document.querySelector('main');
  if (page) new MutationObserver(apply).observe(page, { childList: true, subtree: true });
  apply();
}
