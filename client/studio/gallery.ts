// Entry of the gallery's script, served as `/assets/gallery.js`: the search and fold of the drafts,
// the kit menu, and the page loads itself again once any build or check has ended or the flows
// changed, so pictures, statuses and flows stay current. It works without it.

import { onStudioEvent, reloadWhenJobsEnd } from './live/live.ts';
import { mountBarStatus } from './shell/bar-status.ts';
import { mountMenus } from './shell/menus.ts';
import { mountFold } from './start/fold.ts';
import { mountSearch } from './start/search.ts';
import { mountStartSwitch } from './start/switch.ts';
import { mountTrash } from './trash/mount.ts';
import { mountCopyButtons } from './ui/copy.ts';
import { mountViewSettings } from './ui/view-settings.ts';

mountViewSettings();
mountCopyButtons();
mountBarStatus();
mountStartSwitch();
mountFold();
mountSearch();
// The kit menu is the bar's `details` menu: one open at a time, a click outside closes it, Esc too.
const main = document.querySelector('main');
if (main) {
  const menus = mountMenus(main);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menus.closeAll(true)) event.preventDefault();
  });
}
// The page of a draft that is in the trash loads this script too: Restore is worked here.
mountTrash();
reloadWhenJobsEnd(() => true);
// A change of a draft's links or of the project's flows shows on the cards and the flows list.
onStudioEvent((event) => {
  if (event.event === 'flows') location.reload();
});
