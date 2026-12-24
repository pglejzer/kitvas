// The starter of a Vue package, bundled with the kit's entry and its examples and run in offline
// pages, each given a part of the examples: each example is an application of its own, drawn by Vue's own renderer. They are mounted one
// after another, each alone in the page, so what a component moves out of its place (a dialog, a
// menu) is that example's, also when the package keeps one element of the page for all it moves.
// Vue is the project's own, handed in: this file takes only types from it.

import type * as Vue from 'vue';
import { EXAMPLE_MARK } from '../../src/checks/domain/kit/original-page.ts';
import type { ReferenceDrawn, Started } from '../../src/kit/ports/package-reference.ts';
import { firstLine } from './angular-mount.ts';
import { settle } from './settle.ts';
import { sheetsOf } from './sheets.ts';
import { besideOf, htmlOf } from './vue-markup.ts';
import { withStates } from './walked.ts';

type Framework = Pick<typeof Vue, 'createApp' | 'nextTick'>;
/** An example that stands in the page: its application, and what it drew outside its host. */
type Stand = {
  host: Element;
  render: Vue.RenderFunction;
  app: Vue.App;
  parts: Element[];
  /** Its markup at rest. */
  rest: string;
};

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

/** Takes all that stands beside `host` off the page; each answer puts one back where it stood. */
const aside = (host: Element): (() => void)[] =>
  besideOf(document.body, host).map((one) => {
    const place = document.createComment('');
    one.replaceWith(place);
    return () => place.replaceWith(one);
  });

/** What the example of `host`, alone in the page, drew outside it, marked as the example's. */
function partsOf(host: Element, key: string): Element[] {
  const parts = besideOf(document.body, host);
  for (const one of parts) one.setAttribute(EXAMPLE_MARK, key);
  return parts;
}

/**
 * Mounts each of `examples` alone in the page, waits for it to settle and reads it; then all stand
 * in the page together, for the run to walk. None is opened: an example is drawn as its JSX says.
 */
export async function start(
  vue: Framework,
  uses: unknown[][],
  examples: [key: string, render: Vue.RenderFunction][],
): Promise<Started> {
  const sheets = sheetsOf(NO_SHEETS, new Set(document.querySelectorAll('style')));
  const stands = new Map<string, Stand>();
  const drawn: ReferenceDrawn[] = [];
  const back: (() => void)[] = [];
  for (const [key, render] of examples) {
    const host = document.body.appendChild(document.createElement('div'));
    host.setAttribute(EXAMPLE_MARK, key);
    back.push(...aside(host));
    const { app, why } = mount(vue, uses, host, render);
    await settle(vue.nextTick());
    const parts = partsOf(host, key);
    const rest = htmlOf(host, parts);
    const refused = why() ?? (rest === '' ? DREW_NOTHING : undefined);
    if (refused === undefined) {
      stands.set(key, { host, render, app, parts, rest });
      drawn.push({ key, state: 'drawn', html: rest, values: {} });
    } else {
      for (const one of [host, ...parts]) one.remove();
      drawn.push({ key, state: 'refused', why: refused });
    }
  }
  for (const one of back) one();
  await settle(vue.nextTick());

  const again = async (key: string, stand: Stand): Promise<void> => {
    sheets.keep();
    stand.app.unmount();
    for (const one of stand.parts) one.remove();
    const others = aside(stand.host);
    stand.app = mount(vue, uses, stand.host, stand.render).app;
    // Vue's own queue only, so all is back in the page before the run's next step.
    await vue.nextTick();
    stand.parts = partsOf(stand.host, key);
    for (const one of others) one();
  };
  return {
    // The host and each part outside it carry the mark.
    walk: [...stands.keys()].map((key) => ({ key, within: `[${EXAMPLE_MARK}="${key}"]` })),
    open: () => Promise.resolve(null),
    again(key) {
      const stand = stands.get(key);
      if (stand !== undefined) void again(key, stand);
    },
    read(key) {
      const stand = stands.get(key);
      return stand === undefined ? '' : htmlOf(stand.host, stand.parts);
    },
    original: (key) => stands.get(key)?.rest ?? '',
    end: (states) => Promise.resolve({ examples: withStates(drawn, states), ...sheets.read() }),
  };
}
