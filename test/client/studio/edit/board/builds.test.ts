import assert from 'node:assert/strict';
import { test } from 'node:test';
import { takesBuild } from '../../../../../client/studio/edit/board/builds.ts';

const THINGS = ['Quote', 'PriceCard'];

test('the frames that take a build are those whose files changed', () => {
  const table: { files: string[]; page: boolean; quote: boolean; price: boolean }[] = [
    { files: ['src/tsx/Hero.tsx'], page: true, quote: true, price: true },
    { files: ['src/scss/hero.scss'], page: true, quote: true, price: true },
    { files: ['src/tsx/sections/Hero.tsx'], page: true, quote: false, price: false },
    { files: ['src/scss/sections/hero.scss'], page: true, quote: false, price: false },
    { files: ['src/tsx/sketches/A.tsx'], page: true, quote: false, price: false },
    { files: ['src/tsx/board/Quote.tsx'], page: false, quote: true, price: false },
    { files: ['src/scss/board/price-card.scss'], page: false, quote: false, price: true },
    {
      files: ['src/tsx/board/Quote.tsx', 'src/scss/board/quote.scss', 'src/tsx/sections/Hero.tsx'],
      page: true,
      quote: true,
      price: false,
    },
    { files: ['board/things.json'], page: false, quote: false, price: false },
    {
      files: ['board/things.json', 'src/tsx/board/Quote.tsx'],
      page: false,
      quote: true,
      price: false,
    },
    { files: ['src/json/options.json'], page: true, quote: true, price: true },
    { files: ['kit/tokens.css'], page: true, quote: true, price: true },
    { files: [], page: true, quote: true, price: true },
  ];
  for (const row of table) {
    const takes = takesBuild(row.files, THINGS);
    assert.deepEqual(
      [takes(null), takes('Quote'), takes('PriceCard')],
      [row.page, row.quote, row.price],
      row.files.join(' '),
    );
  }
});
