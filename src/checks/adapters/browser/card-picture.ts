// The small WebP pictures of a version, taken in one visit: the start page's card and one of each
// section for the Insert pane. They go through the protocol, because `page.screenshot` writes only
// PNG or JPEG at full size.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ownPath } from '../../../shared/index.ts';
import type { FactNode } from '../../domain/page/facts.ts';
import { CARD_PICTURE, SECTION_PICTURE } from '../../domain/page/page.ts';
import { STILL } from './still.ts';
import { sectionBoxes } from './tall-shot.ts';

type Clip = { x: number; y: number; width: number; height: number; scale: number };
export type Picture = { file: string; clip: Clip };

/** The start page's picture: the top of the page at half size. */
export function cardPicture(file: string): Picture {
  const { width, height, scale } = CARD_PICTURE;
  return { file, clip: { x: 0, y: 0, width, height, scale } };
}

/** `<folder>/<Component>.webp` of each section: its top, drawn down to a picture's width, never up. */
export function sectionPictures(nodes: readonly FactNode[], folder: string): Picture[] {
  return [...sectionBoxes(nodes)]
    .filter(([, [, , , height]]) => height >= SECTION_PICTURE.minHeight)
    .map(([name, [x, y, width, height]]) => ({
      file: join(folder, `${name}.webp`),
      clip: {
        x,
        y,
        width,
        height: Math.min(height, SECTION_PICTURE.maxHeight),
        scale: Math.min(1, SECTION_PICTURE.width / width),
      },
    }));
}

/** Writes the pictures over one protocol session. One that cannot be taken is left out. */
export async function writePictures(
  page: import('playwright-core').Page,
  pictures: readonly Picture[],
): Promise<void> {
  try {
    const cdp = await page.context().newCDPSession(page);
    const still = await page.addStyleTag({ content: STILL });
    for (const { file, clip } of pictures) {
      try {
        const { data } = await cdp.send('Page.captureScreenshot', {
          format: 'webp',
          quality: 80,
          clip,
          captureBeyondViewport: true,
        });
        mkdirSync(dirname(ownPath(file)), { recursive: true });
        writeFileSync(file, Buffer.from(data, 'base64'));
      } catch {
        // The picture is optional: the studio shows a placeholder without it.
      }
    }
    await still.evaluate((node) => {
      node.parentNode?.removeChild(node);
    });
    await cdp.detach();
  } catch {
    // No session, no pictures: they fail nothing.
  }
}
