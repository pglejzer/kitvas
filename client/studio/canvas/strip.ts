// The zoom pill at the canvas's bottom right (`div[data-dock="zoom"]`; plan 15, task B; plan 18,
// task A): −, a typed percent, +, and a menu with Fit, Selection, 50 %, 100 % and 200 % that opens
// upwards. Before −, Top of the page (`toTop`). Plan 31: Back at the pill's start after a jump,
// and the saved views in the menu (Save view, then each by name: a jump there, rename, delete), kept
// per draft (`views.ts`). It only asks; `canvas.ts` zooms and moves.

import { text } from '../edit/texts.ts';
import { icon, iconButton } from '../ui/icon.ts';
import {
  browserStorage,
  freeName,
  MAX_NAME,
  MAX_SAVED,
  readSaved,
  type SavedView,
  type View,
  writeSaved,
} from './views.ts';
import { MAX_ZOOM, MIN_ZOOM, parsePercent, percentOf } from './zoom.ts';

export type StripActions = {
  step(direction: 1 | -1): void;
  set(zoom: number): void;
  fit(): void;
  /** The page in every card back to its start. */
  top(): void;
  selection(): void;
  /** Whether "Selection" has something to zoom to. */
  hasSelection(): boolean;
  /** Back to the view before the last jump. */
  back(): void;
  /** The view shown, which Save view keeps. */
  view(): View;
  /** A saved view was chosen: a jump there. */
  jump(to: View): void;
};

export type Strip = {
  /** Shows the zoom; `fitted` while the canvas is in Fit. */
  show(zoom: number, fitted: boolean): void;
  /** Shows Back while there is a view to go back to. */
  canBack(on: boolean): void;
};

/** The zooms the menu offers besides Fit and Selection. */
const MENU_ZOOMS = [0.5, 1, 2] as const;

/** Key names, not sentences: the same on every keyboard but for the command key. */
function commandKey(): string {
  const platform = typeof navigator === 'undefined' ? '' : navigator.platform;
  return /mac|iphone|ipad/i.test(platform) ? 'Cmd' : 'Ctrl';
}

function menuItem(label: string, keys: string | null, onClick: () => void): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = 'k-menu-item';
  const name = document.createElement('span');
  name.textContent = label;
  node.append(name);
  if (keys !== null) {
    const hint = document.createElement('kbd');
    hint.className = 'k-kbd';
    hint.textContent = keys;
    node.append(hint);
  }
  node.addEventListener('click', onClick);
  return node;
}

