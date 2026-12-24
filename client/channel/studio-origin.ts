// The origin of the page around a prototype frame, for `postMessage` and for the check of what comes
// in. The two share the scheme and the host name: on this machine only the port differs, and behind
// a tunnel nothing does.

/** As `event.origin` writes it: `URL` leaves the scheme's own port out (`:80`, `:443`). */
export const studioOrigin = (
  { protocol, hostname }: Pick<Location, 'protocol' | 'hostname'>,
  port: number,
): string => new URL(`${protocol}//${hostname}:${port}`).origin;
