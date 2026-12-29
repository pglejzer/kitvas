// The layout sweep (plan 33): the studio's pages at 390, 768 and 1280 px, each in the states a
// person can open (a pane, a tab, a bar menu, a pill), held to `layoutProblems`
// (`scripts/sweep/layout.ts`): no two controls overlap, none leaves the window, the page does not
// scroll sideways.
//
//   node scripts/layout-sweep.ts                         the sweep test's fixture draft
//   node scripts/layout-sweep.ts <project> <draft slug>  a draft of a project, on its kits
//
// It never touches the person's files or studio: the draft is copied into a temp project, built and
// served by a studio of its own (a temp data folder). One line per page, width and state, a shot of
// each in `<temp>/shots/`; exit 1 when any state had a problem.

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { createFsDraftStore } from '../src/drafts/adapters/fs-draft-store.ts';
import { createDraft, versionFolder } from '../src/drafts/index.ts';
import { PLUGIN_ROOT, workspaceDir } from '../src/shared/index.ts';
import { openBrowser } from './sweep/browser.ts';
import { FIXTURE } from './sweep/carry.ts';
import { type Drawn, layoutProblems } from './sweep/layout.ts';

type Page = import('playwright-core').Page;

const USAGE = 'usage: node scripts/layout-sweep.ts [<project folder> <draft slug>]';
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];
const SETTLE_MS = 200;
const CLICK_MS = 2000;

const say = (line: string): void => {
  process.stdout.write(`${line}\n`);
};

/** Runs in the page: every control with a box, as `Drawn` says. Self-contained. */
function readDrawn(): Drawn {
  const all = [
    ...document.querySelectorAll('button, a[href], [role="tab"], summary, input, select, textarea'),
  ];
  const view = { width: window.innerWidth, height: window.innerHeight };
  // A control in a line that scrolls sideways (and not down) counts with the part the line shows:
  // the rest is reached by scrolling the line.
  const boxOf = (el: Element): DOMRect => {
    const r = el.getBoundingClientRect();
    for (let up = el.parentElement; up !== null && up !== document.body; up = up.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(up).overflowX)) continue;
      if (up.scrollWidth <= up.clientWidth || up.scrollHeight > up.clientHeight) continue;
      const line = up.getBoundingClientRect();
      const x = Math.max(r.x, line.x);
      return new DOMRect(x, r.y, Math.max(0, Math.min(r.right, line.right) - x), r.height);
    }
    return r;
  };
  const shown = all.filter((el) => {
    const r = boxOf(el);
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  });
  const controls = shown.map((el, index) => {
    const r = boxOf(el);
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const inside = cx >= 0 && cx <= view.width && cy >= 0 && cy <= view.height;
    const top = inside ? document.elementFromPoint(cx, cy) : null;
    // A centre past the window's side is a leak to report; one below the fold is only a scroll.
    const hit = inside ? top !== null && el.contains(top) : cx < 0 || cx > view.width;
    const name =
      el.getAttribute('aria-label') ??
      el.textContent?.trim().slice(0, 24) ??
      el.getAttribute('data-open-pane') ??
      '';
    const within = shown.flatMap((other, at) => (other !== el && other.contains(el) ? [at] : []));
    const label = `${el.localName}${name === '' ? '' : ` "${name}"`}`;
    return {
      index,
      label,
      box: { x: r.x, y: r.y, width: r.width, height: r.height },
      hit,
      within,
      // What an open menu, dialog or the panel over the canvas holds (the pills wear `k-pop` too).
      over:
        el.closest('[data-overlay], dialog[open], [popover]') !== null ||
        (el.closest('details[open]') !== null && el.closest('details[open] > summary') === null),
    };
  });
  return { controls, view, scrollWidth: document.documentElement.scrollWidth };
}

/** A command of the CLI in the temp project, its `data`; throws on an error answer. */
function kitvas(project: string, data: string, args: string[]): Record<string, unknown> {
  const out = execFileSync(
    process.execPath,
    [join(PLUGIN_ROOT, 'scripts', 'kitvas.ts'), ...args, '--json'],
    { cwd: project, env: { ...process.env, KITVAS_DATA_DIR: data }, encoding: 'utf8' },
  );
  const answer: unknown = JSON.parse(out);
  if (typeof answer !== 'object' || answer === null) throw new Error(`kitvas ${args.join(' ')}`);
  const { ok, data: result } = answer as { ok?: unknown; data?: unknown };
  if (ok !== true || typeof result !== 'object' || result === null) {
    throw new Error(`kitvas ${args.join(' ')}: ${out.slice(0, 300)}`);
  }
  return result as Record<string, unknown>;
}

/** The temp project with the draft in it, and the draft's slug and kit id. */
function makeProject(work: string, args: string[]): { project: string; slug: string; kit: string } {
  const project = join(work, 'project');
  mkdirSync(project);
  const [folder, asked] = args;
  if (folder === undefined) {
    kitvas(project, join(work, 'data'), ['init']);
    const { slug, title, kit } = FIXTURE;
    const drafts = createFsDraftStore(join(workspaceDir(project), 'drafts'));
    createDraft(drafts, { slug, title, kit, now: new Date() });
    cpSync(FIXTURE.version, join(drafts.dir(slug), versionFolder(1)), { recursive: true });
    return { project, slug, kit: kit.id };
  }
  if (asked === undefined || args.length > 2) throw new Error(USAGE);
  const from = resolve(folder);
  if (!existsSync(join(workspaceDir(from), 'drafts', asked))) throw new Error(`no draft ${asked}`);
  // A build of the person's draft stays where it is: the copy builds its own.
  cpSync(workspaceDir(from), workspaceDir(project), {
    recursive: true,
    filter: (source) => basename(source) !== 'build',
  });
  const made: unknown = JSON.parse(
    readFileSync(join(workspaceDir(project), 'drafts', asked, 'draft.json'), 'utf8'),
  );
  const kit = (made as { kit?: { id?: unknown } }).kit?.id;
  return { project, slug: asked, kit: typeof kit === 'string' ? kit : FIXTURE.kit.id };
}

