// `stackPngs`: slices of one page joined into one PNG. Pure; the slices are built here by hand with
// every row filter, because a browser filters the first row of a slice as if nothing were above it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crc32, deflateSync } from 'node:zlib';
import { stackPngs } from '../../../../src/checks/adapters/browser/png-stack.ts';
import { decodePng, pngSize } from '../png.ts';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, check]);
}

function paeth(left: number, up: number, corner: number): number {
  const guess = left + up - corner;
  const toLeft = Math.abs(guess - left);
  const toUp = Math.abs(guess - up);
  const toCorner = Math.abs(guess - corner);
  if (toLeft <= toUp && toLeft <= toCorner) return left;
  return toUp <= toCorner ? up : corner;
}

/** One row of raw bytes filtered with `type`, against the row above (zeros for the first row). */
function filtered(type: number, row: number[], above: number[], bpp: number): number[] {
  return row.map((value, x) => {
    const left = x >= bpp ? (row[x - bpp] ?? 0) : 0;
    const up = above[x] ?? 0;
    const corner = x >= bpp ? (above[x - bpp] ?? 0) : 0;
    const guess = [0, left, up, Math.floor((left + up) / 2), paeth(left, up, corner)][type] ?? 0;
    return (value - guess) & 0xff;
  });
}

/** A slice whose pixel at (x, y) is `colour(x, y)` (bpp bytes) and whose row y uses `filters[y]`. */
function slice(
  width: number,
  bpp: 3 | 4,
  filters: number[],
  colour: (x: number, y: number) => number[],
  seed = 0,
): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(filters.length, 4);
  header.set([8, bpp === 4 ? 6 : 2, 0, 0, 0], 8);
  const lines: number[] = [];
  let above: number[] = new Array<number>(width * bpp).fill(0);
  filters.forEach((type, y) => {
    const row: number[] = [];
    for (let x = 0; x < width; x += 1) row.push(...colour(x + seed, y + seed));
    lines.push(type, ...filtered(type, row, above, bpp));
    above = row;
  });
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.from(lines))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const rgba = (x: number, y: number): number[] => [
  (x * 70 + y * 13) & 0xff,
  (x * 31 + y * 97) & 0xff,
  (x * 5 + y * 201) & 0xff,
  255 - ((x + y) & 0x3f),
];
const rgb = (x: number, y: number): number[] => rgba(x, y).slice(0, 3);

for (const [name, bpp, colour] of [
  ['RGBA', 4, rgba],
  ['RGB', 3, rgb],
] as const) {
  test(`${name} slices stack into one image whatever filter their first row used`, () => {
    for (const first of [0, 1, 2, 3, 4]) {
      const top = slice(3, bpp, [1, 2], colour);
      const bottom = slice(3, bpp, [first, 3, 4], colour, 10);
      const stacked = stackPngs([top, bottom]);
      assert.deepEqual(pngSize(stacked), [3, 5]);
      const joined = decodePng(stacked);
      const a = decodePng(top);
      const b = decodePng(bottom);
      for (let y = 0; y < 5; y += 1) {
        for (let x = 0; x < 3; x += 1) {
          const want = y < 2 ? a.pixel(x, y) : b.pixel(x, y - 2);
          assert.deepEqual(joined.pixel(x, y), want, `filter ${first}, pixel ${x},${y}`);
        }
      }
    }
  });
}

test('a slice of another width is refused', () => {
  const a = slice(3, 4, [0], rgba);
  const b = slice(4, 4, [0], rgba);
  assert.throws(() => stackPngs([a, b]));
});
