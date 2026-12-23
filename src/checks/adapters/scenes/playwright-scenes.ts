// Plays the scenes of a showpiece (a track taller than the window with a stage pinned inside it,
// drawn by the page's own frames and moved by the scroll): twice, in two fresh contexts one after
// another, as a person sees it and with reduced motion on. Nothing is finished early: the motion is
// what is looked at. Each picture is of the window.

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { OPTION_PARAM, ownPath, pageAddress } from '../../../shared/index.ts';
import type { ScenePlay, ScenePlayed } from '../../ports/browser.ts';
import { answerFromDisk, buildOf, openPage } from '../browser/disk-pages.ts';
import { prepare } from '../browser/prepare.ts';
import { loadLazy, settle } from '../browser/settle.ts';

type Browser = import('playwright-core').Browser;
type Page = import('playwright-core').Page;

const PAGE_TIMEOUT_MS = 15_000;
/** Long enough for an eased stage to have arrived. */
const ARRIVE_MS = 500;
/** How long a calm scene is left before its second picture. */
const CALM_MS = 1000;

/** Runs in the page: the window goes `at` window heights below the section's top. */
function moveTo(target: { section: string; at: number }): void {
  const root = document.querySelector(`.${CSS.escape(target.section)}`);
  const top = root === null ? 0 : root.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: top + target.at * window.innerHeight, behavior: 'instant' });
}

/** Runs in the page: the frames a second over `seconds`. */
function countFrames(seconds: number): Promise<number> {
  return new Promise((done) => {
    let start: number | null = null;
    let frames = 0;
    const tick = (now: number): void => {
      if (start === null) start = now;
      else frames += 1;
      if (now - start >= seconds * 1000) done(Math.round((frames * 1000) / (now - start)));
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** The page in a fresh context, the scroll of each scene set, `play` called for each in turn. */
async function inContext<T>(
  browser: Browser,
  input: ScenePlay,
  reducedMotion: 'no-preference' | 'reduce',
  errors: Set<string>,
  play: (page: Page, scene: ScenePlay['scenes'][number]) => Promise<T>,
): Promise<T[]> {
  const context = await browser.newContext({
    viewport: { width: input.width, height: input.height },
    deviceScaleFactor: 1,
    reducedMotion,
  });
  try {
    await prepare(context);
    await answerFromDisk(context, buildOf(input.page));
    const page = await context.newPage();
    page.setDefaultTimeout(PAGE_TIMEOUT_MS);
    page.on('pageerror', (error) => errors.add(error.message));
    const asked = Object.entries(input.options).map(
      ([id, value]) => `&${OPTION_PARAM}${id}=${encodeURIComponent(value)}`,
    );
    const url = `${pageAddress(input.page)}?state=${encodeURIComponent(input.state)}${asked.join('')}`;
    try {
      await openPage(page, url);
    } catch (cause) {
      errors.add(cause instanceof Error ? cause.message : String(cause));
      return [];
    }
    await page.evaluate(loadLazy);
    await page.evaluate(settle);
    const done: T[] = [];
    for (const scene of input.scenes) {
      await page.evaluate(moveTo, { section: input.section, at: scene.at });
      await page.waitForTimeout(ARRIVE_MS);
      done.push(await play(page, scene));
    }
    return done;
  } finally {
    await context.close();
  }
}

async function shot(page: Page, file: string): Promise<Buffer> {
  mkdirSync(dirname(ownPath(file)), { recursive: true });
  return page.screenshot({ path: file });
}

export async function playScenes(browser: Browser, input: ScenePlay): Promise<ScenePlayed> {
  const errors = new Set<string>();
  const usual = await inContext(browser, input, 'no-preference', errors, async (page, scene) => {
    const first = await shot(page, scene.start);
    const fps = await page.evaluate(countFrames, scene.wait);
    const last = await shot(page, scene.end);
    return { moved: !first.equals(last), fps };
  });
  const calm = await inContext(browser, input, 'reduce', errors, async (page, scene) => {
    const first = await shot(page, scene.calm);
    await page.waitForTimeout(CALM_MS);
    return { calmMoved: !first.equals(await page.screenshot()) };
  });
  return {
    scenes: input.scenes.map((_, at) => ({
      moved: usual[at]?.moved ?? false,
      fps: usual[at]?.fps ?? 0,
      calmMoved: calm[at]?.calmMoved ?? false,
    })),
    pageErrors: [...errors],
  };
}
