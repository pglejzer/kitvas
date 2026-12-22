// The stage of a recording, from Node: it moves the real pointer together with the drawn one, and
// says where on the page an element is, also one inside the prototype's scaled frame.

import type { Take, View } from './capture.ts';
import { chance, handAim, handPath, handTime, type Point } from './hand.ts';
import { install, type StageSetup } from './stage-page.ts';

type Page = import('playwright-core').Page;
type Locator = import('playwright-core').Locator;

export type { Point };
/** A place on the page: a point, an element, or an element of the prototype inside its scaled frame. */
export type Target = Point | Locator | { frame: Locator; inner: string };

export type Stage = {
  point(target: Target): Promise<Point>;
  move(target: Target): Promise<void>;
  /** The drawn press alone, where the pointer is. */
  press(): Promise<void>;
  click(target: Target): Promise<void>;
  /** Draws the pointer at `target` at once: at the start, and on a new page. */
  put(target: Target): Promise<void>;
  /** The camera glides to a part of the page; the words go, and the next ones stand at its foot. */
  look(take: Take, view: View): Promise<void>;
  say(text: string, code?: string): Promise<void>;
  /** The opening card with the logo, `label` and a line to type into; `null` fades it out. */
  card(label: string | null): Promise<void>;
  write(text: string): Promise<void>;
  rest(ms: number): Promise<void>;
};

/** How long the camera takes from one view to the next. */
const LOOK_MS = 500;

const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export async function createStage(page: Page, setup: StageSetup): Promise<Stage> {
  await page.addInitScript(install, setup);
  const at: Point = { x: -80, y: -80 };
  // Every move and press takes its own numbers from here, the same ones in every take.
  let turn = 0;
  const next = (): number => {
    turn += 7;
    return turn;
  };

  const point = async (target: Target): Promise<Point> => {
    if ('x' in target) return target;
    const outer = 'inner' in target ? target.frame : target;
    const box = await outer.boundingBox();
    if (!box) throw new Error('The recording points at an element that is not on the page.');
    if (!('inner' in target)) {
      const off = handAim(box.width, box.height, next());
      return { x: box.x + box.width / 2 + off.x, y: box.y + box.height / 2 + off.y };
    }
    const handle = await target.frame.elementHandle();
    const frame = await handle?.contentFrame();
    if (!handle || !frame)
      throw new Error('The recording points into a frame that is not on the page.');
    const zoom = box.width / (await handle.evaluate((el) => (el as HTMLElement).offsetWidth));
    const inner = await frame
      .locator(target.inner)
      .first()
      .evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return {
          x: rect.x + rect.width / 2,
          y: rect.y + rect.height / 2,
          w: rect.width,
          h: rect.height,
        };
      });
    const off = handAim(inner.w * zoom, inner.h * zoom, next());
    return { x: box.x + inner.x * zoom + off.x, y: box.y + inner.y * zoom + off.y };
  };

  const stage: Stage = {
    point,
    async move(target) {
      const to = await point(target);
      const time = handTime(Math.hypot(to.x - at.x, to.y - at.y));
      const path = handPath(at, to, time, next());
      await page.evaluate(install, setup);
      const glide = page.evaluate(({ flat, t }) => window.kitvasStage?.glide(flat, t), {
        flat: path.flatMap((each) => [each.x, each.y]),
        t: time,
      });
      // The real pointer follows on the same way, so what it passes shows its hover.
      const start = Date.now();
      for (let index = 1; index < path.length; index += 2) {
        const each = path[index] ?? to;
        await page.mouse.move(each.x, each.y);
        await rest(Math.max(0, start + ((index + 1) * time) / path.length - Date.now()));
      }
      await page.mouse.move(to.x, to.y);
      await glide;
      at.x = to.x;
      at.y = to.y;
    },
    async press() {
      // A hand rests on what it found before it presses.
      await rest(160 + 90 * chance(next()));
      await page.evaluate(() => window.kitvasStage?.press());
    },
    async click(target) {
      await stage.move(target);
      await stage.press();
      await page.mouse.down();
      await rest(60 + 40 * chance(next()));
      await page.mouse.up();
    },
    async put(target) {
      Object.assign(at, await point(target));
      await page.evaluate(install, setup);
      await page.evaluate(({ x, y }) => window.kitvasStage?.put(x, y), at);
      await page.mouse.move(at.x, at.y);
    },
    async look(take, view) {
      await stage.say('');
      take.look(view, LOOK_MS);
      await rest(LOOK_MS);
      await page.evaluate(({ x, y, width }) => window.kitvasStage?.look(x, y, width), view);
    },
    async say(text, code = '') {
      await page.evaluate(install, setup);
      await page.evaluate(({ value, under }) => window.kitvasStage?.say(value, under), {
        value: text,
        under: code,
      });
    },
    async card(label) {
      await page.evaluate(install, setup);
      await page.evaluate((value) => window.kitvasStage?.card(value), label);
    },
    async write(text) {
      await page.evaluate(({ value, each }) => window.kitvasStage?.write(value, each), {
        value: text,
        each: 34,
      });
    },
    rest,
  };
  return stage;
}
