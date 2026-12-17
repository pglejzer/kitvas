// Use case: `kitvas craft rough <slug>`, the sketcher's rough shapes (`v<N>/rough/1.svg`, `2.svg`, …)
// drawn on one sheet, so they can be judged side by side before any finished file stands on the board.

import { join } from 'node:path';
import {
  type DraftStore,
  latestVersion,
  loadDraft,
  requireCraft,
  versionFolder,
} from '../../drafts/index.ts';
import { KitvasError, type Translate } from '../../shared/index.ts';
import type { Browser } from '../ports/browser.ts';
import { openShooter } from './kit-previews.ts';

export type RoughSheet = { slug: string; version: number; shapes: number; sheet: string };

export type RoughDeps = { drafts: DraftStore; browser: Browser; t: Translate };

/** The sizes each shape is drawn at, side by side. */
const SIZES = [128, 32, 16] as const;
const COLUMNS = 4;
/** Wide enough for the grid, so nothing wraps. */
const WINDOW = { width: 1100, height: 1000 };
const SCALE = 2;

/** An image runs no script, and the ids of two files never meet. */
const dataAddress = (svg: string): string =>
  `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

function cell(svg: string, number: number): string {
  const images = SIZES.map((size) => `<img src="${dataAddress(svg)}" height="${size}" alt="">`);
  return `<figure><figcaption>${number}</figcaption><div>${images.join('')}</div></figure>`;
}

const page = (svgs: string[]): string =>
  [
    '<!doctype html>',
    '<html lang="en" data-example="shown">',
    '<meta charset="utf-8">',
    '<style>',
    'body { margin: 0; background: #fff; color: #111; font: 16px sans-serif; }',
    `#rough { display: inline-grid; grid-template-columns: repeat(${COLUMNS}, max-content);`,
    '  gap: 32px; padding: 32px; background: #fff; }',
    'figure { margin: 0; }',
    'figcaption { margin-bottom: 8px; }',
    'figure div { display: flex; align-items: flex-end; gap: 16px; }',
    '</style>',
    `<main id="rough">${svgs.map((svg, at) => cell(svg, at + 1)).join('')}</main>`,
    '',
  ].join('\n');

/** The rough shapes of the draft's latest version, in numbered order, until one is missing. */
function readShapes(drafts: DraftStore, slug: string, folder: string): string[] {
  const shapes: string[] = [];
  for (;;) {
    const text = drafts.readText(slug, `${folder}/rough/${shapes.length + 1}.svg`);
    if (text === undefined) return shapes;
    shapes.push(text);
  }
}

/**
 * Draws the rough shapes on one sheet. Not craft is `DRAFT_KIND`; no shape is `USAGE`, before a
 * browser opens; a shot that fails is `USAGE` with the reason, and no browser is `BROWSER_MISSING`.
 */
export async function roughSheet(deps: RoughDeps, slug: string): Promise<RoughSheet> {
  const { drafts, t } = deps;
  const draft = loadDraft(drafts, slug);
  requireCraft(draft);
  const version = latestVersion(draft);
  const folder = versionFolder(version);
  const shapes = readShapes(drafts, slug, folder);
  if (shapes.length === 0) {
    const path = join(drafts.dir(slug), folder, 'rough');
    throw new KitvasError('USAGE', { detail: t('craft.rough.none', { path }) });
  }
  drafts.writeText(slug, `${folder}/build/rough/index.html`, page(shapes));
  const dir = join(drafts.dir(slug), folder, 'build', 'rough');
  const sheet = join(dir, 'sheet.png');
  const shooter = await openShooter(deps.browser);
  try {
    const [report] = await shooter.shoot({
      page: join(dir, 'index.html'),
      ...WINDOW,
      scale: SCALE,
      shots: [{ search: '', target: '#rough', reach: false, out: sheet }],
    });
    if (report?.state !== 'written') {
      const error = report?.state === 'failed' ? report.error : 'no shot was taken';
      throw new KitvasError('USAGE', { detail: t('craft.rough.failed', { error }) });
    }
  } finally {
    await shooter.close();
  }
  return { slug, version, shapes: shapes.length, sheet };
}
