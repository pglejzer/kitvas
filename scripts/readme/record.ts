// Records the README's GIF and screenshots from a real studio:
//
//   node scripts/readme/record.ts --project <folder with .kitvas> [--only demo,start,chat,editor,shots]
//     [--out docs/readme] [--ffmpeg <program>] [--work <folder>]
//
// The project's `.kitvas` is copied for each take, so a take changes nothing in the project. The
// browser is the one kitvas checks with; ffmpeg must be on the machine (`--ffmpeg` names it when it
// is not on PATH). `scenes.ts` says which draft each take is written for.

import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { defaultDepRoots, loadDep } from '../../src/shared/deps/deps.ts';
import { PLUGIN_ROOT, resolveDataDir } from '../../src/shared/env/paths.ts';
import { writeGif } from './capture.ts';
import { type Ctx, TAKES } from './scenes.ts';
import { createStage } from './stage.ts';

type Playwright = typeof import('playwright-core');
type Browser = import('playwright-core').Browser;
type Page = import('playwright-core').Page;

const { values } = parseArgs({
  options: {
    project: { type: 'string' },
    out: { type: 'string', default: join(PLUGIN_ROOT, 'docs', 'readme') },
    only: { type: 'string', default: Object.keys(TAKES).join(',') },
    ffmpeg: { type: 'string', default: 'ffmpeg' },
    work: { type: 'string', default: join(tmpdir(), 'kitvas-readme') },
  },
});

/**
 * The studio gets a home of its own: it shows its defaults, never the view the person who records
 * picked. Only the studio: no browser starts there, and a check needs one.
 */
const home = join(values.work, 'home');
const studioEnv = {
  ...process.env,
  HOME: home,
  USERPROFILE: home,
  KITVAS_DATA_DIR: resolveDataDir({ env: process.env.KITVAS_DATA_DIR, home: homedir() }),
};

function kitvas(
  project: string,
  args: string[],
  env: NodeJS.ProcessEnv = process.env,
): Record<string, unknown> {
  const program = [join(PLUGIN_ROOT, 'scripts', 'kitvas.ts'), ...args, '--json'];
  const done = spawnSync(process.execPath, program, { cwd: project, env, encoding: 'utf8' });
  const answer = JSON.parse(done.stdout) as {
    ok: boolean;
    data?: Record<string, unknown>;
    error?: { message: string };
  };
  if (!answer.ok || !answer.data)
    throw new Error(answer.error?.message ?? `kitvas ${args.join(' ')} failed`);
  return answer.data;
}

function stopStudio(project: string): void {
  try {
    kitvas(project, ['studio', 'stop']);
  } catch {
    // No studio runs there, or the folder is not there yet.
  }
}

/** A browser with `scale` px of the screen to one px of a page, as a real screen has them. */
async function launch(scale: number): Promise<Browser> {
  const { chromium } = await loadDep<Playwright>('playwright-core', defaultDepRoots());
  const args = [`--force-device-scale-factor=${scale}`];
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel, args });
    } catch {
      // Not installed here: try the next one.
    }
  }
  return chromium.launch({ args });
}

/**
 * A page of exactly `width` by `height` px, sized by its window: a density the browser only
 * emulates draws a prototype's frame at half its width.
 */
async function openPage(browser: Browser, width: number, height: number): Promise<Page> {
  const page = await (await browser.newContext({ viewport: null, colorScheme: 'dark' })).newPage();
  const session = await page.context().newCDPSession(page);
  const { windowId, bounds } = await session.send('Browser.getWindowForTarget');
  const inner = await page.evaluate(() => ({ x: window.innerWidth, y: window.innerHeight }));
  await session.send('Browser.setWindowBounds', {
    windowId,
    bounds: {
      width: (bounds.width ?? 0) + width - inner.x,
      height: (bounds.height ?? 0) + height - inner.y,
    },
  });
  await session.detach();
  return page;
}

async function main(): Promise<void> {
  if (!values.project)
    throw new Error('Name the project to record: --project <folder with .kitvas>');
  const source = join(resolve(values.project), '.kitvas');
  const copy = join(values.work, 'project');
  const out = resolve(values.out);
  const logoFile = join(PLUGIN_ROOT, 'docs', 'brand', 'kitvas-logo-white.svg');
  const logo = `data:image/svg+xml;base64,${readFileSync(logoFile).toString('base64')}`;
  mkdirSync(out, { recursive: true });
  mkdirSync(home, { recursive: true });
  for (const name of values.only.split(',')) {
    const spec = TAKES[name];
    if (!spec)
      throw new Error(`No take is named "${name}". There are: ${Object.keys(TAKES).join(', ')}`);
    // A copy for each take: a take edits the draft, and the next one starts from the same page.
    stopStudio(copy);
    rmSync(copy, { recursive: true, force: true, maxRetries: 8, retryDelay: 400 });
    cpSync(source, join(copy, '.kitvas'), { recursive: true, preserveTimestamps: true });
    const { width, height, scale } = spec.view;
    const browser = await launch(scale);
    try {
      const studio = kitvas(copy, ['studio', spec.draft], studioEnv);
      const page = await openPage(browser, width, height);
      await page.goto(String(studio.openUrl));
      const ctx: Ctx = {
        page,
        stage: await createStage(page, { logo, unit: spec.unit }),
        studio: String(studio.url),
        slug: spec.draft,
        draftDir: join(copy, '.kitvas', 'drafts', spec.draft),
        kitvas: (args) => kitvas(copy, args),
        outDir: out,
        filmDir: join(values.work, name),
      };
      const film = await spec.run(ctx);
      if (film && spec.gif)
        writeGif(values.ffmpeg, film, join(out, spec.gif.file), { ...spec.gif, page: spec.view });
      const length = film ? `, ${film.seconds.toFixed(1)} s in ${film.pictures} pictures` : '';
      process.stdout.write(`${name}: done${length}\n`);
    } finally {
      await browser.close();
      stopStudio(copy);
    }
  }
}

await main();
