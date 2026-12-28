# 0186. The vendor part holds the icons a draft names

Date: 2026-12-25. Status: accepted. Changes ADR 0102 in part.

## Context

A draft builds into a vendor part and its own part (ADR 0102), and every module from outside the version's `src/` goes into the vendor part whole, so that using one more of its exports never loads the preview again. An icon package is far larger than what a page takes from it: a draft with ten icons carried 18.3 MB of them in a 22.8 MB vendor part, and its page opened in 29 s on a busy machine. Held by the used names, the same package is 0.04 MB.

## Decision

- **The kit's icon module is held by the names the draft takes from it.** Every other module stays whole: the kit, React and other packages.
- **A module of the draft that takes the icon module in another way than by name keeps it whole,** and so does the same file taken under another specifier.
- **A name once taken stays while the version's build stamp stands.** Removing an element with an icon, or undoing that, keeps the vendor key. Only a new icon loads the preview again.

## Turned down

- **Every package by its used names.** Another hook or helper would load the preview again, to save little: those packages are small.
- **A limit on size.** It is a number to tune, and the same package would be held in two ways.
- **All icons in a script of their own.** Every frame would still load and run it.

## Consequences

- The first use of a new icon loads the preview once more.
- A draft that stops using the icon module altogether drops it from the vendor part.
