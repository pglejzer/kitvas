// The end of a frame's address that turns its channel to the studio page on:
// `#kitvas=<channel>&studio=<port>`. The browser side reads the same form (client/channel).
// A page that writes such a frame names it by its channel too: the page is sent with no-store, so
// Back loads it again, and the browser would bring a frame it finds by its old name back at its
// old address, on a channel the new page does not hear.

/** The studio's port: what follows the last `:` of the request's Host. */
export function studioPortOf(host: string): string {
  return host.slice(host.lastIndexOf(':') + 1);
}

export function withChannel(src: string, channel: string, host: string): string {
  return `${src}#kitvas=${channel}&studio=${studioPortOf(host)}`;
}
