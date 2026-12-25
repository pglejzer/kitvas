import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ORIGINAL_MAX, originalIssue } from '../../src/kit/domain/original-issue.ts';

const BUTTON =
  '<acme-button data-kv-scope="Button"><button type="button" class="btn">Save</button></acme-button>';

test('a plain fragment is accepted, with a relative address and a data address', () => {
  assert.equal(originalIssue(BUTTON), undefined);
  assert.equal(originalIssue('<img src="src/assets/logo.svg" alt="">'), undefined);
  assert.equal(originalIssue('<img src="data:image/svg+xml,%3Csvg/%3E" alt="">'), undefined);
  assert.equal(
    originalIssue('<header class="top"><p>Visit https://acme.test</p></header>'),
    undefined,
  );
  assert.equal(originalIssue('<base-button><meta-data></meta-data></base-button>'), undefined);
  // The sheets of an element's own tree reach nothing outside it.
  assert.equal(
    originalIssue(
      '<acme-chip><template shadowrootmode="open"><style>:host{}</style><style>b{}</style><b></b></template></acme-chip>',
    ),
    undefined,
  );
  // A component may draw what it holds, then an element of its own.
  assert.equal(originalIssue('Delete it? <button type="button">Delete</button>'), undefined);
});

test('each thing an original may not hold is refused by name', () => {
  const refused: [string, string][] = [
    ['<!DOCTYPE html><p>x</p>', 'it holds a doctype'],
    ['<div><script>alert(1)</script></div>', 'it holds a <script> tag'],
    ['<div><STYLE>p{}</STYLE></div>', 'it holds a <style> tag'],
    [
      '<template shadowrootmode="open"><style></style ><script>go()</script><style></style></template>',
      'it holds a <style> tag',
    ],
    [
      '<template shadowrootmode="open"><style>@import "https://acme.test/a.css";</style></template>',
      'it holds an outside address',
    ],
    ['<div><link rel="stylesheet" href="a.css"></div>', 'it holds a <link> tag'],
    ['<div><iframe src="a.html"></iframe></div>', 'it holds a <iframe> tag'],
    ['<html><p>x</p></html>', 'it holds a <html> tag'],
    ['<div><base href="/"></div>', 'it holds a <base> tag'],
    ['<button onclick="go()">x</button>', 'it holds the attribute "onclick"'],
    ['<img src="a.png" alt="" onError=x>', 'it holds the attribute "onerror"'],
    ['<a href="javascript:go()">x</a>', 'it holds a javascript: address'],
    ['<img src="https://acme.test/a.png" alt="">', 'it holds an outside address'],
    ['<img src=//acme.test/a.png alt="">', 'it holds an outside address'],
    ['<div style="background: url(http://acme.test/a.png)">x</div>', 'it holds an outside address'],
    ['Save', 'it holds no element'],
    [`<p>${'x'.repeat(ORIGINAL_MAX)}</p>`, `it is over ${ORIGINAL_MAX} characters`],
  ];
  for (const [markup, reason] of refused) assert.equal(originalIssue(markup), reason, markup);
});
