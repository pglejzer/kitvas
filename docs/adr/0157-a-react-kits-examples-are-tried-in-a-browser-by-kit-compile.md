# 0157. A React kit's examples are tried in a browser by `kit compile`

Date: 2026-12-19. Status: accepted, changed in part by ADR 0159. Plan 53. Decided by the owner on 2026-12-19.

## Context

`kit compile` writes a React kit from a package's types, with an example of each component. An example is made from the types alone, so many did not draw: a component needed its package's provider, a part stood outside the parent it belongs in (a `td` outside a `tr`), or a family's member needed its root. In the lab, `kit compile` then `kit verify` of eight React kits left 1190 examples with render issues. Only a browser tells which version of an example draws.

## Decision

- **The trial runs in `kit compile`.** It opens a browser, draws each compiled example and keeps the version that draws clean. It runs in rounds. Round 0 draws each example as compiled. A kit with no providers then keeps the first `<X>Provider` of the package under which most of a sample of 24 failing examples draws. The later rounds try a component that did not draw clean alone, bare, inside the HTML chain its drawn tag needs, inside its name family, and inside a sibling that drew. The last write keeps what drew, else the compiled example, which is named open. With no browser, kit.json stays as compiled and the CLI says so.
- **A family's root is the member named `<P>Root`,** else the browser trial decides. A part that draws alone stays alone.
- **`kit verify` removes a `className` the package drops.** In a compiled kit, a listed `className` that a drawn element never shows is a wrong claim read from types. Verify takes it out of that component's `styling`, the mirror of the rule that adds it.
- The project's root file (the first script that renders the app) gives the kit its providers, the package's `.css` imports and, for a source styled with the project's Tailwind, the Tailwind entry.

## Turned down

- **The trial in `kit verify`.** Verify judges a kit, and the kit is written by `kit compile`, so the one command that opens a browser is the one that writes.
- **A family's root found by name alone.** The member named `<P>Root` is the root; for any other family the browser trial decides, and a part that draws alone stays alone.
- **Leaving the `className` error in `kit verify`.** The claim comes from types and the package does not honour it, so verify takes it out, as the rule that adds it would.

## Consequences

- Compiling a React kit from types takes longer: 61 to 499 seconds a kit in the lab (Chakra the longest).
- Measured in the lab, examples with render issues across eight kits went from 1190 to 141.
- Causes the rules do not cover yet are in the bugs list (KB-347 to KB-351).
