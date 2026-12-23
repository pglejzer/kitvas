// The address a check's browser opens a file of the disk at: a made-up loopback name answered from
// the disk, by a server of kitvas on 127.0.0.1 or by the browser's routing. At a file address a page may not read the
// rules of the sheets it links; at this one it acts as it does in the studio, which serves it over
// http. A loopback name keeps the page a secure context, as a file address and the studio are.

import { fileURLToPath, pathToFileURL } from 'node:url';

export const PAGE_ORIGIN = 'http://kitvas.localhost';

/** The files of a built page that are served over http, by extension, with their Content-Type. */
export const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

/** The page address of a file or folder, encoded as a file address is. */
export const pageAddress = (path: string): string =>
  `${PAGE_ORIGIN}${pathToFileURL(path).pathname}`;

/** The file a page address names, without its query; undefined for one that names no file. */
export function pageFile(address: string): string | undefined {
  try {
    return fileURLToPath(new URL(new URL(address).pathname, 'file://'));
  } catch {
    return undefined;
  }
}
