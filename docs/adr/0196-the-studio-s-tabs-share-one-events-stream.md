# 0196. The studio's tabs share one events stream

Date: 2026-12-29. Status: accepted. Changes ADR 0024 in part (a tab no longer opens a stream of its own).

## Context

Every studio page kept the stream of ADR 0024 open for as long as its tab was. A browser opens at most six connections to one address over HTTP/1.1, so with six tabs open the seventh never loaded. Ten sketches opened one after another stopped at the seventh; with the stream blocked all ten loaded in under half a second each.

## Decision

One tab reads the stream and tells the others what it hears (`client/studio/live/shared.ts`). The one that reads holds a web lock, and events and the stream's health go over a `BroadcastChannel`. When it closes or loads itself again, the browser gives the lock to the next tab, which asks for what came after the last event it heard (`Last-Event-ID`).

Turned down:

- **A tab nobody sees closes its stream.** A sharing ends ten minutes after the host's last studio page closed (ADR 0176), and the studio knows an open page by its stream: a look at another tab would send the guests away.
- **A shared worker that reads for all tabs.** It is one more script to serve, and the pages' policy (`require-trusted-types-for 'script'`) would have to let a page start scripts by address.
- **HTTP/2, which has no such limit.** Browsers speak it only over TLS, and the studio has no certificate.

## Consequences

Any number of tabs load. `events.count()` now counts browsers, not tabs; the sharing asks only whether it is above zero.