/** `slug`: the draft whose saved views the menu lists. */
export function mountStrip(host: HTMLElement | null, actions: StripActions, slug: string): Strip {
  if (!host) return { show() {}, canBack() {} };
  let shown = 1;

  const back = iconButton('arrow-left', text('canvas.views.back'));
  back.hidden = true;
  back.addEventListener('click', () => actions.back());
  const top = iconButton('arrow-up', text('canvas.top'));
  top.addEventListener('click', () => actions.top());
  const out = iconButton('minus', text('zoom.out'));
  out.addEventListener('click', () => actions.step(-1));
  const more = iconButton('plus', text('zoom.in'));
  more.addEventListener('click', () => actions.step(1));

  const level = document.createElement('input');
  level.type = 'text';
  level.className = 'k-field pill-level';
  level.inputMode = 'decimal';
  level.autocomplete = 'off';
  level.spellcheck = false;
  level.setAttribute('aria-label', text('zoom.level'));
  level.value = percentOf(shown);
  const commit = (): void => {
    const typed = parsePercent(level.value);
    // Nothing a zoom can be made of: the field shows the zoom again.
    level.value = percentOf(typed ?? shown);
    if (typed !== null) actions.set(typed);
  };
  level.addEventListener('change', commit);
  level.addEventListener('focus', () => level.select());
  level.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Escape') {
      level.value = percentOf(shown);
      level.blur();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      actions.step(event.key === 'ArrowUp' ? 1 : -1);
      // `show` leaves a focused field alone; this step is the field's own.
      level.value = percentOf(shown);
    }
  });

  const menu = document.createElement('details');
  menu.className = 'pill-menu';
  const summary = document.createElement('summary');
  summary.className = 'k-icon-btn';
  summary.setAttribute('aria-label', text('zoom.menu'));
  summary.title = text('zoom.menu');
  summary.append(icon('chevron-up'));
  const list = document.createElement('div');
  list.className = 'k-pop k-menu pill-list';
  const choose = (run: () => void) => (): void => {
    menu.open = false;
    summary.focus();
    run();
  };
  const fit = menuItem(text('zoom.fit'), 'Shift+1', choose(actions.fit));
  const selection = menuItem(text('zoom.selection'), 'Shift+2', choose(actions.selection));
  const fixed = MENU_ZOOMS.map((zoom) =>
    menuItem(
      percentOf(zoom),
      zoom === 1 ? `${commandKey()}+0` : null,
      choose(() => actions.set(zoom)),
    ),
  );

  // The saved views: read once, kept in memory, written on each change.
  let saved = readSaved(slug, browserStorage);
  const views = document.createElement('div');
  views.className = 'pill-views';
  const keep = (next: SavedView[]): void => {
    saved = next;
    writeSaved(slug, saved, browserStorage);
    drawViews();
  };
  const save = menuItem(text('canvas.views.save'), null, () => {
    const name = freeName(saved, (n) => text('canvas.views.name', { n }));
    keep([...saved, { name, ...actions.view() }]);
  });

  /** The name becomes a field: Enter or leaving it keeps what was typed, Esc the name it had. */
  function rename(index: number, name: HTMLElement): void {
    const field = document.createElement('input');
    field.type = 'text';
    field.className = 'k-field pill-view-name';
    field.maxLength = MAX_NAME;
    field.value = saved[index]?.name ?? '';
    field.setAttribute('aria-label', text('canvas.views.rename'));
    let done = false;
    const finish = (typed: boolean): void => {
      if (done) return;
      done = true;
      const named = field.value.trim();
      if (!typed || named === '') {
        drawViews();
        return;
      }
      keep(saved.map((one, at) => (at === index ? { ...one, name: named } : one)));
    };
    field.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        finish(true);
      } else if (event.key === 'Escape') {
        // The menu stays open: only the renaming ends.
        event.preventDefault();
        event.stopPropagation();
        finish(false);
      }
    });
    field.addEventListener('blur', () => finish(true));
    name.replaceWith(field);
    field.focus();
    field.select();
  }

  function viewRow(one: SavedView, index: number): HTMLElement {
    const row = document.createElement('div');
    row.className = 'pill-view';
    const name = menuItem(
      one.name,
      null,
      choose(() => actions.jump(one)),
    );
    const renaming = iconButton('text', text('canvas.views.rename'));
    renaming.addEventListener('click', () => rename(index, name));
    const remove = iconButton('trash', text('canvas.views.delete'));
    remove.addEventListener('click', () => {
      keep(saved.filter((_, at) => at !== index));
      save.focus();
    });
    row.append(name, renaming, remove);
    return row;
  }

  function drawViews(): void {
    save.disabled = saved.length >= MAX_SAVED;
    const rows: HTMLElement[] = saved.map(viewRow);
    if (rows.length === 0) {
      const none = document.createElement('p');
      none.className = 'k-meta pill-views-empty';
      none.textContent = text('canvas.views.empty');
      rows.push(none);
    }
    views.replaceChildren(...rows);
  }
  drawViews();

  const line = document.createElement('div');
  line.className = 'k-menu-sep';
  list.append(fit, selection, ...fixed, line, save, views);
  menu.append(summary, list);
  menu.addEventListener('toggle', () => {
    if (menu.open) selection.disabled = !actions.hasSelection();
  });
  menu.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu.open) return;
    event.stopPropagation();
    menu.open = false;
    summary.focus();
  });
  // A click anywhere else closes the menu, as a menu does.
  document.addEventListener('pointerdown', (event) => {
    if (menu.open && event.target instanceof Node && !menu.contains(event.target)) {
      menu.open = false;
    }
  });

  host.replaceChildren(back, top, out, level, more, menu);

  return {
    show(zoom, fitted) {
      shown = zoom;
      // A half-typed value stays while the person is in the field.
      if (document.activeElement !== level) level.value = percentOf(zoom);
      out.disabled = zoom <= MIN_ZOOM;
      more.disabled = zoom >= MAX_ZOOM;
      host.toggleAttribute('data-fit', fitted);
      fit.setAttribute('aria-pressed', String(fitted));
    },
    canBack(on) {
      back.hidden = !on;
    },
  };
}
