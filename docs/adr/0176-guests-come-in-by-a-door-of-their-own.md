# 0176. Guests come in by a door of their own

Date: 2026-12-23. Status: accepted (owner decision). Changes ADR 0042 in part: a sharing keeps the studio awake. Builds on ADR 0040. Plan 69.

## Context

A person shares one draft with a link, so that others see it live, point, select and comment. The studio listens on 127.0.0.1 only and can do everything its person can: edit, build, reach Claude, open every draft of the project. How people get in was settled earlier: a Cloudflare Quick Tunnel, free and with no account. Open was what the tunnel leads to.

## Decision

- **A door of its own.** While a draft is shared, the studio process opens one more small server on 127.0.0.1, and one tunnel leads to it. The door is handed one draft and has nothing to ask for another with. The studio's two servers never hear the tunnel.
- **Nine rules** hold that in the code's shape. They are in `src/studio/door/AGENTS.md`, and breaking one needs a new ADR. A guest's message moves a pointer, a selection or a comment, or changes that guest's own name.
- **One new package:** `ws` 8.23.4, for the live line. Compression is off and a message has a small size limit.
- **Comments stay in kitvas's data folder,** never in the project, so Claude does not read them.
- **A sharing starts only by a click,** after a notice. No command starts one or prints a link.
- **The guests' pages use kitvas's own colours,** in the copper accent, whatever accent the host picked.

## Turned down

- **The tunnel leading to the studio, with a filter in it.** Every route added later would depend on one comparison.
- **A relay hosted by kitvas.** It needs an account and a server that sees drafts.
- **ngrok or a named tunnel.** Each needs an account or a domain.
- **Tailscale.** An app and an account for each guest.
- **A port opened on the router.**
- **The WebSocket protocol written by hand.** It is what strangers' bytes reach first.
- **Pictures instead of the live page.**
- **Guests' words beside `notes.json` in the project.** Claude reads the project's files.

## Consequences

- The studio does not stop when idle while a draft is shared, and the sharing ends 10 minutes after the host's last studio page closed. The two servers of ADR 0040 stay as they are.
- A guest needs no account and installs nothing. The host installs `cloudflared` once; kitvas never installs it.
- Cloudflare ends the encryption and can see the traffic.
- Each sharing has a new address, so the links of an earlier one are dead.
- Comments stay on the host's computer and do not travel with the project's git.
- Tried so far on Windows. On Linux and macOS sharing is experimental.
