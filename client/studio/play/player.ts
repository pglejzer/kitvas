// The player (flows design, "The player"): one screen of a draft in one frame under a slim bar. The
// frame is told which elements lead somewhere and hands a press on one, or on a link to an address,
// to this page, which goes to the target's address, so the browser's back works and the address can
// be opened again. The page markup (`src/studio/pages/play/play-page.ts`) is the contract: change
// both together.

import { MAX_LINKS } from '../../channel/protocol.ts';
import { type Frame, frameMessage, sendLinks } from '../frames.ts';
import { onStudioEvent, reloadWhenJobsEnd } from '../live/live.ts';
import {
  addressAnswer,
  flowsChanged,
  pressAnswer,
  readPlayLinks,
  readPlayRoutes,
} from './answer.ts';

/**
 * Set in the tab's storage right before the player goes on to another screen, and taken by that
 * screen, which marks its own history entry: the studio's pages send no referrer.
 */
const CAME = 'kitvas.play.came';
/** The state of a history entry that was reached from a screen of the player. */
const REACHED = 'play';

/** Goes to another screen of the player, which then offers the way back. */
function go(href: string): void {
  try {
    sessionStorage.setItem(CAME, '1');
  } catch {
    // Site data is blocked: the next screen shows no back button, the browser's own still works.
  }
  location.assign(href);
}

/** Whether this screen was reached from another one; the mark stays with its history entry. */
function reached(): boolean {
  try {
    if (sessionStorage.getItem(CAME) !== null) {
      sessionStorage.removeItem(CAME);
      history.replaceState(REACHED, '');
    }
  } catch {
    // Site data is blocked: only what the entry already says counts.
  }
  return history.state === REACHED;
}

export function startPlayer(main: HTMLElement): void {
  const slug = location.pathname.split('/')[2] ?? '';
  const links = readPlayLinks(main.dataset.links);
  const routes = readPlayRoutes(main.dataset.routes);
  const note = main.querySelector<HTMLElement>('[data-play-note]');
  // While the version is not built the page has no frame, and loads itself again when it is.
  const element = main.querySelector<HTMLIFrameElement>('iframe[data-frame="play"]');
  const channel = element?.dataset.channel;
  if (element && channel) {
    const frames: Frame[] = [{ role: 'current', channel, element, ready: false }];
    window.addEventListener('message', (event) => {
      const heard = frameMessage(frames, event);
      if (!heard) return;
      const { frame, message } = heard;
      // A `ready` is a new render in the frame: it is told its links again.
      if (message.type === 'ready') sendLinks(frame, Object.keys(links).slice(0, MAX_LINKS));
      if (message.type !== 'press') return;
      let answer: ReturnType<typeof addressAnswer> | null = null;
      if ('id' in message) answer = pressAnswer(links, message.id);
      else if (routes !== null) answer = addressAnswer(routes, message.href);
      if (answer === null) return;
      if ('go' in answer) go(answer.go);
      else if (note) {
        const { gone = '', missing = '' } = note.dataset;
        note.textContent =
          'missing' in answer ? missing.replace('{address}', () => answer.missing) : gone;
      }
    });
  }

  const back = main.querySelector<HTMLElement>('[data-play-back]');
  if (back) {
    back.hidden = !reached();
    back.addEventListener('click', () => history.back());
  }

  reloadWhenJobsEnd((ended) => ended === slug);
  onStudioEvent((event) => {
    if (flowsChanged(event, slug)) location.reload();
  });
}
