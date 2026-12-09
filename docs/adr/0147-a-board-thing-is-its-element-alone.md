# 0147. A board thing is its element alone

Date: 2026-12-08. Status: accepted, changed in part by ADR 0150. ADR 0149 changed it in part before. Owner decision; adds to ADR 0098 (how a thing's frame is shown).

## Context

ADR 0098 shows each thing of the board in a frame of its own, cut down to its box. The cut kept a card's look: the page's ground behind the element, a rounded edge and the frame's shadow. An element carried out of a page therefore came with a piece of the page. The owner dragged a round 32 px avatar onto the board and got a white square with a shadow around it. In a design tool, a layer on the canvas is the element and nothing else.

## Decision

- A thing's frame paints nothing but its element. What holds the thing's root (the kit's providers, the body, the page) gets a transparent background (`clearAround`, `client/frame/page/thing.ts`). The studio gives the thing's frame no ground colour, and its cut no shadow and no rounded edge.
- The picture that follows the pointer while an element is carried looks the same: the spare frame's page paints no ground (`onlyCss`, `client/frame/page/only.ts`), and its cut has no shadow and no rounded edge.
- Cards keep the page's ground, their rounded edge and their shadow: they are pages.

## Turned down

- **Keeping the page's ground behind a thing.** It looks like a piece of a page, not a layer, and an element that is not a rectangle (a round avatar, an icon) shows inside a square.

## Consequences

- An element with no background of its own shows on the canvas's colour. Dark text on the dark studio canvas is hard to read, as it is in design tools in their dark mode.
- The thing's frame keeps the light colour scheme, so the browser paints no backdrop of its own behind a light page.
- Tests: "a thing is its element alone: nothing around its root paints a background" in `test/client/frame/page/thing.test.ts`, and the ground rule in `test/client/frame/page/only.test.ts`.
