// Entry of the player's script, served as `/assets/play.js`: a press on a linked element goes to
// its target, the back button, and the page loads itself again when its build ends or its links
// change. Without it the page shows the screen and its bar's links work.

import { startPlayer } from './play/player.ts';
import { mountBarStatus } from './shell/bar-status.ts';
import { mountViewSettings } from './ui/view-settings.ts';

mountViewSettings();
mountBarStatus();
const main = document.querySelector('main[data-play]');
if (main instanceof HTMLElement) startPlayer(main);
