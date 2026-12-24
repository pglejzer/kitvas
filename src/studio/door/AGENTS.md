# src/studio/door

The one server a stranger on the internet can reach: a tunnel leads to it while the host shares a draft. It is there from the click that starts a sharing to its end. The studio's own two servers never hear the tunnel.

## Nine rules

A change that breaks one of them needs a new ADR first.

1. **One draft, handed in.** `openDoor` gets a `SharedDraft` and nothing else to read with. Nothing here takes a slug, a path, a project or a kit, so there is nothing to ask for another draft with.
2. **An address is matched by letter.** The path is compared as it came (`serve.ts`), never decoded, joined or resolved. A file is a name looked up in a list, never a path.
3. **Anything else is the same bare 404**: no body, no header that names kitvas, no hint of what was wrong. An error is one too. In doubt, no.
4. **No value of a request goes on.** None enters a header, a log line, a file's name or a command, and a guest's own address is never read.
5. **A guest's message moves a pointer, a selection or a comment, or changes their own name, and nothing else.** Its schema (`room/messages.ts`) is strict: an unknown type or field refuses the whole message.
6. **Links, codes, sessions and keys are the door's alone.** They are in memory only, told once to the caller that made them, and never logged. The log gets fixed sentences.
7. **One use, five tries, an end that is at once.** A try is counted before the code is compared. A new link or "End access" kills the session, the key and the open connections in the same call.
8. **Every socket has an `error` listener before anything else happens to it**, a refused one too (`socket.ts`): an unheard error ends the whole studio.
9. **It imports its own folder and a short list.** `doorViolations` in `test/helpers/architecture.ts` holds the list, through every file on the way. Something the door needs is handed to it, not imported.

## How it works

- `door.ts` puts the parts together: `passes.ts` knows who may come in, `serve.ts` answers HTTP, `socket.ts` opens connections, `room/` holds what they say and hear.
- The order of the checks is the tunnel's whole name in `Host`, no repeated header, the method, the address, then the session or the key. Keep it. The loopback names are refused: a page on this computer is a stranger too.
- The host's page comes in by `host()`, from the studio's server, which made its checks.
- What a message or an event sets off runs in `safely`: a throw in a socket's listener would end the studio.
- A slow connection gets fewer moves, never a queue (`createOutbox` in `room/limits.ts`). Send through `tell`, never on the socket.
- A new address or message needs its line in `test/studio/door/`, for a stranger, a guest and a guest whose access ended.
