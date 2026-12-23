import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  type CraftSubject,
  createDraft,
  type FontReader,
  type Letters,
  type SetGlyph,
  writeLetters,
} from '../../../../src/drafts/index.ts';
import { KitvasError } from '../../../../src/shared/index.ts';
import { NOW, shopDraft, TINY, tempDrafts } from '../../../helpers/draft/drafts.ts';

const t = (key: string): string => key;

const read: FontReader = (_font, weight, text) =>
  Promise.resolve({
    family: 'Acme Sans',
    weight,
    licenceText: 'SIL Open Font License',
    ascent: 1000,
    descent: -250,
    capHeight: 700,
    xHeight: 500,
    glyphs: [...text].map(
      (char): SetGlyph => ({
        char,
        advance: 500,
        xOffset: 0,
        yOffset: 0,
        path: [{ command: 'moveTo', args: [0, 0] }],
      }),
    ),
  });

function craftDraft(subject: CraftSubject) {
  const drafts = tempDrafts();
  createDraft(drafts.store, {
    slug: 'spark',
    title: 'Spark',
    kit: TINY,
    now: NOW,
    kind: 'craft',
    craft: { subject, name: 'Spark', description: 'A mark for the Spark shop.' },
  });
  return drafts.store;
}

const input = { slug: 'spark', text: 'Spark', font: 'acme.ttf', weight: 600 };

test('the letters and their picture stand in the latest version', async () => {
  const drafts = craftDraft('logo');
  const written = await writeLetters({ drafts, read, t }, input);
  const folder = join(drafts.dir('spark'), 'v1', 'letters');
  assert.deepEqual(written, {
    slug: 'spark',
    version: 1,
    json: join(folder, 'acme-sans-600.json'),
    svg: join(folder, 'acme-sans-600.svg'),
    font: 'Acme Sans',
    weight: 600,
    licence: 'SIL Open Font License',
  });
  const kept = drafts.readJson('spark', 'v1/letters/acme-sans-600.json') as Letters;
  assert.equal(kept.text, 'Spark');
  assert.equal(kept.letters.length, 5);
  assert.match(drafts.readText('spark', 'v1/letters/acme-sans-600.svg') ?? '', /^<svg /);
});

test('only a logo has letters', async () => {
  for (const subject of ['icon', 'component'] as const) {
    await assert.rejects(writeLetters({ drafts: craftDraft(subject), read, t }, input), {
      code: 'USAGE',
      params: { detail: 'craft.letters.notLogo' },
    });
  }
  const { store } = shopDraft();
  await assert.rejects(writeLetters({ drafts: store, read, t }, { ...input, slug: 'shop' }), {
    code: 'DRAFT_KIND',
  });
});

test('a letter the font lacks writes nothing', async () => {
  const drafts = craftDraft('logo');
  const lacks: FontReader = () =>
    Promise.reject(new KitvasError('FONT_LETTER_MISSING', { letters: 'k', font: 'Acme Sans' }));
  await assert.rejects(writeLetters({ drafts, read: lacks, t }, input), {
    code: 'FONT_LETTER_MISSING',
  });
  assert.equal(drafts.exists('spark', 'v1/letters'), false);
});
