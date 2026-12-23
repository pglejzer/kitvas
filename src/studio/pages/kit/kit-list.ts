// The kits as the pages list them: the cards of `/kit` and the menu of kits on a kit's page.

import { type FlatToken, type KitSource, type KitStore, readKit } from '../../../kit/index.ts';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import { type Html, html } from '../html.ts';
import { icon } from '../icons/icon.ts';

export type Entry =
  | {
      id: string;
      kind: 'kit';
      name: string;
      version: string;
      source: KitSource;
      components: number;
      problems: number;
      tokens: readonly FlatToken[];
    }
  | { id: string; kind: 'unreadable' };

export function entries(kits: KitStore): Entry[] {
  return kits.list().map((id): Entry => {
    try {
      const { kit, issues, tokens } = readKit(kits, id);
      return {
        tokens,
        id,
        kind: 'kit',
        name: kit.name,
        version: kit.version,
        source: kit.source,
        components: kit.components.length,
        problems: issues.length,
      };
    } catch (error) {
      if (!(error instanceof KitvasError)) throw error;
      return { id, kind: 'unreadable' };
    }
  });
}

/** The menu of every kit on a kit's page; `current` is the one shown. */
export function kitSwitch(
  t: Translate,
  rows: Entry[],
  current: { id: string; name: string },
): Html {
  const items = rows.map((entry) => {
    const here = entry.id === current.id ? html` aria-current="page"` : '';
    const name = entry.kind === 'kit' ? entry.name : entry.id;
    const note = entry.kind === 'kit' ? entry.components : t('studio.kit.unreadable');
    return html`<a class="k-menu-item" href="/kit/${entry.id}"${here}><span class="k-clip">${name}</span><span class="k-meta">${note}</span></a>`;
  });
  return html`<details class="bar-menu kit-menu"><summary class="k-btn"><span class="k-clip">${current.name}</span>${icon('chevron-down')}</summary><div class="k-pop k-menu bar-list" aria-label="${t('studio.kit.title')}">${items}</div></details>`;
}
