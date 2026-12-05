# 0135. The class runtime draws at once when the class asks for a check of its view

Date: 2026-12-05. Status: accepted. Builds on ADR 0125. Plan 45.

## Context

A carried class may ask for a check of its view, and read a view query right after. A range slider does: it asks for the check, then reads its two thumbs and places each. The runtime queued the redraw, so the class read its query before the view had drawn. A view query also listed what it found in the order the parts were drawn, so both thumbs were placed on one.

## Decision

- **The runtime draws at once when the class asks for a check of its view,** through React's synchronous flush. While React is drawing, the check waits as any change does.
- **A view query lists what it finds in the page's order.**

## Turned down

- **The queued redraw for every ask.** The range slider proves it wrong: the class reads its view query right after the check.
- **A flush inside React's own drawing.** React refuses it and warns in development.

## Consequences

- A class that asks for a check inside its own drawing still sees the old view until the drawing ends.
