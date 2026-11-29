# 0104. A file's roots are what its component returns

Date: 2026-11-29. Status: accepted. Changes in part `0098-the-board-around-the-page.md`. Plan 32, part A.

## Context

ADR 0098 gave a thing a plain wrapper as its root and said its id is `board/<Name>:div`. The page, the frame and the server took that literally: each worked the root out from the thing's name, or took "the first element of the file" as the root. A section's root was found the same way, by the shape of its id or by being the first element with no JSX parent.

Element ids number the elements of a file in source order, and JSX written in a statement has no JSX parent. A carry out of a card brings what the carried element reads, so a thing's file can hold

```tsx
const cells = ITEMS.map((item) => <div key={item}>{item}</div>);
```

above its `return`. That `div` is then `board/<Name>:div` and the thing's real root is `board/<Name>:div.2`. Every reader that spelled the root picked the statement's element: Put back was refused, the board's keys and tools acted on the wrong element, the figure measured it. A section with JSX in a statement had the same fault for Ctrl+A, an insert and a paste with nothing selected, and for cards that scroll together. The editor's own Wrap, Unwrap and Replace on a thing's root change its tag too. To keep the root first, `bring.ts` already moved brought module statements that hold JSX to after the thing's function (rule C2), and the next fix planned was a second move of that kind.

## Decision

- **A file's roots are the elements its component returns.** `returnedAt` (`src/edit/domain/structure/returned.ts`) answers it for one element: it has no JSX parent, it is written in the function the file's component is, and a `return` (or an arrow's expression body) leads to it. The component is named after the file's stem; a craft sketch's are named by its template.
- **The structure says it.** An entry carries `returned`, beside `root` and `movable`, which keep their meaning ("no JSX parent", so nothing stands beside it) and every reader they have. A section may return several roots, one a state.
- **Nobody spells a root.** The page reads a thing's root from the structure (`thingRoot`, `thingOfRoot`), and the page's roots as those returned that the frame draws (`drawnRoots`). Only a thing the same request adds is named by its template's root (`freshRoot`). The frame is sent nothing new: a thing's frame measures its document's first marked element, and a section's root is a top element of a section's file with no marked element around it.
- **A thing is one box.** Unwrap on a thing's root that holds more than one element is refused `thing-root`; with one element that element is the root from then on. Put back is off, with a reason, for a thing that holds more than one element.
- **Rule C2 goes.** Brought statements stand above the thing's function in the order they were written.

## Consequences

- A thing's root id is no constant: it can turn from `div` into `div.2` or `Stack`. It follows an answer's `renames` like any element, and kept undo steps stay right because they are undone in order with the ids they were made with.
- While Edit is off the structure is not read, so no id is a thing's root: the board's keys and tools leave it.
- A thing whose file the structure lists no element of (it does not compile) is still named by its template's root, so it can be selected and deleted.
- A thing whose component the reader cannot find (wrapped in `memo(…)` by hand) has no root: it keeps its label on the board and is missing from Layers until its file is a plain component again.
- Statements a carry left in a section stay there when its thing is deleted: they cannot be told from statements that were unused before.

## Turned down

- **Wrapping brought statements in an inner function after the `return`,** so the root stays the first element. Put back compares statement text, so a thing that binds the same name through a wrapper would be refused `scope`; a brought hook would no longer be called at the top of the component; and it is a second patch of the kind rule C2 was.
- **Numbering the returned root first** in the element ids, so `board/<Name>:div` stays true. It changes ids in the sections of existing drafts, where waivers, notes, locks and the rename log name elements by id, and it leaves a section with several returns unanswered.
- **A root tag of its own for things,** one no carried JSX can have. It leaves sections wrong, and an unknown tag needs its own cases in what an element accepts, in the styles and in the hand-off.
- **Narrowing `root` to "what the component returns".** Six readers take `root` as "no siblings to stand beside" (an insert after, a drop at its ends, a press that draws the rectangle), and the frame has no parent to read instead; each would need a change. A mark of its own leaves them and their tests as they are.
