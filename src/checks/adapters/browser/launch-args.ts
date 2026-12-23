// The flags every browser of the checks starts with, at both launch sites.

/**
 * Sub-pixel text off: a page drawn on a layer and one drawn plain give the same pixels. WebRTC sends
 * its own UDP, which no host rule sees, so it may not go past a proxy.
 */
export const BROWSER_ARGS: readonly string[] = [
  '--disable-lcd-text',
  '--webrtc-ip-handling-policy=disable_non_proxied_udp',
];

/** The host rule that leaves a browser no name or address to reach. The first rule that matches wins. */
export const NO_HOSTS = 'MAP * ~NOTFOUND';

/**
 * The browser's own sandbox, which Playwright leaves off: this browser opens strangers' sites and
 * untrusted drafts. Off on Linux, where a container, or Ubuntu 24.04, gives a program no user
 * namespace, and the browser would not start.
 */
export const CHROMIUM_SANDBOX = process.platform !== 'linux';
