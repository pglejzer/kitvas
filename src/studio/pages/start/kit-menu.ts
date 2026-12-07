// The kit menu of the start page's head row: a `details` of links, one a kit that a draft names,
// each with its count, so the list works without the page's script. A kit that cannot be read is
// named by its id, with a note as the link's title. The markup (`gallery-kits`, `bar-menu`,
// `aria-current`) is the contract with the skin and `client/studio/gallery.ts`: change both together.

import { type KitStore, loadKit } from '../../../kit/index.ts';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import { type KitChoice, kitHref } from '../../views/start.ts';
import { type Html, html } from '../html.ts';
import { icon } from '../icons/icon.ts';

export type KitMenuInput = {
  t: Translate;
  kits: KitStore;
  /** The kits the drafts name, in menu order. */
  choices: readonly KitChoice[];
  /** The kit the address asks for; `null` for every kit. */
  chosen: string | null;
  /** How many drafts "All kits" holds. */
  all: number;
  show: 'all' | 'attention';
};

/** The kit in the project, as far as the page needs it; `null` when it is not there or not valid. */
export function readKit(kits: KitStore, id: string): { name: string; version: string } | null {
  try {
    const { kit } = loadKit(kits, id);
    return { name: kit.name, version: kit.version };
  } catch (error) {
    if (error instanceof KitvasError) return null;
    throw error;
  }
}

/** The words a search looks in: the kit's name and id are in it besides the card's own. */
export function kitWords(kits: KitStore, id: string | null): string {
  if (id === null) return '';
  const kit = readKit(kits, id);
  return kit === null ? id : `${kit.name} ${id}`;
}

/** The kit's name, or its id when the kit is gone from the project. */
export function kitName(kits: KitStore, id: string): { name: string; gone: boolean } {
  const kit = readKit(kits, id);
  return kit === null ? { name: id, gone: true } : { name: kit.name, gone: false };
}

/** The menu; nothing when the drafts use fewer than two kits. */
export function kitMenu(input: KitMenuInput): Html {
  const { t, kits, choices, chosen, show } = input;
  if (choices.length < 2) return html``;
  const link = (
    href: string,
    name: string,
    count: number,
    note: string,
    current: boolean,
  ): Html => {
    const mark = current ? html` aria-current="true"` : '';
    const title = note === '' ? '' : html` title="${note}"`;
    return html`<a class="k-menu-item" href="${href}"${mark}${title}><span>${name}</span><span class="k-meta">${count}</span></a>`;
  };
  const items = choices.map((choice) => {
    const { name, gone } = kitName(kits, choice.id);
    const note = gone ? t('studio.gallery.kit.gone') : '';
    return link(kitHref(show, choice.id), name, choice.count, note, choice.id === chosen);
  });
  const everyKit = t('studio.gallery.kit.all');
  const shown = chosen === null ? everyKit : kitName(kits, chosen).name;
  return html`<details class="bar-menu gallery-kits"><summary class="k-btn">${t('studio.gallery.kit.button', { name: shown })}${icon('chevron-down')}</summary><div class="k-pop k-menu bar-list" aria-label="${t('studio.gallery.kit.menu')}">${link(kitHref(show, null), everyKit, input.all, '', chosen === null)}${items}</div></details>`;
}
