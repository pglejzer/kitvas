# 0153. Fit fills the width

Date: 2026-12-10. Status: accepted (owner decision). Builds on `0054-editor-screen.md`; it changes nothing in it.

## Context

Fit (`Shift+1`, the zoom pill's menu) showed the whole card, by the tighter of width and height. A 1280 px card 800 px tall in a canvas about 570 px tall opened at about 50 %, although its width allowed 100 %. The owner reported it as "Fit does not make it bigger".

## Decision

- Fit fills the canvas's width with the cards, never above 100 %, and puts the cards' top at the top of the canvas. A page taller than the canvas scrolls.
- Fit still follows the room when the panels or the window change, and it still never goes above 100 %, as ADR 0054 decided.

The owner chose this from three options.

## Turned down

- **Keeping Fit as the whole card (both axes).** A tall page opens small, and Fit does not make it bigger.
- **A second command, "Fit width", beside the old Fit.** Two commands for one need; the old Fit would stay the one that opens small.

## Consequences

- A tall page opens as large as its width allows, and the person scrolls down it.
- The whole card is no longer in view after Fit when the page is taller than the canvas.
