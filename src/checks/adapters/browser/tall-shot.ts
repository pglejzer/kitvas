// A full-page shot of any height. One capture cuts near 16,384 px, so a page taller than PART_HEIGHT
// is shot in parts that do not overlap and joined into one PNG. The check keeps each part in
// `parts/` beside its shot (the Read tool shrinks an image to fit its long side, and 1800 px keeps
// body text readable at 390 and 1280 wide); `handoff compare` takes the joined bytes only.

import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { ownPath } from '../../../shared/index.ts';
import type { Box, FactNode } from '../../domain/page/facts.ts';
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

/**
 * The box of each section by its component: the outermost element whose id starts
 * `sections/<Component>:` (the first in document order; a part in a folder of its section is none)
 * that is not hidden: one off the page or with no room has no clip, and a clip outside the page throws.
 */
export function sectionBoxes(nodes: readonly FactNode[]): Map<string, Box> {
  const boxes = new Map<string, Box>();
  for (const { ks, box, hidden } of nodes) {
    const name = ks?.match(/^sections\/([^:/]+):/)?.[1];
    if (name !== undefined && !hidden && !boxes.has(name)) boxes.set(name, box);
  }
  return boxes;
}

/**
 * Each section of the facts cut out of the page as `<Component>-<width>.png` in `folder`. A
 * section taller than PART_HEIGHT keeps the first part's height; its other parts go to `parts/`
 * beside `folder`, as `<Component>-<width>.partNN.png`.
 */
export async function takeSectionShots(
  page: Page,
  nodes: readonly FactNode[],
  folder: string,
  width: number,
): Promise<void> {
  const parts = join(folder, '..', 'parts');
  for (const [name, [x, y, w, h]] of sectionBoxes(nodes)) {
    const stem = `${name}-${width}`;
    mkdirSync(ownPath(folder), { recursive: true });
    for (let top = 0, number = 1; top < h; top += PART_HEIGHT, number += 1) {
      const clip = { x, y: y + top, width: w, height: Math.min(PART_HEIGHT, h - top) };
      const bytes = await page.screenshot({ fullPage: true, clip, style: STILL });
      if (number === 1) {
        writeFileSync(ownPath(join(folder, `${stem}.png`)), bytes);
        continue;
      }
      mkdirSync(ownPath(parts), { recursive: true });
      const index = String(number).padStart(2, '0');
      writeFileSync(ownPath(join(parts, `${stem}.part${index}.png`)), bytes);
    }
  }
}

/** The whole page as PNG bytes, however tall. */
export async function wholeShot(page: Page, options: ShotOptions = {}): Promise<Uint8Array> {
  const height = await page.evaluate(documentHeight);
  if (height <= PART_HEIGHT) return page.screenshot({ fullPage: true, style: STILL, ...options });
  return stackPngs(await partsOf(page, height, options));
}

/** The whole page as a PNG at `file`; a page over PART_HEIGHT also leaves its parts and is joined. */
export async function takeShot(page: Page, file: string, options: ShotOptions = {}): Promise<void> {
  const height = await page.evaluate(documentHeight);
  if (height <= PART_HEIGHT) {
    await page.screenshot({ path: ownPath(file), fullPage: true, style: STILL, ...options });
    return;
  }
  const parts = await partsOf(page, height, options);
  const folder = join(dirname(file), 'parts');
  const stem = basename(file, '.png');
  mkdirSync(ownPath(folder), { recursive: true });
  for (const [index, part] of parts.entries()) {
    const number = String(index + 1).padStart(2, '0');
    writeFileSync(ownPath(join(folder, `${stem}.part${number}.png`)), part);
  }
  writeFileSync(ownPath(file), stackPngs(parts));
}
