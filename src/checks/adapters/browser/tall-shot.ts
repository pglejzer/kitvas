// A full-page shot of any height. One capture cuts near 16,384 px, so a page taller than PART_HEIGHT
// is shot in parts that do not overlap and joined into one PNG. The check keeps each part in
// `parts/` beside its shot (the Read tool shrinks an image to fit its long side, and 1800 px keeps
// body text readable at 390 and 1280 wide); `handoff compare` takes the joined bytes only.

import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { stackPngs } from './png-stack.ts';
import { STILL } from './still.ts';

type Page = import('playwright-core').Page;
type ShotOptions = Pick<import('playwright-core').PageScreenshotOptions, 'animations'>;

/** The tallest part of a page, in px. */
const PART_HEIGHT = 1800;

/** Runs in the page: the document's height. */
export function documentHeight(): number {
  return document.documentElement.scrollHeight;
}

/** The page of `height` px in parts of at most PART_HEIGHT, top first. */
async function partsOf(page: Page, height: number, options: ShotOptions): Promise<Uint8Array[]> {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  const parts: Uint8Array[] = [];
  for (let y = 0; y < height; y += PART_HEIGHT) {
    const clip = { x: 0, y, width, height: Math.min(PART_HEIGHT, height - y) };
    parts.push(await page.screenshot({ fullPage: true, clip, style: STILL, ...options }));
  }
  return parts;
}

/** The whole page as PNG bytes, however tall. */
export async function wholeShot(page: Page, options: ShotOptions = {}): Promise<Uint8Array> {
  const height = await page.evaluate(documentHeight);
  if (height <= PART_HEIGHT) return page.screenshot({ fullPage: true, style: STILL, ...options });
  return stackPngs(await partsOf(page, height, options));
}

/** The whole page as a PNG at `file`; a page over PART_HEIGHT also leaves its parts and is joined. */
export async function takeShot(page: Page, file: string): Promise<void> {
  const height = await page.evaluate(documentHeight);
  if (height <= PART_HEIGHT) {
    await page.screenshot({ path: file, fullPage: true, style: STILL });
    return;
  }
  const parts = await partsOf(page, height, {});
  const folder = join(dirname(file), 'parts');
  const stem = basename(file, '.png');
  mkdirSync(folder, { recursive: true });
  for (const [index, part] of parts.entries()) {
    const number = String(index + 1).padStart(2, '0');
    writeFileSync(join(folder, `${stem}.part${number}.png`), part);
  }
  writeFileSync(file, stackPngs(parts));
}
