// Entry of the sketches page's script, served as `/assets/sketches.js`: the choice goes to the AI
// tool, and the page loads itself again when its build ends. Without it both views' links work.

import { reloadWhenJobsEnd } from './live/live.ts';
import { mountBarStatus } from './shell/bar-status.ts';
import { mountChoose } from './sketches/choose.ts';
import { mountViewSettings } from './ui/view-settings.ts';

mountViewSettings();
mountBarStatus();
const main = document.querySelector('main[data-sketches]');
if (main instanceof HTMLElement) {
  const slug = main.dataset.slug ?? '';
  mountChoose(main, slug);
  reloadWhenJobsEnd((ended) => ended === slug);
}
