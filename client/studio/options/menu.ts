// The Options pill and its menu on the canvas (plan 25), the script of `src/studio/pages/draft/
// options-menu.ts`. The page works without it: every value is a link. With it a click on a value
// switches the frames in place (`choice.ts`), the address and the page's own links follow, and the
// menu, the pill's dot and the caption above each card are drawn again. The menu stays open after a
// pick (`canvas/pill-menus.ts` gives it the keyboard), so values are tried one after another; a
// switch never reloads a frame, so a selection, a lock and a note stay.

import {
  choiceFromQuery,
  choiceToQuery,
  type DraftOption,
  defaultChoice,
  OPTION_ID,
  OPTION_VALUE,
} from '../../../src/shared/values/options.ts';
import type { CardSource } from '../canvas/card-list.ts';
import { isPlainClick } from '../clicks.ts';
import type { Store } from '../edit/store.ts';
import { text } from '../edit/texts.ts';
import { type Frame, sendOptions } from '../frames.ts';
import {
  type ChoiceControl,
  createChoiceStore,
  keepsChoice,
  laidOver,
  optionsAddress,
  registerChoiceStore,
} from './choice.ts';
import { mountMakeDefault } from './default.ts';
import { captionWords, endParts } from './words.ts';

/** The options the server wrote into the menu: ids, labels, defaults and values. */
function optionsOfMenu(menu: HTMLElement): DraftOption[] {
  const found: DraftOption[] = [];
  for (const block of menu.querySelectorAll<HTMLElement>('[data-option]')) {
    const id = block.dataset.option;
    const fallback = block.dataset.default;
    if (id === undefined || fallback === undefined) continue;
    if (!OPTION_ID.test(id) || !OPTION_VALUE.test(fallback)) continue;
    const values = [...block.querySelectorAll<HTMLElement>('[data-value]')].flatMap((link) => {
      const value = link.dataset.value;
      if (value === undefined || !OPTION_VALUE.test(value)) return [];
      return [{ id: value, label: link.querySelector('span')?.textContent?.trim() ?? value }];
    });
    const label = block.getAttribute('aria-label') ?? id;
    found.push({ id, label, default: fallback, values });
  }
  return found;
}

export type OptionsPage = {
  control: ChoiceControl;
  /** The editor started: Make default is offered while Edit is on, on the latest version. */
  joinEditor(store: Store): void;
};

/** What the page gives the options: its frames, and its cards when it has a list of them. */
export type OptionsDeps = {
  /** Every card's frame (the width shown first); an empty list while none is there. */
  frames(): readonly Frame[];
  cards?: CardSource | undefined;
};

/**
 * Starts the options of a draft page; `undefined` for a version without options. The store is the
 * page's (`choiceStoreOf`), made before the editor starts so its panels find it.
 */
export function mountOptions(main: HTMLElement, deps: OptionsDeps): OptionsPage | undefined {
  const menu = main.querySelector<HTMLElement>('.pill-options');
  if (!menu) return undefined;
  const options = optionsOfMenu(menu);
  if (options.length === 0) return undefined;

  const control = createChoiceStore({
    options,
    initial: choiceFromQuery(options, new URL(location.href).searchParams),
    frames: deps.frames,
    send: sendOptions,
    address: {
      href: () => location.href,
      replace(href) {
        try {
          history.replaceState(history.state, '', href);
        } catch {
          // An address the browser would not take: the page keeps working, the address stays.
        }
      },
    },
  });
  registerChoiceStore(main, control);

  const dot = menu.querySelector<HTMLElement>('[data-options-off]');
  const end = menu.querySelector<HTMLElement>('[data-options-end]');
  const reset = menu.querySelector<HTMLButtonElement>('[data-options-reset]');
  const make = menu.querySelector<HTMLButtonElement>('[data-options-default]');
  /** Set once the editor is here; it decides whether Make default shows. */
  let offered: (() => boolean) | null = null;

  /** The links of the page's controls and Play keep the values: the address says them all. */
  function drawLinks(): void {
    const choice = control.get();
    const all = control.options();
    for (const link of main.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      if (link.hasAttribute('data-value')) continue;
      try {
        if (!keepsChoice(new URL(link.href).pathname, location.pathname)) continue;
        link.href = optionsAddress(link.href, all, choice);
      } catch {
        // A link the browser cannot read stays as the server wrote it.
      }
    }
    // The typed width goes by a form: its values go as hidden fields.
    for (const form of main.querySelectorAll<HTMLFormElement>('form[data-dock="view"]')) {
      for (const field of form.querySelectorAll('input[data-dock-option]')) field.remove();
      for (const [name, value] of choiceToQuery(all, choice)) {
        const field = document.createElement('input');
        field.type = 'hidden';
        field.name = name;
        field.value = value;
        field.dataset.dockOption = '';
        form.prepend(field);
      }
    }
  }

  /** The caption above each card names the values that differ. */
  function drawCaption(): void {
    const words = captionWords(control.options(), control.get(), text);
    for (const caption of main.querySelectorAll<HTMLElement>('.card-caption')) {
      let span = caption.querySelector<HTMLElement>('.opt-caption');
      if (!span) {
        span = document.createElement('span');
        span.className = 'opt-caption';
        caption.append(span);
      }
      if (span.textContent !== words) span.textContent = words;
    }
  }

  const draw = (): void => {
    const choice = control.get();
    const all = control.options();
    for (const block of menu.querySelectorAll<HTMLElement>('[data-option]')) {
      const id = block.dataset.option ?? '';
      for (const link of block.querySelectorAll<HTMLAnchorElement>('a[data-value]')) {
        const value = link.dataset.value ?? '';
        if (choice[id] === value) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
        link.href = optionsAddress(location.href, all, laidOver(all, choice, { [id]: value }));
      }
    }
    const differs = choiceToQuery(all, choice).length;
    if (dot) dot.hidden = differs === 0;
    const parts = endParts(differs, offered?.() ?? false);
    if (end) end.hidden = !parts.reset;
    if (make) make.hidden = !parts.make;
    drawLinks();
    drawCaption();
  };

  control.subscribe(draw);
  deps.cards?.onChange(drawCaption);
  draw();

  menu.addEventListener('click', (event) => {
    const link =
      event.target instanceof Element
        ? event.target.closest<HTMLAnchorElement>('a[data-value]')
        : null;
    if (!link || !isPlainClick(event)) return;
    const id = link.closest<HTMLElement>('[data-option]')?.dataset.option;
    const value = link.dataset.value;
    if (id === undefined || value === undefined) return;
    event.preventDefault();
    control.set({ [id]: value });
  });
  reset?.addEventListener('click', () => control.set(defaultChoice(control.options())));

  return {
    control,
    joinEditor(store) {
      const made = mountMakeDefault(main, main.dataset.draft ?? '', control, store);
      offered = made.offered;
      make?.addEventListener('click', () => {
        void made.run();
      });
      // The editor's store speaks on every hover: the menu is drawn again only when Make default
      // comes or goes.
      let shown = made.offered();
      store.subscribe(() => {
        const now = made.offered();
        if (now === shown) return;
        shown = now;
        draw();
      });
      draw();
    },
  };
}
