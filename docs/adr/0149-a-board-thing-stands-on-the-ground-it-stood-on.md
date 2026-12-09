# 0149. A board thing stands on the ground it stood on

Date: 2026-12-08. Status: accepted (owner decision). Changes in part `0147-a-board-thing-is-its-element-alone.md`.

## Context

ADR 0147 paints nothing but a thing's element: what holds its root (the kit's providers, the body, the page) is transparent. An element with no background of its own then shows straight on the studio's canvas. The owner carried a tab of a light page onto the board, and its grey text on the dark canvas could hardly be seen.

## Decision

- An element that paints no background of its own (no colour, no picture) stands on the colour of the nearest element around it that paints one, the page's white when none does, in the element's own corners (`groundUnder`, `client/frame/page/ground.ts`). The frame tells it with the box, and the board paints it behind the frame (`paintGround`, `client/studio/board/thing-view.ts`). Nothing in the element's page changes, so what the editor reads of the element stays its own.
- An element that paints a background of its own shows on the canvas as it is: a round avatar stays round.
- The picture that follows the pointer stands on the same kind of ground when it holds one element alone, read in the page the element is carried from. Several elements stand as they are.
- The rest of ADR 0147 stays: no shadow, no rounded frame and no room around the element.

## Turned down

- **A light board canvas**, as design tools have by default, with the things left clear. Light text from a dark bar would fade on it, and the canvas would no longer follow the studio's dark theme.
- **The card's look back** (ground, rounded frame and shadow, as before ADR 0147). A round avatar would be a white square again.
- **Painting the ground on the element in its page.** The editor compares an element's computed styles with what its source sets (`measure-live`), and would take the ground for the element's own background.

## Consequences

- On the board the thing's page draws the element alone, without what stood around it, so the ground is what the page around the element paints: a part of a dark bar in a light page stands on the page's light ground, as before ADR 0147. The picture that follows the pointer reads the page it came from, so there it stands on the bar's colour.
- Tests: "an element that paints no background stands on the nearest colour around it, in its own corners" and "an element that paints a background of its own, a colour or a picture, gets no ground" in `test/client/frame/page/ground.test.ts`; "a thing stands on the ground its frame told, in its own corners, and on none once told none" in `test/client/studio/board/thing-view.test.ts`; the ground of one element alone in `test/client/frame/page/only.test.ts`; the grounds a message may carry in `test/client/channel/protocol.test.ts` and `test/client/channel/structure-protocol.test.ts`.
