// The page server answers a check's page addresses on 127.0.0.1: only a file inside the build folder
// registered for the token the request carries, at the page address's own host, and an empty answer
// to the browser's own icon request. Everything else is the 404 the browser's routing gave, so a
// page that can reach the network never reads the rest of the disk.

import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { type IncomingHttpHeaders, request } from 'node:http';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import {
  type PageServer,
  ROOT_HEADER,
  startPageServer,
} from '../../../../src/checks/adapters/browser/page-server.ts';
import { PAGE_ORIGIN, pageAddress } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';

const HOST = new URL(PAGE_ORIGIN).host;

let server: PageServer;
// A space and a letter outside ASCII, so the path carries encoded characters.
const dir = join(tempDir('kitvas-served-'), 'a b ł');
const build = join(dir, 'build');
const other = join(dir, 'other');

before(async () => {
  server = await startPageServer();
});

after(async () => {
  await server.close();
});

/** Writes `text` at `rel` under the fixture folder and gives the file. */
function put(rel: string, text: string): string {
  const file = join(dir, ...rel.split('/'));
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
  return file;
}

/** The path a page address names, as the browser sends it to the server. */
const pathOf = (file: string, search = ''): string =>
  `${new URL(pageAddress(file)).pathname}${search}`;

type Answer = { status: number; headers: IncomingHttpHeaders; body: string };

/** One request to the server, as the browser sends it through the host rule. */
function ask(path: string, headers: Record<string, string>, method = 'GET'): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const asked = request(
      { host: '127.0.0.1', port: server.port, path, method, headers },
      (response) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () =>
          resolve({
            status: response.statusCode ?? 0,
            headers: response.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          }),
        );
      },
    );
    asked.on('error', reject);
    asked.end();
  });
}

/** The headers of a page of `root`'s context: its host and the token registered for it. */
const of = (root: string): Record<string, string> => ({
  host: HOST,
  [ROOT_HEADER]: server.register(root),
});

test('a file inside the registered root answers with its type, no-cache and an ETag', async () => {
  const sheet = put('build/css/index.css', '.probe { color: red; }\n');
  const script = put('build/js/index.js', 'void 0;\n');
  const page = put('build/html/index.html', '<!doctype html><title>probe</title>');
  const headers = of(build);

  const css = await ask(pathOf(sheet), headers);
  assert.equal(css.status, 200);
  assert.equal(css.body, '.probe { color: red; }\n');
  assert.match(String(css.headers['content-type']), /^text\/css/);
  assert.equal(css.headers['cache-control'], 'no-cache');
  assert.match(String(css.headers.etag), /^(W\/)?"[^"]+"$/);

  const js = await ask(pathOf(script), headers);
  assert.match(String(js.headers['content-type']), /^text\/javascript/);
  // The page's own query does not change the file it names.
  const html = await ask(pathOf(page, '?example=A.1'), headers);
  assert.equal(html.status, 200);
  assert.match(String(html.headers['content-type']), /^text\/html/);
});

test('HEAD answers like GET, with no body', async () => {
  const sheet = put('build/css/head.css', '.head { color: blue; }\n');
  const head = await ask(pathOf(sheet), of(build), 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.match(String(head.headers['content-type']), /^text\/css/);
  assert.equal(head.headers['cache-control'], 'no-cache');
});

// A catalog is rebuilt at the same address between rounds: a kept page revalidates its files.
test('a repeat with the ETag answers 304 with no body, until the file changes', async () => {
  const file = put('build/js/bundle.js', 'globalThis.round = 1;\n');
  const headers = of(build);
  const first = await ask(pathOf(file), headers);
  const etag = String(first.headers.etag);

  const again = await ask(pathOf(file), { ...headers, 'if-none-match': etag });
  assert.equal(again.status, 304);
  assert.equal(again.body, '');

  put('build/js/bundle.js', 'globalThis.round = 2; // rebuilt\n');
  const rebuilt = await ask(pathOf(file), { ...headers, 'if-none-match': etag });
  assert.equal(rebuilt.status, 200);
  assert.equal(rebuilt.body, 'globalThis.round = 2; // rebuilt\n');
  assert.notEqual(rebuilt.headers.etag, etag);
});

test("everything but a file of the token's root answers 404 Not found", async () => {
  const inside = put('build/css/inside.css', '.inside {}\n');
  const outside = put('outside.txt', 'private');
  const elsewhere = put('other/css/index.css', '.other {}\n');
  const headers = of(build);
  const noToken = { host: HOST };
  const asked: [string, Promise<Answer>][] = [
    ['a file outside the root', ask(pathOf(outside), headers)],
    ['a file of another root', ask(pathOf(elsewhere), headers)],
    ['a missing file', ask(pathOf(join(build, 'img', 'gone.png')), headers)],
    ['the root folder itself', ask(pathOf(build), headers)],
    ['an unknown token', ask(pathOf(inside), { ...headers, [ROOT_HEADER]: 'made-up' })],
    ['no token', ask(pathOf(inside), noToken)],
    ['another host', ask(pathOf(inside), { ...headers, host: `127.0.0.1:${server.port}` })],
    ['a POST', ask(pathOf(inside), headers, 'POST')],
  ];
  for (const [what, answer] of asked) {
    const { status, body } = await answer;
    assert.deepEqual({ what, status, body }, { what, status: 404, body: 'Not found' });
  }
});

// The browser asks for it by itself on a page that names no icon; a 404 logged a console error,
// which the routing never caused, and the page was not clean.
test('/favicon.ico answers 204 with no body, whatever its token', async () => {
  const asked: [string, Promise<Answer>][] = [
    ['a page token', ask('/favicon.ico', of(build))],
    ['an unknown token', ask('/favicon.ico', { host: HOST, [ROOT_HEADER]: 'made-up' })],
    ['no token', ask('/favicon.ico', { host: HOST })],
    ['HEAD', ask('/favicon.ico', { host: HOST }, 'HEAD')],
  ];
  for (const [what, answer] of asked) {
    const { status, body } = await answer;
    assert.deepEqual({ what, status, body }, { what, status: 204, body: '' });
  }
});

test('two roots each answer only their own files', async () => {
  const mine = put('build/css/mine.css', '.mine {}\n');
  const theirs = put('other/css/theirs.css', '.theirs {}\n');
  const forBuild = of(build);
  const forOther = of(other);
  assert.equal((await ask(pathOf(mine), forBuild)).status, 200);
  assert.equal((await ask(pathOf(theirs), forOther)).status, 200);
  assert.equal((await ask(pathOf(theirs), forBuild)).status, 404);
  assert.equal((await ask(pathOf(mine), forOther)).status, 404);
});
