import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageText, unreviewedOf } from '../../../src/handoff/index.ts';

test('the texts point beside the page and leave the theme attribute to claude.ai', () => {
  assert.equal(
    pageText('a{background:url(../img/a.png)}:root[data-theme="dark"]{}'),
    'a{background:url(img/a.png)}:root[data-kit-theme="dark"]{}',
  );
  assert.equal(
    pageText('e.dataset.theme="dark";e.setAttribute("data-theme",t);s="../img/b.svg"'),
    'e.dataset.kitTheme="dark";e.setAttribute("data-kit-theme",t);s="img/b.svg"',
  );
  // The option's own attribute is another name.
  assert.equal(pageText('[data-opt-theme="dark"]'), '[data-opt-theme="dark"]');
});

test('claude.ai cannot review some picture types and a file with hundreds of data addresses', () => {
  const addresses = (count: number, write: (at: number) => string): string =>
    Array.from({ length: count }, (_, at) => write(at)).join(';');
  const quoted = (at: number): string => `a="data:image/svg+xml,<svg id='${at}'/>"`;
  const bare = (at: number): string => `a{b:url(data:image/png;base64,AA${at})}`;
  assert.deepEqual(
    unreviewedOf([
      { path: 'img/a.avif' },
      { path: 'img/b.HEIC' },
      { path: 'img/c.heif' },
      { path: 'img/d.png' },
      { path: 'index.js', text: addresses(200, quoted) },
      { path: 'index.css', text: addresses(200, bare) },
      { path: 'less.js', text: addresses(199, quoted) },
      // One address written many times is one address.
      { path: 'same.js', text: addresses(300, () => quoted(1)) },
    ]),
    ['img/a.avif', 'img/b.HEIC', 'img/c.heif', 'index.js', 'index.css'],
  );
});
