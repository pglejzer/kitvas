# 0105. The studio at phone width

Date: 2026-11-29. Status: accepted. Changes in part `0054-editor-screen.md`. Spec: `docs/specs/2026-11-29-kitvas-mobile-studio-design.md`. Plan 33.

## Context

The editor screen of ADR 0054 had one breakpoint, 1100 px, below which the side panels open over the canvas, and its bar promised to hold from 1024 px. Nothing was written for a narrower window. Measured at 390 px on 2026-11-29, the draft page had 14 overlapping controls in Preview and 30 with Layers open, and the right panel opened off screen; below 1100 px that panel was 1 px wide at any width, because an absolutely placed grid item kept its column as its containing block. Every other studio page already held at 390, 768 and 1280 px.

Other editors do not edit on a phone: Figma's phone app views, comments and plays prototypes, Framer edits content on a published page and leaves layout to the desktop, and Webflow's Designer is not meant for phones. The owner chose to do the same.

## Decision

- **Below 768 px the draft page is for viewing and comments; editing starts at 768.** 768 is the studio's tablet preset, so the narrowest editor is a tablet. The phone width is `(max-width: 767.98px)`, `PHONE_QUERY`.
- **One page, a third layout in CSS** (`pages/skin/editor/shell/phone.ts`): the same markup takes another shape. The bar splits into a top bar (home, title, version) and a bottom bar (Claude's status, the findings, the notes, View and More), the rails go, and the panel over the canvas is a sheet across the bottom. No control is copied and no frame moves.
- **Edit is refused at phone width**: a page opens in Preview, and a window that narrows into phone width leaves Edit with a toast. Neither writes the remembered mode.
- **The rule holds every view to three widths**: a change to a studio view works at 390, 768 and 1280 px, checked with its menus and panels open and by `npm run sweep:layout`, which stays out of the gate.

## Turned down

- **A separate phone page.** The server does not know the window's width, so a phone would load the desktop page and then be sent on, a flash on every visit, and Checks and Notes would exist twice.
- **The full editor squeezed into 390 px.** It keeps editing where the prior art says it does not work, and leaves twelve controls for one bar.

## Consequences

- Every view change is checked at three widths, which is what the owner asked for.
- Notes pinned to an element, the Claude tab and the ask bar are not there below 768 px: each needs Edit. A note on the whole draft, for the person or for Claude, is the phone's way to ask.
- Touch (pinch zoom, swiping a sheet, larger targets) waits until the studio can be reached from another device.
