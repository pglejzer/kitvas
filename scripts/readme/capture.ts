// Records what a page shows as pictures with their times (the browser's own screencast), and turns a
// take into a GIF with ffmpeg: what a cut hid is left out, and a camera moves over the pictures.
// ffmpeg is the machine's own program, not a package.

import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Page = import('playwright-core').Page;

/** The part of the page the camera shows, in page px; its height follows from the page's shape. */
export type View = { x: number; y: number; width: number };
/** The camera glides to `view` over `ms`, from the film's second `at`. */
type Look = { at: number; ms: number; view: View };

export type Film = { dir: string; list: string; seconds: number; pictures: number; looks: Look[] };

export type Take = {
  /** Leaves what happens in `hidden` out: the film goes on with what the page shows after it. */
  cut(hidden: () => Promise<void>): Promise<void>;
  look(view: View, ms: number): void;
  /** The film's time now, in seconds. */
  now(): number;
  /** Leaves out what was shown between two times of the film: a wait whose end nobody knew. */
  drop(from: number, to: number): void;
  stop(): Promise<Film>;
};

const LIST = 'pictures.txt';

export async function startTake(page: Page, dir: string): Promise<Take> {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const session = await page.context().newCDPSession(page);
  const pictures: { file: string; at: number }[] = [];
  const looks: Look[] = [];
  const now = (): number => Date.now() / 1000;
  let first: number | null = null;
  let hiddenSeconds = 0;
  let hiding = false;
  let shown: Buffer | null = null;
  const filmTime = (at: number): number => at - (first ?? at) - hiddenSeconds;

  const keep = (data: Buffer, at: number): void => {
    const file = `p${String(pictures.length).padStart(6, '0')}.jpg`;
    writeFileSync(join(dir, file), data);
    pictures.push({ file, at: Math.max(at, pictures.at(-1)?.at ?? 0) });
  };

  session.on('Page.screencastFrame', (event) => {
    void session.send('Page.screencastFrameAck', { sessionId: event.sessionId });
    const stamp = event.metadata.timestamp ?? now();
    first ??= stamp;
    shown = Buffer.from(event.data, 'base64');
    if (!hiding) keep(shown, filmTime(stamp));
  });
  await session.send('Page.startScreencast', { format: 'jpeg', quality: 96, everyNthFrame: 1 });

  return {
    async cut(hidden) {
      const from = now();
      hiding = true;
      await hidden();
      hiding = false;
      hiddenSeconds += now() - from;
      if (shown) keep(shown, filmTime(now()));
    },
    look(view, ms) {
      looks.push({ at: filmTime(now()), ms, view });
    },
    now: () => filmTime(now()),
    drop(from, to) {
      if (to <= from) return;
      const left = pictures.flatMap(({ file, at }) => {
        if (at > from && at < to) return [];
        return [{ file, at: at < to ? at : at - (to - from) }];
      });
      pictures.splice(0, pictures.length, ...left);
      hiddenSeconds += to - from;
    },
    async stop(): Promise<Film> {
      await session.send('Page.stopScreencast');
      await session.detach();
      const seconds = filmTime(now());
      const lines = ['ffconcat version 1.0'];
      pictures.forEach(({ file, at }, index) => {
        const until = pictures[index + 1]?.at ?? seconds;
        lines.push(`file '${file}'`, `duration ${Math.max(until - at, 0.001).toFixed(4)}`);
      });
      // The list's last picture needs naming twice, or ffmpeg drops its duration.
      const last = pictures.at(-1);
      if (last) lines.push(`file '${last.file}'`);
      writeFileSync(join(dir, LIST), `${lines.join('\n')}\n`);
      return { dir, list: join(dir, LIST), seconds, pictures: pictures.length, looks };
    },
  };
}

function ffmpeg(program: string, args: string[]): void {
  const done = spawnSync(program, ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    encoding: 'utf8',
  });
  if (done.error) throw done.error;
  if (done.status !== 0) throw new Error(`ffmpeg failed: ${done.stderr.trim()}`);
}

const source = (film: Film): string[] => ['-f', 'concat', '-safe', '0', '-i', film.list];
// The list names its last picture twice, and ffmpeg may show it twice as long: cut at the real end.
const length = (film: Film): string[] => ['-t', film.seconds.toFixed(3)];

/** What one side of the camera's view is at a time of the film, for ffmpeg: a soft glide per look. */
function glide(looks: Look[], start: number, side: (view: View) => number): string {
  let before = start;
  const steps = looks.map(({ at, ms, view }) => {
    const by = side(view) - before;
    before = side(view);
    const u = `clip((it-${at.toFixed(3)})/${(ms / 1000).toFixed(3)},0,1)`;
    return `(${by.toFixed(2)})*(${u}*${u}*(3-2*${u}))`;
  });
  return [start, ...steps].join('+');
}

/** A GIF with a palette of its own, so the interface keeps its colours at a small size. */
export function writeGif(
  program: string,
  film: Film,
  out: string,
  options: { width: number; fps: number; page: { width: number; height: number } },
): void {
  const { width, fps, page } = options;
  const height = 2 * Math.round((width * page.height) / page.width / 2);
  // The pictures may hold more px than the page: the camera's numbers are in page px.
  const wide = glide(film.looks, page.width, (view) => view.width);
  const left = glide(film.looks, 0, (view) => view.x);
  const top = glide(film.looks, 0, (view) => view.y);
  const camera = [
    `zoompan=z='${page.width}/(${wide})'`,
    `x='(${left})*iw/${page.width}'`,
    `y='(${top})*iw/${page.width}'`,
    `d=1:s=${width}x${height}:fps=${fps}`,
  ].join(':');
  const palette = 'palettegen=max_colors=224:stats_mode=diff';
  const use = 'paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle';
  ffmpeg(program, [
    ...source(film),
    '-vf',
    `fps=${fps},format=yuv444p,${camera},split[a][b];[a]${palette}[p];[b][p]${use}`,
    '-loop',
    '0',
    ...length(film),
    out,
  ]);
}
