// The takes of the README's media, played on a real studio, each on the draft it names. `shots` is
// written for `revenue-overview` (an "Export CSV" button), `editor` for `tamper-lane` (an "Add to cart"
// button), `demo` for `revenue-idea` (a `LineChart` and an option `theme` with the value `dark`). Another
// draft needs scenes of its own. `demo` and `chat` ask Claude for a change, so a Claude Code session with
// kitvas must be open on the computer. Every number a caption shows is read from the page or measured.

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Film, startTake, type Take, type View } from './capture.ts';
import type { Stage, Target } from './stage.ts';

type Page = import('playwright-core').Page;
type Locator = import('playwright-core').Locator;

export type Ctx = {
  page: Page;
  stage: Stage;
  /** The studio's address, with no slash at its end. */
  studio: string;
  slug: string;
  /** The draft's folder in the copy of the project, which a take may change. */
  draftDir: string;
  /** Runs a kitvas command in the copy of the project. */
  kitvas(args: string[]): Record<string, unknown>;
  outDir: string;
  /** Where this take keeps its pictures. */
  filmDir: string;
};

export type Spec = {
  /** The draft of the project the take is written for. */
  draft: string;
  view: { width: number; height: number; scale: number };
  /** The size of the pointer, the words and the cards: 1 suits a page 1600 px wide. */
  unit: number;
  run(ctx: Ctx): Promise<Film | null>;
  gif?: { file: string; width: number; fps: number };
};

// The request in short. The GIF says that the wait for the build was left out.
const REQUEST = '/kitvas:compose a revenue overview in light and dark';

const draftUrl = (ctx: Ctx, query = 'width=1280'): string =>
  `${ctx.studio}/drafts/${ctx.slug}?${query}`;
const prototype = (ctx: Ctx): Locator => ctx.page.locator('iframe[data-frame="current"]');
const inside = (ctx: Ctx, inner: string): Target => ({ frame: prototype(ctx), inner });

function versions(draftDir: string): string[] {
  return readdirSync(draftDir)
    .filter((name) => /^v\d+$/.test(name))
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
    .map((name) => join(draftDir, name));
}

async function open(ctx: Ctx, url: string, withPrototype = true): Promise<void> {
  await ctx.page.goto(url);
  await ctx.page.waitForLoadState('load');
  if (withPrototype) await prototype(ctx).waitFor({ state: 'visible' });
  await new Promise((done) => setTimeout(done, 1500));
}

const PAGE: View = { x: 0, y: 0, width: 1280 };

/** The request is typed over the start page; the page shows when the card goes. */
async function intro(ctx: Ctx): Promise<Take> {
  const { page, stage } = ctx;
  await stage.card('You ask in Claude Code');
  await stage.put(page.locator('.gallery-card').nth(5));
  const take = await startTake(page, ctx.filmDir);
  await stage.rest(300);
  await stage.write(REQUEST);
  await stage.rest(400);
  await stage.card(null);
  return take;
}

/** "Later" says that the wait for the build was left out. The page change itself is cut out. */
async function library(ctx: Ctx, take: Take): Promise<void> {
  const { page, stage } = ctx;
  await stage.say('Later: the draft is in your local studio');
  await stage.rest(600);
  await stage.move(page.locator(`.gallery-card:has(a[href="/drafts/${ctx.slug}"]) img`));
  await stage.press();
  await stage.rest(250);
  await take.cut(async () => {
    await open(ctx, draftUrl(ctx));
    await closeUp(ctx);
    await stage.put({ x: 420, y: 250 });
    await stage.rest(700);
  });
}

const themeValue = (ctx: Ctx, id: string): Locator =>
  ctx.page.locator(`.pill-options [data-option="theme"] [data-value="${id}"]`);

async function theme(ctx: Ctx): Promise<void> {
  const { stage } = ctx;
  await stage.say('Built from a design system, in its light theme and its dark one');
  await stage.rest(700);
  const pill = ctx.page.locator('.pill-options > summary');
  await stage.click(pill);
  await stage.click(themeValue(ctx, 'dark'));
  await stage.click(pill);
  await prototype(ctx).waitFor({ state: 'visible' });
  await stage.rest(700);
}

/**
 * The page close up: the right panel folds, and the zoom is the one at which the card fills the
 * canvas's width (Fit shows the whole card, and a wide page is small then).
 */
