# 0113. A draft frames its prototype origin's files, and the key guards who frames

Date: 2026-12-02. Status: accepted. Changes ADR 0022 in part (who may frame a prototype). Plan 40.

## Context

A draft could frame nothing. The prototype origin's policy had `default-src 'none'` and no `frame-src`, so every `<iframe>` in a draft stayed blank in the studio, though the check, which opens the build from disk, drew it. A showcase page that shows another prototype live, or a page with a demo in a frame, could not be built. The owner decided (2026-12-02) that a draft may frame files of its own prototype origin, and that other sites stay blocked.

The prototype page runs in an opaque sandbox (`sandbox allow-scripts`, no `allow-same-origin`): ADR 0027 keeps it from reaching the studio with the studio's cookie, which every port of the host receives.

## Decision

- **The prototype's policy gets `frame-src` with the prototype origin**, under its three host names. A frame of any other site stays blank.
- **The prototype's responses send no `frame-ancestors`.** Who may frame a prototype file is guarded by the random key in every address, new on each start and known only to the studio. A page without the key gets the same 404 as a missing file.
- **A framed navigation is let through whatever its `sec-fetch-site`** (`sec-fetch-dest` `iframe` or `frame`), because a sandboxed page's frames of its own files come as `cross-site`. A top-level navigation from another site is still refused and logged, and `object` or `embed` from another site still is.
- **Kept:** the opaque sandbox, `default-src 'none'`, and the studio's own `frame-ancestors 'self'`.

## Turned down

- **`frame-ancestors` naming the studio and the prototype origin.** Chrome and Edge do not match a sandboxed page by the origin it came from: the browser test refused the draft's frame of its own file with "Framing … violates … frame-ancestors <studio> <prototype>". The policy would block the very frames it was to allow.
- **`allow-same-origin` on the prototype's sandbox**, which would give the page a real origin that `frame-ancestors` could name. The prototype would then run on a real origin of the host the studio's cookie goes to, and the separation of ADR 0022 and ADR 0027 would rest on the port alone.

## Consequences

- A page that knows the key could frame a prototype file. The key never leaves the studio's pages and the prototype's own addresses, and changes on every start. Inside such a frame the prototype is still opaque, holds no token, and is only shown.
- Any prototype page can frame any other prototype file it can name: another draft's or a kit example's, under the same key. Each stays in the same sandbox.
- The prototype origin no longer refuses or logs a cross-site framed request; a cross-site page load is still refused and logged.
- The browser test proves the frames in Chromium (Chrome, Edge). Another browser that matched an opaque ancestor differently changes nothing here, since no `frame-ancestors` is sent.
- `frameHeaders` takes only the prototype origin's port.
