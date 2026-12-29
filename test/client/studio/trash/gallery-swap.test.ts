import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { swapGallery } from '../../../../client/studio/trash/gallery-swap.ts';

const saved = {
  document: globalThis.document,
  location: globalThis.location,
  fetch: globalThis.fetch,
};
afterEach(() => {
  Object.assign(globalThis, saved);
});

test('a list with no filters takes the new body, without loading the page again', async () => {
  const done: string[] = [];
  const next = { name: 'next' };
  const body = {
    querySelectorAll: () => [],
    replaceWith: (node: unknown) => done.push(node === next ? 'swapped' : 'other'),
  };
  const only = (selector: string, found: unknown): unknown =>
    selector === '[data-library-body]' ? found : null;
  Object.assign(globalThis, {
    fetch: async () => new Response('<main></main>'),
    location: { pathname: '/sketches', search: '', reload: () => done.push('reload') },
    document: {
      createElement: () => ({
        content: { querySelector: (selector: string) => only(selector, next) },
      }),
      querySelector: (selector: string) => only(selector, body),
      querySelectorAll: () => [],
      importNode: (node: unknown) => node,
    },
  });
  await swapGallery();
  assert.deepEqual(done, ['swapped']);
});
