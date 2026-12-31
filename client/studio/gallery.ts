// Entry of the script of the start page and of `/sketches`, served as `/assets/gallery.js`: the search, the menus, and the
// list takes the studio's new version of itself once any build or check has ended or the flows
// changed, so pictures, statuses and flows stay current. The page works without it.

import { onStudioEvent, reloadWhenJobsEnd } from './live/live.ts';
import { mountBarStatus } from './shell/bar-status.ts';
import { mountMenus } from './shell/menus.ts';
import { mountSearch } from './start/search.ts';
import { mountStartSwitch } from './start/switch.ts';
import { swapGallery } from './trash/gallery-swap.ts';
import { mountTrash } from './trash/mount.ts';
import { mountCopyButtons } from './ui/copy.ts';
import { mountViewSettings } from './ui/view-settings.ts';

mountViewSettings();
mountCopyButtons();
mountBarStatus();
mountStartSwitch();
mountSearch();
// The page's menus are the bar's `details` menu: one open at a time, a click outside closes it, Esc too.
const main = document.querySelector('main');
if (main) {
  const menus = mountMenus(main);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menus.closeAll(true)) event.preventDefault();
  });
}
// The page of a draft that is in the trash loads this script too: Restore is worked here, and a
// swap of a page that is no library loads it again.
mountTrash();
const update = (): void => void swapGallery();
reloadWhenJobsEnd(
  () => true,
  () => false,
  update,
);
// A change of a draft's links or of the project's flows shows on the cards and the flows view.
onStudioEvent((event) => {
  if (event.event === 'flows') update();
});