async function closeUp(ctx: Ctx): Promise<void> {
  const { page } = ctx;
  await page.locator('[data-fold="right"]').click();
  await page.waitForTimeout(600);
  const percent = await page.evaluate(() => {
    const room = document.querySelector('[data-canvas="scroll"]')?.clientWidth ?? 0;
    const card = document.querySelector('iframe[data-frame="current"]')?.clientWidth ?? 0;
    return card > 0 ? Math.min(100, Math.floor(((room - 64) / card) * 100)) : 100;
  });
  const level = page.locator('[data-dock="zoom"] input');
  await level.fill(String(percent));
  await level.press('Enter');
  await level.blur();
}

/** Shift+1 fits the card to the canvas. Nothing holds the focus, so the key draws no focus ring. */
async function fit(ctx: Ctx): Promise<void> {
  await ctx.page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await ctx.page.keyboard.press('Shift+Digit1');
}

/** The right panel when it is folded: a press on its rail opens it. */
async function openPanel(ctx: Ctx): Promise<void> {
  const rail = ctx.page.locator('[data-rail="right"]');
  if (await rail.isVisible()) await ctx.stage.click(rail);
}

async function checks(ctx: Ctx, take: Take): Promise<void> {
  const { page, stage } = ctx;
  await stage.say('');
  await stage.click(page.locator('[data-bar-findings]'));
  await openPanel(ctx);
  await fit(ctx);
  await stage.look(take, { x: 560, y: 0, width: 720 });
  const passed = page.locator('[data-checks-passed]').first();
  const count = (await passed.textContent())?.match(/\d+/)?.[0] ?? '';
  const left = await page.locator('[data-checks-filter="fix"]').getAttribute('data-count');
  await stage.say(`Checked in a real browser: ${count} passed, ${left} to fix`);
  await stage.rest(1500);
  await stage.look(take, PAGE);
}

/** The value `accent` of a selected kit component's prop `tone`, in the Properties panel. */
const ACCENT = '[data-edit="props"] [data-row="prop:tone"] [data-control="opt-accent"]';

/** A plain press on an element of the prototype, with no pointer drawn: for a screenshot. */
async function press(ctx: Ctx, inner: string): Promise<void> {
  const at = await ctx.stage.point(inside(ctx, inner));
  await ctx.page.mouse.click(at.x, at.y);
  await ctx.stage.rest(900);
}

const ASKED = 'Draw the months as bars and mark the last one';

/** The chart with the pill over it, down to the bar the request is typed in. */
const ASKING: View = { x: 246, y: 290, width: 800 };
/** The changed chart with the pill's buttons. */
const ANSWERED: View = { x: 326, y: 300, width: 640 };

/**
 * A real message to Claude, answered by the Claude Code session open on this computer. What it
 * waits for is left out of the film, which says how long the whole change took.
 */
async function ask(ctx: Ctx, take: Take): Promise<void> {
  const { page, stage } = ctx;
  await stage.click(page.locator('[data-shell-mode="edit"]'));
  await stage.say('Want it different? Select it and ask Claude');
  await stage.click(inside(ctx, '.kit-line-chart'));
  await stage.rest(500);
  await stage.look(take, ASKING);
  await stage.click(page.locator('.ask-field'));
  await page.keyboard.type(ASKED, { delay: 30 });
  await stage.rest(350);
  await page.keyboard.press('Enter');
  const sent = take.now();
  await prototype(ctx).contentFrame().locator('.kit-bar-chart').waitFor({ timeout: 120_000 });
  const changed = take.now();
  const keep = page.locator('.talk-pill .k-btn-primary');
  await keep.waitFor({ timeout: 120_000 });
  const done = take.now();
  // The later wait first: the times before it stay as they were read.
  take.drop(changed + 1.2, done);
  take.drop(sent + 2, changed);
  await stage.look(take, ANSWERED);
  await stage.say(`Done in ${Math.round(done - sent)} s. Keep it, undo it, or say what to fix`);
  await stage.rest(1300);
  await stage.click(keep);
  await stage.rest(1300);
}

