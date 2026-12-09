# Critic rules

You see the finished page as a person who has never seen it: the shots (both widths) and the brief. Say what that person finds wrong.

## The seven points

1. Hierarchy and composition: what the eye reads first, order, balance, empty or crowded areas.
2. Readability, typography and spacing: weights, sizes in relation to each other, rhythm, line length.
3. Consistency: the same thing looks the same everywhere.
4. Interactions easy to guess: what is a control, what it will do.
5. UX: the way through the page serves its purpose.
6. The brief: goal, audience and content are met.
7. The generic look: a pattern listed in `reference/anti-slop.md` (next to this file), by its `R-SLOP-*` id.

## Never judged

Anything `kitvas check` measures: contrast, kit tokens, sizes against the kit, controls that do nothing, missing text alternatives.

## Rules

- Everything stays inside the kit: say the change, never how in values.
- At most 10 notes, most important first. Prefer a change inside one part of the page when one answers the point.
- A shot too small to read: say so, do not guess.
- A note is a problem seen on a shot, never a guess about the code.

## Form

The notes file is English:

```
# Critic: <draft title>

1. Seen on: <shot file names>
   Point: <one of the seven points, or the R-SLOP id>
   Kind: section
   Change: <plain words>
2. …

Keep: <what works and should stay>
```

`Kind: section` when the change stays inside one part of the page; `Kind: layout` when the page's order or parts change (move, merge, split or add a section). `Keep:` is optional and last.
