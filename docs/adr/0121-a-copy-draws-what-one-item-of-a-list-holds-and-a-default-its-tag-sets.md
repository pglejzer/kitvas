# 0121. A copy draws what one item of a list holds, and a default its element's tag sets

Date: 2026-12-03. Status: accepted, changed in part by ADR 0123. Changes ADR 0120 in part: a state on one item of a list is drawn, and a measured default may differ by the host's tag. Plan 45, round F.

## Context

After ADR 0120 the lab kit still differed from the package's own render in three ways:
- **One item of a list.** A list draws its items in a loop, and the package's code marks one of them: the option its key manager makes active. The measures kept only what every element of a place holds, so the copy drew no item marked.
- **Opened by a trigger.** The open-state facts of ADR 0120 were found only for components a service draws. The measure looked for the drawing's root where an opened drawing has none, so a component its trigger opens never got them.
- **A default its tag sets.** A component offered under two tags starts a prop from the tag its element has (one mode for one tag, another for the other). The examples that leave the prop then disagree, so ADR 0120 gave no default, and the copy drew a state the package never draws.

## Decision

- **The root of a drawing is found by its scope mark.** It is the host, or the first part the opening drew. This applies ADR 0120 to components a trigger opens.
- **A mark one item of a list holds is drawn at that item's index.**
  - The traced drawing gives each element drawn in a loop its index in the innermost loop.
  - The rule applies to a class, or the name of an attribute, that every element at one index holds and that some other element of the place lacks.
  - The copy draws it when its own loop reaches that index. In the open state it is drawn only when open.
  - It is never drawn when any of these holds:
    - the index differs between the examples;
    - the index differs between the rows of an outer list;
    - it is an attribute every item holds with a value of its own (that is the item's data);
    - it is on an element the component's own nodes do not draw;
    - it is a mark the element's own binding decides.
- **A prop the examples leave may take a default for each host tag.** Each tag must have an example that leaves the prop, and those examples must hold one value of the prop's kind. The copy's default is then that value for its tag, marked as measured. When any tag lacks such an example, the source's default stays.
- **An attribute that makes an element take focus (`tabindex`) is a measured fact**, like `role` and `aria-*`. Its binding still decides it where one exists, and examples that disagree still drop it.

## Turned down

- **A list of known state classes (active, focused, selected).** It names one package's words and misses the next package's.
- **Drawing by index every value the items hold.** A value every item holds, each its own, is the item's data. The loop's bindings already draw it.
- **Facts on a nested component's elements, for a focus the package's code moves into a part once opened.** It would need three new mechanisms:
  - facts across components;
  - a pairing that skips the elements the package's code inserts;
  - a nested copy that knows it stands in an open parent.
  Also, the package's own render does not hold that focus reliably: the same calendar shows it in one opened picker and not in another. It stays unmeasured.
- **One default for every tag**, taken from the first example or from the source. That is what the copy did, and it drew a state the package never draws for the other tag.

## Consequences

- Every component a trigger opens now takes the classes and attributes the package drew in its open example. More copies change when `kit compile` runs again.
- The active option of an opened list is drawn where the package drew it. A focus the package's code moves into a nested part once opened still differs, and the report says so. This replaces the third consequence of ADR 0120 in part.
- A component whose tag picks a mode draws that mode at rest under each tag.