const demo: Spec = {
  draft: 'revenue-idea',
  view: { width: PAGE.width, height: 800, scale: 2 },
  unit: 0.9,
  gif: { file: 'demo.gif', width: 1000, fps: 20 },
  async run(ctx) {
    await open(ctx, `${ctx.studio}/`, false);
    const take = await intro(ctx);
    await library(ctx, take);
    await theme(ctx);
    await checks(ctx, take);
    await ask(ctx, take);
    return take.stop();
  },
};

/** The start page: the project recorded must hold more than one draft. */
const start: Spec = {
  draft: 'revenue-idea',
  view: { width: 1440, height: 900, scale: 1 },
  unit: 1,
  async run(ctx) {
    await open(ctx, `${ctx.studio}/`, false);
    await ctx.page.screenshot({ path: join(ctx.outDir, 'start.png') });
    return null;
  },
};

/** A change by Claude that waits for Keep or Undo, with its message in the Chat tab. */
const chat: Spec = {
  draft: 'revenue-idea',
  view: { width: 1440, height: 900, scale: 1 },
  unit: 1,
  async run(ctx) {
    const { page, stage } = ctx;
    await open(ctx, draftUrl(ctx));
    await page.locator('[data-shell-mode="edit"]').click();
    await stage.rest(1000);
    await press(ctx, '.kit-line-chart');
    await page.locator('.ask-field').fill(ASKED);
    await page.keyboard.press('Enter');
    await page.getByRole('tab', { name: 'Chat' }).click();
    await page.locator('.talk-pill .k-btn-primary').waitFor({ timeout: 120_000 });
    await stage.rest(1500);
    await page.screenshot({ path: join(ctx.outDir, 'chat.png') });
    return null;
  },
};

/** One button of a page selected in Edit. */
const editor: Spec = {
  draft: 'tamper-lane',
  view: { width: 1440, height: 900, scale: 1 },
  unit: 1,
  async run(ctx) {
    await open(ctx, draftUrl(ctx));
    await ctx.page.locator('[data-shell-mode="edit"]').click();
    await ctx.stage.rest(5000);
    await press(ctx, 'button:has-text("Add to cart")');
    await ctx.page.screenshot({ path: join(ctx.outDir, 'studio-editor.png') });
    return null;
  },
};

const shots: Spec = {
  draft: 'revenue-overview',
  view: { width: 1440, height: 900, scale: 1 },
  unit: 1,
  async run(ctx) {
    const { page, stage } = ctx;
    const shot = (file: string): Promise<Buffer> =>
      page.screenshot({ path: join(ctx.outDir, file) });
    // What the check left to look at, marked on the page.
    await open(ctx, draftUrl(ctx));
    await page.locator('[data-bar-findings]').click();
    await page.locator('[data-lens-set="checks"]').click();
    await stage.rest(900);
    await shot('checks.png');
    await open(ctx, draftUrl(ctx));
    await page.locator('[data-shell-mode="edit"]').click();
    await stage.rest(1000);
    // The prototype alone, as the page it is.
    const built = join(
      versions(ctx.draftDir).at(-1) ?? ctx.draftDir,
      'build',
      'html',
      'index.html',
    );
    const alone = await page.context().newPage();
    await alone.setViewportSize({ width: 1280, height: 800 });
    await alone.goto(pathToFileURL(built).href);
    await alone.waitForTimeout(900);
    await alone.screenshot({ path: join(ctx.outDir, 'draft.png'), fullPage: true });
    await alone.close();
    // A second version, made here: one prop set in the phone's card, then "Save version".
    // The page remembers Edit for the session, so it opens in it.
    await open(ctx, draftUrl(ctx, 'width=390'));
    await stage.rest(1000);
    await press(ctx, 'button:has-text("Export CSV")');
    // The side still shows the Checks tab the first picture opened.
    await page.getByRole('tab', { name: 'Properties' }).click();
    await page.locator(ACCENT).click();
    await stage.rest(2500);
    await page.locator('button[data-edit-save]').click();
    await stage.rest(2500);
    // The new version is checked as any other, and the two pages get the canvas to themselves.
    ctx.kitvas(['check', ctx.slug]);
    await open(ctx, draftUrl(ctx, 'width=1280&compare=1'));
    await page.locator('[data-fold="right"]').click();
    await stage.rest(1200);
    await shot('versions.png');
    return null;
  },
};

export const TAKES: Record<string, Spec> = { demo, start, chat, editor, shots };
