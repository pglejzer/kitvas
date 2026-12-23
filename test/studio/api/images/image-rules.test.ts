import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeBase64, looksLikeMarkup } from '../../../../src/studio/api/images/image-rules.ts';

const bytes = (...values: number[]): Uint8Array => new Uint8Array(values);
const text = (value: string): Uint8Array => new TextEncoder().encode(value);

test('SVG and HTML are told as markup, with or without a byte order mark or spaces', () => {
  assert.equal(looksLikeMarkup(text('<svg xmlns="http://www.w3.org/2000/svg"/>')), true);
  assert.equal(looksLikeMarkup(text('  \n<?xml version="1.0"?><svg/>')), true);
  assert.equal(looksLikeMarkup(text('\uFEFF<svg/>')), true);
  assert.equal(looksLikeMarkup(text('<!doctype html><script>1</script>')), true);
  assert.equal(looksLikeMarkup(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), false);
});

test('base64 is read only when it is base64', () => {
  assert.deepEqual([...(decodeBase64('aGk=') ?? [])], [104, 105]);
  assert.deepEqual([...(decodeBase64('') ?? [1])], []);
  assert.equal(decodeBase64('aGk'), null);
  assert.equal(decodeBase64('aGk!'), null);
  assert.equal(decodeBase64('a b='), null);
  assert.equal(decodeBase64('data:image/png;base64,aGk='), null);
});
