# 0123. A copy draws what the package's code changes once drawn: a moved element, and a mark on a part's inner element inside its parent

Date: 2026-12-03. Status: accepted. Changes ADR 0121 in part: facts on a nested part's elements, measured in the parent that draws it, which 0121 turned down. Builds on ADR 0120. Plan 45, round H.

## Context

After ADR 0121, three opened components still differed from the package's own render, each because of what the package's code changes after drawing:
- **The run read too early.** The framework runs with no zone, so its stable signal does not wait for the timers the package's code sets while drawing. The run read each opened example one frame after that signal. A picker whose code focuses the active cell in a timer was read with the focus in one example and without it in another. A snack bar whose code moves its label in a timer was read before the move.
- **A moved element.** The package's code takes an element of one place, with all it holds, and appends it to another place's element. The settled original then holds it there. The measures pair the package's elements with the drawing's in order, so the pairing failed and the open state lost every fact, the label's class among them.
- **A mark on a part's inner element.** The package's code puts focus classes on an element of a nested part's template once opened: the calendar inside the picker's content. The facts of ADR 0121 are a component's own, at a place of its own template. ADR 0121 turned this case down: it needed facts across components, a pairing that skips the elements the code inserts, and a nested copy that knows where it stands. Its last reason was that the package's render held the focus only sometimes.

## Decision

- **The run reads a page once it has settled.** That means the framework's stable signal, then no change in the page for 50 ms and no running animation that ends, all within 5 s, then one frame (`client/starters/settle.ts`). An animation that repeats never settles, so it is not waited for.
- **A moved element is drawn where the code moved it, in the open state.**
  - When the order pairing of the open example fails, the measures look for the one move after which it pairs: one element drawn once, with all it holds, now the last child of another element drawn once.
  - When several moves pair, they keep the one where each element's own text agrees with the package's.
  - The move is kept only when both places stand under no loop and no condition of their own.
  - The copy's open state draws the moved element at its new place and not at its own. The rest of the open state is paired in the moved order, so its other facts are found.
  - The move is read from the settled original beside the compiler's own drawing, so the run is unchanged.
- **A mark the package's code puts on a part's inner element is drawn in that part, only inside the parent.**
  - **The parent.** The rule applies to a parent whose every example the package drew. In the parent's drawing, the part's element is the one element with the part node's tag that holds the node's and the part's host's static classes.
  - **The inner element.** An element of the part's template qualifies when no other element there has its tag and own static classes, and no binding sets its whole class. Inside the part's element it pairs with the one element holding that tag and those classes.
  - **No order.** Elements are paired by what they are, never by order, so the elements the package's code inserts and the outlets no template draws pair with nothing.
  - **What is kept.** A fact is kept when every example of the parent holds it, and when it is neither decided by the element's own bindings nor already a fact of the part itself.
  - **The copy.** The parent's copy names itself to the part (`kvParent`, only where it hands facts), and the part's copy draws them only under that name.

## Turned down

- **The framework's stable signal alone.** It misses the package's timers, and it gave a state that changed from run to run.
- **Taking focus off before reading.** That would hide a state a person sees right after opening.
- **The run recording each move.** A watcher of the page's changes in the run would add a new channel through the port, for what the settled drawing already shows.
- **Moving an element drawn in a loop, or under a condition of its own.** The move would then be wrong in other drafts.
- **A pairing that skips inserted elements, and a pairing by path through the parts' traced drawings.** ADR 0121's second mechanism is replaced by pairing on what an element is. Pairing by path fails because a part is drawn with no values and an outlet is never drawn.
- **The copy doing what the code does.** The classes come from a service toggling classes on a focused element, and a static drawing holds no focus.

## Why ADR 0121 changes

- Its last reason is gone: since the run settles, the package's own render holds the focus in every opened picker.
- Pairing on what an element is needs no traced drawing and no order, so the inserted elements and the outlets no longer block it.
- It is the owner's decision.

## Consequences

- An opened component whose code moves an element once drawn is compared with the settled state a person sees.
- In a draft, a part draws its parent-measured marks whenever it stands in that parent. That includes a state the package holds right after opening, which a later interaction may change.
- An inner element without a unique tag and classes stays unmeasured. So does a part that the parent's drawing holds more than once, and a part in a parent opened by a trigger, whose example at rest draws none.
- The consequence of ADR 0121, "a focus the package's code moves into a nested part once opened still differs", is replaced.
