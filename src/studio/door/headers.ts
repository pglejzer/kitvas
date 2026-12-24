// The headers of everything the door hands out. They are the door's own: the studio's pages may load
// and do more. What a guest may not have is a bare 404 with none of these.

import { frameHeaders } from '../security/response-headers.ts';

/** On every answer to somebody with a link, a session or a key. */
export const EVERY = {
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex',
};

/** The join page and the guest page. `name` is the tunnel's. */
export function pageHeaders(name: string, nonce: string): Record<string, string> {
  const policy = [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    `style-src 'nonce-${nonce}'`,
    "font-src 'self' data:",
    'img-src data:',
    `connect-src 'self' wss://${name}`,
    "frame-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    // The browser itself refuses to turn a text into markup or code.
    "require-trusted-types-for 'script'",
    "trusted-types 'none'",
  ].join('; ');
  return {
    ...EVERY,
    'content-type': 'text/html; charset=utf-8',
    'content-security-policy': policy,
    'cross-origin-opener-policy': 'same-origin',
    'permissions-policy':
      'camera=(), microphone=(), geolocation=(), usb=(), payment=(), display-capture=()',
  };
}

/** A file of the draft, in the same sandbox as in the studio. */
export function draftHeaders(name: string, type: string): Record<string, string> {
  return {
    ...frameHeaders(`https://${name}`),
    ...EVERY,
    // The frame's opaque origin reads the rules of its own style sheets, which is a cross-origin read.
    ...(type.startsWith('text/css') ? { 'access-control-allow-origin': '*' } : {}),
  };
}