type Run = { shots: string; count: number; failed: number };

/** Reads the page as it is now: one line, one shot, the problems counted. */
async function check(run: Run, page: Page, name: string, extra: string[] = []): Promise<void> {
  const problems = layoutProblems(await page.evaluate(readDrawn)).map(
    (one) => `${one.rule}: ${one.detail}`,
  );
  problems.push(...extra);
  run.count += 1;
  const file = `${String(run.count).padStart(3, '0')}-${name.replace(/[^a-z0-9]+/gi, '-')}.png`;
  await page.screenshot({ path: join(run.shots, file) });
  if (problems.length > 0) run.failed += 1;
  say(`${name}: ${problems.length === 0 ? 'ok' : `${problems.length} problem(s)`}`);
  for (const problem of problems) say(`    ${problem}`);
}

/**
 * Presses each visible control of `selector` one at a time and reads the page with it open,
 * then closes it: a pane's button is pressed again, a menu's or a pill's `details` is shut, Esc
 * is pressed for whatever else.
 */
async function openEach(run: Run, page: Page, label: string, selector: string, kind: string) {
  const count = await page.locator(selector).count();
  for (let at = 0; at < count; at += 1) {
    const one = page.locator(selector).nth(at);
    if (!(await one.isVisible())) continue;
    const name = `${label} ${kind} ${at + 1}`;
    const failed: string[] = [];
    try {
      await one.click({ timeout: CLICK_MS });
    } catch {
      failed.push('press: the control cannot be pressed (something covers it)');
    }
    await page.waitForTimeout(SETTLE_MS);
    await check(run, page, name, failed);
    // Esc closes a sheet and a menu; a `details` the page leaves open is closed by hand.
    await page.keyboard.press('Escape');
    await one.evaluate((el) => {
      if (el instanceof HTMLDetailsElement) el.open = false;
      else if (el.parentElement instanceof HTMLDetailsElement) el.parentElement.open = false;
    });
    await page.waitForTimeout(SETTLE_MS);
  }
}

/** The draft's page in a mode: as loaded, then every control that opens something. */
async function sweepDraft(run: Run, page: Page, address: string, mode: string, size: string) {
  const label = `draft ${size} ${mode}`;
  await page.goto(address, { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('main')?.dataset.mode !== undefined);
  if (mode === 'edit') {
    await page.locator('button[data-shell-mode="edit"]').click({ timeout: CLICK_MS });
    await page.waitForFunction(() => document.querySelector('main')?.dataset.mode === 'edit');
  }
  await page.waitForTimeout(SETTLE_MS * 3);
  await check(run, page, `${label} loaded`);
  await openEach(run, page, label, '[data-open-pane]', 'pane');
  await openEach(run, page, label, '[role="tab"]', 'tab');
  await openEach(run, page, label, '[data-rail-tab], [data-rail]', 'rail');
  await openEach(run, page, label, 'details.bar-menu > summary', 'menu');
  await openEach(run, page, label, '.stage-canvas details > summary', 'pill');
}

async function main(args: string[]): Promise<number> {
  const work = mkdtempSync(join(tmpdir(), 'kitvas-layout-'));
  const data = join(work, 'data');
  const run: Run = { shots: join(work, 'shots'), count: 0, failed: 0 };
  mkdirSync(run.shots);
  const { project, slug, kit } = makeProject(work, args);
  const browser = await openBrowser();
  if (browser === undefined) {
    say('no browser: Chrome, Edge or the Chromium of `kitvas browser install`');
    return 1;
  }
  try {
    kitvas(project, data, ['build', slug]);
    const started = kitvas(project, data, ['studio']);
    const link = String(started.openUrl);
    // The one-time link sets the page cookie; every width starts with it.
    const first = await browser.newContext();
    const opener = await first.newPage();
    await opener.goto(link, { waitUntil: 'load' });
    const origin = new URL(opener.url()).origin;
    const cookie = await first.storageState();
    await first.close();
    const pages = ['/', '/sketches', '/kit', `/kit/${kit}`, '/guide', '/shortcuts', '/doctor'];
    for (const viewport of WIDTHS) {
      const context = await browser.newContext({ viewport, storageState: cookie });
      const page = await context.newPage();
      const size = String(viewport.width);
      try {
        for (const path of pages) {
          await page.goto(`${origin}${path}`, { waitUntil: 'load' });
          await page.waitForTimeout(SETTLE_MS);
          await check(run, page, `${path} ${size}`);
        }
        const modes = viewport.width === 390 ? ['preview'] : ['preview', 'edit'];
        for (const mode of modes) {
          await sweepDraft(run, page, `${origin}/drafts/${slug}`, mode, size);
        }
      } catch (cause) {
        run.failed += 1;
        say(`${size}: stopped: ${cause instanceof Error ? cause.message.split('\n')[0] : cause}`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
    try {
      kitvas(project, data, ['studio', 'stop']);
    } catch (cause) {
      say(`the studio did not stop: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
  }
  say(`\n${run.count} states, ${run.failed} with problems\nshots ${run.shots}`);
  return run.failed > 0 ? 1 : 0;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (cause) {
  say(cause instanceof Error ? cause.message : String(cause));
  process.exitCode = 1;
}
