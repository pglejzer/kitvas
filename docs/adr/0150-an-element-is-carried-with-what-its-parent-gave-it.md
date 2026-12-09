# 0150. An element is carried with what its parent gave it

Date: 2026-12-09. Status: accepted (owner decision). Changes in part `0147-a-board-thing-is-its-element-alone.md`. Builds on `0149-a-board-thing-stands-on-the-ground-it-stood-on.md`. Plan 47.

## Context

ADR 0147 makes a thing its element alone. A tab carried out of a small tab list came out at its default size, cut: its size came from the list, and the list stayed behind. Parts of a table and shapes of a drawing were refused with a note, because they draw only inside what holds them. The owner's rule is that every element carries out, any kit, never a refusal.

## Decision

- An element carried from a page into a board thing stands in its ancestors from its own function, up to and including the root that function returns. Each ancestor keeps its opening tag and attributes and drops its other children. The element sits where it stood: as a child, or as the value of the prop it was in.
- An ancestor attribute that reads a name the thing cannot bind is written as the value the page drew (the carry's `around` reads), `null` when there is none.
- The class rules of the ancestors' classes come along, as the element's do.
- The board records the element as `Thing.held`. The thing's frame (`held=<id>` in its address) takes the first node that element drew as its root (wherever a component puts its id), shows only it (`onlyCss`) and measures it, so the thing still looks like its element alone.
- A root of its function goes alone, as before.
- Put back moves the held element home and removes the thing when the ancestors hold nothing else. Put back and undo give every file back byte for byte.
- An element that cannot move in its page (a branch of a condition, JSX in a prop, a section's root) goes out as a copy that keeps its origin, even when it wrote no literal.
- Every part of a table and every shape of a drawing carries out. The refusal with a note for them is gone.

The owner chose "with what its parent gave it" (2026-12-09).

## Turned down

- **Carrying the whole parent with its siblings.** The thing would show what the person did not take.
- **Carrying the element alone.** It loses what its parent gives it: the tab's size.
- **Refusing such a part with a note** (the earlier rule). It goes against the owner's rule that every element carries out.

## Consequences

- A thing's file holds its ancestors; what the board shows is its element alone, as ADR 0147 says.
- Tests: "a part given its size by its parent goes out inside that parent alone; the page keeps the rest, and Put back and undo give every file back" (`test/edit/structure/stand.test.ts`); "a thing with a held element tells the held element's box and hides the rest of its root" (`test/client/frame/page/thing.test.ts`).
