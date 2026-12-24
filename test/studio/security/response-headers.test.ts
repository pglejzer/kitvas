import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARKUP_POLICY } from '../../../src/shared/values/names.ts';
import {
  frameHeaders,
  loopback,
  studioHeaders,
} from '../../../src/studio/security/response-headers.ts';

test('studio responses: nonce for inline code, the prototype origin framed, the rest locked', () => {
  const headers = studioHeaders('N0nce==', 5001);
  const csp = headers['content-security-policy'] ?? '';
  assert.match(csp, /script-src 'self' 'nonce-N0nce=='/);
  assert.match(csp, /style-src 'self' 'nonce-N0nce=='/);
  const frames = 'http://127.0.0.1:5001 http://localhost:5001 http://kitvas.localhost:5001';
  assert.ok(csp.includes(`frame-src ${frames};`), csp);
  assert.ok(csp.includes(`img-src 'self' data: ${frames};`), csp);
  for (const part of [
    "default-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "base-uri 'none'",
  ]) {
    assert.ok(csp.includes(part), part);
  }
  assert.equal(headers['x-content-type-options'], 'nosniff');
  assert.equal(headers['referrer-policy'], 'no-referrer');
  assert.equal(headers['cross-origin-opener-policy'], 'same-origin');
  assert.equal(headers['cross-origin-resource-policy'], 'same-origin');
  assert.equal(headers['cache-control'], 'no-store');
  assert.match(headers.vary ?? '', /Sec-Fetch-Site/);
  assert.match(headers['permissions-policy'] ?? '', /camera=\(\)/);
});

test('the studio pages let text become markup through one policy alone', () => {
  const csp = studioHeaders('N0nce', 5001)['content-security-policy'] ?? '';
  assert.deepEqual(sources(csp, 'require-trusted-types-for'), ["'script'"], csp);
  assert.deepEqual(sources(csp, 'trusted-types'), [MARKUP_POLICY], csp);
});

test('prototype responses: sandboxed, files loadable from the sandbox', () => {
  const headers = frameHeaders(loopback(5001));
  const csp = headers['content-security-policy'] ?? '';
  assert.match(csp, /^sandbox allow-scripts;/);
  const self = 'http://127.0.0.1:5001 http://localhost:5001 http://kitvas.localhost:5001';
  assert.ok(csp.includes(`script-src ${self};`), csp);
  assert.ok(csp.includes(`style-src ${self} 'unsafe-inline';`), csp);
  assert.ok(csp.includes(`img-src ${self} data: blob:;`), csp);
  assert.ok(csp.includes(`font-src ${self} data:;`), csp);
  assert.ok(csp.includes("default-src 'none'"));
  assert.ok(!csp.includes('allow-same-origin'));
  assert.equal(headers['cross-origin-resource-policy'], 'cross-origin');
  assert.equal(headers['x-content-type-options'], 'nosniff');
});

/** The sources of one directive of a policy, sorted; undefined when the policy has none. */
function sources(csp: string, name: string): string[] | undefined {
  for (const part of csp.split(';')) {
    const [directive, ...values] = part.trim().split(/\s+/);
    if (directive === name) return values.sort();
  }
  return undefined;
}

test("the prototype's policy frames its own origin and no other", () => {
  const csp = frameHeaders(loopback(5001))['content-security-policy'] ?? '';
  const names = ['127.0.0.1', 'localhost', 'kitvas.localhost'];
  const self = names.map((name) => `http://${name}:5001`);
  // A draft's page may frame the prototype origin's own files, and nothing else.
  assert.deepEqual(sources(csp, 'frame-src'), [...self].sort(), csp);
  assert.equal(sources(csp, 'child-src'), undefined, csp);
  assert.deepEqual(sources(csp, 'default-src'), ["'none'"], csp);
  // Who frames a file is the key's to say: `frame-ancestors` cannot name a sandboxed page's
  // origin, so it would refuse the prototype's own frames.
  assert.equal(sources(csp, 'frame-ancestors'), undefined, csp);
  // The studio's own pages are framed only by the studio.
  const studio = studioHeaders('N0nce', 5001)['content-security-policy'] ?? '';
  assert.deepEqual(sources(studio, 'frame-ancestors'), ["'self'"], studio);
});
