# 0187. The package's run and its judge also click

Date: 2026-12-25. Status: accepted. Changes ADR 0129 in part (its "pressed and never clicked").

## Context

ADR 0129 walks each control of an example under the pointer, pressed and with focus, and lets a press go off the page so that nothing is clicked. Much of a package opens on a click, often at the end of the body: a menu, a list of choices, a dialog. Neither the click nor what stands outside the example was read, so a copy that opened nothing passed.

## Decision

- **Each control of an example at rest is also clicked, on the example mounted anew.** This is done in the first window only. An example the click changed is kept as the state `click`.
- **What an action opens outside the example is part of its state.** This holds for a hover, a press, focus and a click. It is what the body draws now and did not draw as the action began, and it stands after the example's markup.
- **The judge clicks a copy only where the run kept a click,** on its page loaded anew, and compares it as any state.
- **No click leaves the page or opens a window of the system.** The page's code hears each click; what the browser would do after it is stopped.

## Turned down

- **Clicking in every window.** It takes twice the time for the same code.
- **Clicking one control after another on the same example.** What the first opened covers or changes the next.
- **Clicking every control of the copy.** It loads a page for each control whose click changes nothing in the package.
- **Moving what opened into the page's flow.** Its place is part of what is compared.
- **Naming what opened by a library's class.** The rule must hold for any package.

## Consequences

- A copy that opens nothing, or something else, on a click no longer passes.
- A copy that does something on a click where the package does nothing is not found.
- The clicks count in the walk's time (ADR 0140), so a compile and a comparison take longer.
- A kit compiled before keeps working and is not clicked until it is compiled again.
