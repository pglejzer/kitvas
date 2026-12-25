// The starter of a Vue package, bundled with the kit's entry and its examples and run in an offline
// page of each example: an application drawn by Vue's own renderer, alone in the page, so what a
// component moves out of its place (a dialog, a menu) and each sheet its code writes are that
// example's. Vue is the project's own, handed in: this file takes only types from it.

import type * as Vue from 'vue';
import { EXAMPLE_MARK } from '../../src/checks/domain/kit/original-page.ts';
import type { ReferenceDrawn, Started } from '../../src/kit/ports/package-reference.ts';
import { firstLine } from './angular-mount.ts';
import { hearPage } from './kept.ts';
import { settleIn } from './settle.ts';
import { sheetsOf } from './sheets.ts';
import { besideOf, copyOf, htmlOf, movedIn } from './vue-markup.ts';
import { withStates } from './walked.ts';

type Framework = Pick<typeof Vue, 'createApp' | 'nextTick'>;

const DREW_NOTHING = 'the package drew nothing for the example';
/** Vue adds no sheet for a component: every sheet the run adds is the package's own. */
const NO_SHEETS = { inline: new Map<string, unknown>() };

/**
 * An application that draws `render` in `host`, given the kit's `uses`, each the arguments of one
 * `app.use`; `why` answers the first line of what it threw, if it did.
 */
function mount(
  vue: Framework,
  uses: unknown[][],
  host: Element,
  render: Vue.RenderFunction,
): { app: Vue.App; why(): string | undefined } {
  let why: string | undefined;
  const keep = (cause: unknown): void => {
    why ??= firstLine(cause);
  };
  const app = vue.createApp({ render });
  app.config.errorHandler = keep;
  try {
    for (const use of uses) Reflect.apply(app.use, app, use);
    app.mount(host);
  } catch (cause) {
    keep(cause);
  }
  return { app, why: () => why };
}

/**
 * What the example of `host` drew outside it; what of that is in its markup is marked as the
 * example's. The rest (a menu that stands open beside its opener at rest) is in no original, so the
 * walk's pointer passes through it.
 */
function partsOf(host: Element, key: string): Element[] {
  const parts = besideOf(document.body, host);
  for (const one of movedIn(host, parts)) one.setAttribute(EXAMPLE_MARK, key);
  return parts;
}

/**
 * Mounts the example `key` in the page, waits for it to settle and reads it; it stays there for the
 * run to walk. It is not opened: an example is drawn as its JSX says.
 */
export async function start(
  vue: Framework,
  uses: unknown[][],
  key: string,
  render: Vue.RenderFunction,
): Promise<Started> {
  hearPage();
  const sheets = sheetsOf(NO_SHEETS, new Set(document.querySelectorAll('style')));
  const host = document.body.appendChild(document.createElement('div'));
  host.setAttribute(EXAMPLE_MARK, key);
  let stand = mount(vue, uses, host, render);
  await settleIn(vue.nextTick());
  let parts = partsOf(host, key);
  const rest = htmlOf(host, parts);
  const refused = stand.why() ?? (rest === '' ? DREW_NOTHING : undefined);
  const drawn: ReferenceDrawn =
    refused === undefined
      ? { key, state: 'drawn', html: rest, values: {} }
      : { key, state: 'refused', why: refused };

  return {
    // The host and each part of its markup outside it carry the mark.
    walk: refused === undefined ? [{ key, within: `[${EXAMPLE_MARK}="${key}"]` }] : [],
    open: () => Promise.resolve(null),
    async again() {
      sheets.keep();
      stand.app.unmount();
      for (const one of parts) one.remove();
      stand = mount(vue, uses, host, render);
      // Past Vue's own queue and the timer an example opens with, so the parts are the run's to walk.
      await new Promise((resolve) => setTimeout(resolve));
      parts = partsOf(host, key);
    },
    read: () => htmlOf(host, parts),
    markup: (one) => copyOf(one).outerHTML,
    original: () => rest,
    end: (states) => Promise.resolve({ examples: withStates([drawn], states), ...sheets.read() }),
  };
}
