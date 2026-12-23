// Entry of a guest's page of a shared draft, served by the door as `/assets/guest.js`: the shared
// draft as the host shows it, and the studio's theme for the frames.

import { startGuestPage } from './guest/page.ts';
import { mountFrameTones } from './ui/frame-tones.ts';
import { mountViewSettings } from './ui/view-settings.ts';

mountViewSettings();
mountFrameTones();
const main = document.querySelector('main');
if (main) startGuestPage(main);
