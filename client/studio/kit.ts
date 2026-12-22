// Entry of the kit pages' script, served as `/assets/kit.js`. The pages work without it.

import { startKitPage } from './kit/page.ts';
import { mountBarStatus } from './shell/bar-status.ts';
import { mountMenus } from './shell/menus.ts';
import { mountSearch } from './start/search.ts';
import { mountCopyButtons } from './ui/copy.ts';
import { mountFrameTones } from './ui/frame-tones.ts';
import { mountViewSettings } from './ui/view-settings.ts';

mountViewSettings();
mountCopyButtons();
mountFrameTones();
mountBarStatus();
mountSearch();
const main = document.querySelector('main');
if (main) {
  // The library's "Learn a kit" and a kit's menu of kits: a click outside closes them, Esc too.
  const menus = mountMenus(main);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menus.closeAll(true)) event.preventDefault();
  });
  if (main.dataset.kit !== undefined) startKitPage(main);
}
