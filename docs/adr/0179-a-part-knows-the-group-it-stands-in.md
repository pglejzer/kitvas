# 0179. A part knows the group it stands in

Date: 2026-12-24. Status: accepted. Changes ADR 0122 in part: a content query that keeps every match of a part also gets three of that part. Builds on ADRs 0124 and 0125. Plan 70.

## Context

A part of an Angular package that takes its container by injection (a radio button in its group, a toggle in its toggle group) was compiled alone. Its copy never knew the group, so in a group it did not show the group's selection, name or disabled state (KB-162).

## Decision

- **A container gets three of its part in its example,** on both sides (the package's run and the copy). This holds when its content query keeps every match of a part that stands in it, or may be held in it.
- **A field that holds what the part's holder gives is a state,** null at rest and asked of the holder. With no holder every path is the old one.
- **The two "checked" hooks run after each drawing,** not once at the start. A signal write in such a hook asks for no drawing, or a hook that writes a new object each time would draw without end.
- **A class whose start or shown hooks put an element on the page is carried whole,** as one that writes a style already was.

## Turned down

- **Three parts for every content query of a component** (ADR 0122). It would also fill containers whose parts know nothing of them. Only the narrow case above is taken.
- **Answering the part from the run's measure.** The run sees one group. A copy that replays it shows that group's state, whatever group it stands in.
- **A new runtime hook instead of the state.** The state, its value at rest and its redraw already carry what the holder gives.

## Consequences

- Measured on 2026-12-24, bare kits (no agent), whole:
  - PrimeNG: 445 of 445 drawn, 0 refused, 3 issues left, the same 3 as before.
  - Angular Material: 180 of 181 drawn. The last one failed by the measure's own fault, mended since.
- The first whole measure showed one PrimeNG directive whose copy lacked the handle its class makes by hand. Carrying a class that puts an element on the page closes it.
- A signal that a template reads and a "checked" hook writes is drawn at the next drawing, not at once, unless the hook also marks the view.
