// Slices of one page, one PNG each, joined into one PNG: the rows are kept as they are, except the
// first row of every slice after the first, which the browser filtered as if no row were above it.

import { crc32, deflateSync, inflateSync } from 'node:zlib';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

type Slice = { width: number; height: number; bpp: number; rows: Buffer };

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, check]);
}

/** The size, the bytes a pixel takes and the unzipped rows of an 8-bit RGB or RGBA PNG. */
function readSlice(bytes: Uint8Array): Slice {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const data: Buffer[] = [];
  let width = 0;
  let height = 0;
  let bpp = 0;
  let offset = SIGNATURE.length;
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const body = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      const [depth, colour, , , interlace] = body.subarray(8, 13);
      if (depth !== 8 || (colour !== 2 && colour !== 6) || interlace !== 0) {
        throw new Error('a slice must be 8-bit RGB or RGBA with no interlace');
      }
      bpp = colour === 6 ? 4 : 3;
    }
    if (type === 'IDAT') data.push(body);
    offset += length + 12;
  }
  return { width, height, bpp, rows: inflateSync(Buffer.concat(data)) };
}

/** The first row put to filter 0: unfiltered against a row of zeros above it. */
function unfilterFirstRow({ rows, width, bpp }: Slice): void {
  const filter = rows[0];
  if (filter === 0 || filter === 2) {
    rows[0] = 0;
    return;
  }
  for (let x = 1; x <= width * bpp; x += 1) {
    const left = x > bpp ? (rows[x - bpp] ?? 0) : 0;
    // With nothing above, Paeth picks the left byte, as the Sub filter adds it.
    rows[x] = ((rows[x] ?? 0) + (filter === 3 ? Math.floor(left / 2) : left)) & 0xff;
  }
  rows[0] = 0;
}

/** One PNG of the slices, top to bottom; they must be of one width and an 8-bit RGB or RGBA kind. */
export function stackPngs(slices: Uint8Array[]): Uint8Array {
  const read = slices.map(readSlice);
  const [first] = read;
  if (first === undefined) throw new Error('nothing to stack');
  const joined: Buffer[] = [];
  let height = 0;
  for (const [index, slice] of read.entries()) {
    if (slice.width !== first.width || slice.bpp !== first.bpp) {
      throw new Error('slices of different width or kind cannot be stacked');
    }
    if (index > 0) unfilterFirstRow(slice);
    joined.push(slice.rows);
    height += slice.height;
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(first.width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, first.bpp === 4 ? 6 : 2, 0, 0, 0], 8);
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(joined))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
