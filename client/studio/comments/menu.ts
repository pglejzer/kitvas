// The comments' one menu: by the button that opened it or at a place of the page, worked by pointer
// and by arrow keys.

import type { IconName } from '../../../src/studio/pages/icons/paths.ts';
import { clampToView } from '../canvas/page-place.ts';
import { icon } from '../ui/icon.ts';
import { make } from '../ui/make.ts';

export type Choice = { label: string; icon?: IconName; run(): void };

export type Menu = {
  /** A `popover="auto"`; its owner puts it on the page once. */
  root: HTMLElement;
  /** Opens by a button, or at a place of the page. A line stands between two groups; an empty group is left out. */
  open(by: HTMLElement | { x: number; y: number }, ...groups: readonly (readonly Choice[])[]): void;
  close(): void;
  opened(): boolean;
};

/** The space between the menu and its button. */
const GAP = 4;

export function createMenu(): Menu {
  const root = make('div', 'k-pop k-menu comments-menu');
  root.popover = 'auto';
  root.setAttribute('role', 'menu');
  let items: HTMLButtonElement[] = [];

  const opened = (): boolean => root.matches(':popover-open');
  const close = (): void => {
    if (opened()) root.hidePopover();
  };

  root.addEventListener('keydown', (event) => {
    const from = items.indexOf(document.activeElement as HTMLButtonElement);
    const places: Record<string, number> = {
      Home: 0,
      End: items.length - 1,
      ArrowDown: (from + 1) % items.length,
      ArrowUp: (from - 1 + items.length) % items.length,
    };
    const to = places[event.key];
    if (to === undefined) return;
    event.preventDefault();
    items[to]?.focus();
  });
  // A press inside a frame never reaches this page: the focus going into the frame closes the menu.
  window.addEventListener('blur', close);

  return {
    root,
    open(by, ...groups) {
      const shown = groups.filter((group) => group.length > 0);
      const icons = shown.some((group) => group.some((choice) => choice.icon !== undefined));
      items = [];
      const nodes: HTMLElement[] = [];
      for (const group of shown) {
        if (nodes.length > 0) {
          const line = make('div', 'k-menu-sep');
          line.setAttribute('role', 'separator');
          nodes.push(line);
        }
        for (const choice of group) {
          const item = make('button', 'k-menu-item');
          item.type = 'button';
          item.setAttribute('role', 'menuitem');
          if (choice.icon !== undefined) item.append(icon(choice.icon));
          else if (icons) item.append(make('span', 'comments-menu-gap'));
          item.append(make('span', '', choice.label));
          item.addEventListener('click', () => {
            close();
            choice.run();
          });
          items.push(item);
          nodes.push(item);
        }
      }
      root.replaceChildren(...nodes);
      if (!opened()) root.showPopover();
      const size = { width: root.offsetWidth, height: root.offsetHeight };
      const view = { width: window.innerWidth, height: window.innerHeight };
      let at: { x: number; y: number };
      if ('x' in by) at = by;
      else {
        const box = by.getBoundingClientRect();
        const below = box.bottom + GAP;
        const above = below + size.height > view.height;
        at = { x: box.right - size.width, y: above ? box.top - size.height - GAP : below };
      }
      const { x, y } = clampToView(at, size, view);
      root.style.setProperty('left', `${x}px`);
      root.style.setProperty('top', `${y}px`);
      items[0]?.focus();
    },
    close,
    opened,
  };
}
