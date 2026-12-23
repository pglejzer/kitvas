# 0161. A compiled example may hold hook lines, open itself at mount, render on the server, and the page gives back `findDOMNode`

Date: 2026-12-21. Status: accepted. Builds on ADR 0157 and ADR 0159. Plan 55.

## Context

After plan 54, 226 components of 18 kits stayed open and 172 had no example. The causes that remained were things React and HTML do, not names: a component whose example calls a hook, a component that draws nothing until its expander button is pressed, a component that draws only on the server, and a package that calls `findDOMNode`, which a later React no longer has.

## Decision

- **Hook lines.** An example's leading lines that start with `const ` are statements of its function. `liftHooks` writes each hook call of an example as `const <name> = <call>;`, in order, when the compiler writes kit.json. The catalog writes those lines before `return (<>`, so the line count and the element ids stay, and an example with no `const` line gives the same bytes as before. The Insert pane does not insert such an example (it needs a statement), and the makers' rule R-COMPOSE-6 tells them where to write the lines.
- **`opens`.** An example may carry `opens: true`. The catalog's render presses the first `button[aria-expanded="false"]` inside `flushSync` right after the first render, so every reader (verify, previews, the kit page) sees the example open at rest. A draft mounts through the draft's entry: closed until a person presses it, as in the package's own app.
- **`server`.** An example may carry `server: true`. The catalog draws it with `renderToString` of `react-dom/server`, inside the same providers, and puts the markup into `#root` through `createContextualFragment`, so its scripts run. The server renderer is imported only when some example has the field. A draft renders such an example on the client, where React warns, as the package's own client app would.
- **`findDOMNode` given back.** `client/frame/page/react/find-dom-node.ts`, imported by the catalog entry and first in the draft's vendor part (a module reads react-dom when it loads), puts `findDOMNode` on react-dom's exports when it is missing: `null` for nothing, the element itself, else the first host node under the instance's fiber.

## Turned down

- **A draft check for hooks below the top level.** It would flag the code, not make the example draw, and the lift already writes them at the top.
- **A hook wrapper component.** A component of kitvas's own around an example puts a name of its own in every tree and hides the hook from the reader of the example.
- **"Drawn after a press" while the example shows it closed.** A reader of the kit page, a preview or verify would see a closed component and no sign of what it is.
- **An example that presses itself.** Code in an example that clicks its own button is behaviour in kit.json, which the example does not hold.
- **"Nothing" as an outcome.** A component that draws nothing at rest stays open, not marked as done.
- **Overlay left open.** An overlay left open at mount covers the page for every other example drawn on it.

## Consequences

- `opens` presses only a `button[aria-expanded="false"]` in `#root`; a trigger that is no such button, hover or key only, and a right-click are not covered.
- `findDOMNode` reads React's internals (`_reactInternals`, the fiber's `child`, `sibling`, `tag` and `stateNode`); a later React may change them, and the function then answers `null`.
- A draft that holds a `server` example still shows React's warning on the client.
