# Product design craft: practices of respected teams (scout note)

Read 2026-12-18. All lines below were read on that date. VERIFIED = the opened page states it. SECONDARY = seen only in a search result summary (page not opened), or a rule composed by the scout from several verified lines (said on the line).

## Questions

1. What do respected product designers and teams publish now (prefer 2024 to 2026) on hierarchy, density, alignment, type scale and spacing rhythm in app screens?
2. Which details make an app UI read as polished: states of every control, optical alignment, tabular figures, truncation, hit areas, focus, shortcuts shown in the UI, empty, loading and error states?
3. How do they use colour, contrast and depth in a product UI: one accent, neutral steps for surfaces, elevation only for what floats, what changes in dark mode?
4. Motion in product UI: what to animate and what never, durations and easing.
5. How do they make a screen distinctive without decoration: one large focal element, real content instead of filler, layout taken from the job the screen does?

## Findings

### 1. Hierarchy, density, alignment, type scale, spacing rhythm

- Put the most important items near the top and the leading side; people read top to bottom. VERIFIED. https://developer.apple.com/design/human-interface-guidelines/layout.md (2026-12-18; page log last updated Sep 9, 2026)
- Aligned items read as related and indented items as subordinate: use alignment and indent on purpose to show rank. VERIFIED. https://developer.apple.com/design/human-interface-guidelines/layout.md (2026-12-18)
- Group related items with space, a container shape or a separator; make the grouping unambiguous. VERIFIED. https://developer.apple.com/design/human-interface-guidelines/layout.md (2026-12-18); RefUI lists "avoid ambiguous spacing" as a chapter point, https://www.refactoringui.com/ (2026-12-18)
- Do not give every element equal weight; quiet the secondary elements so the key one stands out; do not lean on size alone. VERIFIED (chapter headings only, no body read). https://www.refactoringui.com/ (2026-12-18)
- Use one fixed set of spacing and size values; start generous, then tighten. VERIFIED (chapter headings only). https://www.refactoringui.com/ (2026-12-18)
- Use one fixed type scale, scale line height with size, keep line length readable. VERIFIED (chapter headings only). https://www.refactoringui.com/ (2026-12-18)
- Align mixed-size text on one row by baseline, not by centre. VERIFIED (chapter heading only). https://www.refactoringui.com/ (2026-12-18)
- Show hierarchy with size and weight steps from one text-style set; avoid thin weights at small sizes. SECONDARY (search summary of Apple Typography; the page itself came back empty). https://developer.apple.com/design/human-interface-guidelines/typography (2026-12-18)
- Show less first: menus, disclosure and nested views hold the rest (progressive disclosure). VERIFIED. https://developer.apple.com/design/human-interface-guidelines/layout.md (2026-12-18)
- Use fewer borders; separate with background contrast, shadow or space. VERIFIED (chapter heading only). https://www.refactoringui.com/ (2026-12-18)
- Cut noise in the chrome (sidebar, tabs, headers); try the layout from condensed to spacious; align icon, label and button on both axes. VERIFIED. https://linear.app/now/how-we-redesigned-the-linear-ui (Mar 28, 2024; read 2026-12-18)
- Let text and rows grow, and stack side-by-side views, when content or text gets larger; test the largest and smallest layout first. VERIFIED. https://developer.apple.com/design/human-interface-guidelines/layout.md (2026-12-18)

### 2. Details that read as polished

- Design empty, sparse, dense and error states for each screen, and give every screen a next step or a way to recover. VERIFIED. https://vercel.com/design/guidelines (no date on page; read 2026-12-18)
- Make a skeleton match the final content so nothing shifts; keep the button label visible while it loads. VERIFIED. https://vercel.com/design/guidelines (2026-12-18)
- Show a spinner only after a short delay (about 150 to 300 ms) and keep it up a minimum time (about 300 to 500 ms). VERIFIED. https://vercel.com/design/guidelines (2026-12-18)
- Give hover, active and focus more contrast than the rest state. VERIFIED. https://vercel.com/design/guidelines (2026-12-18)
- Material 3 gives each state a fixed overlay on the control: hover 8 percent, focus 10, press 10, drag 16, one layer at a time, disabled 0.38. SECONDARY (search result, page not opened). https://m3.material.io/foundations/interaction/states/state-layers (2026-12-18)
- Show a visible focus ring on every focusable element (:focus-visible); do not let sticky bars cover the focused element. VERIFIED. https://vercel.com/design/guidelines (2026-12-18)
- Make hit areas at least 24 px (44 px on mobile), even when the drawn control is smaller. VERIFIED. https://vercel.com/design/guidelines (2026-12-18)
- Align to a grid, baseline, edge or optical centre, and nudge by 1 px when the eye says so. VERIFIED. https://vercel.com/design/guidelines (2026-12-18)
- Child radius is never larger than the parent radius (nested shapes). VERIFIED. https://vercel.com/design/guidelines (2026-12-18)
- Use tabular figures for numbers that are compared or that change. VERIFIED. https://vercel.com/design/guidelines (2026-12-18)
- Test layouts with short, average and very long user content; the Vercel page does not give a truncation rule. VERIFIED (and the gap is real). https://vercel.com/design/guidelines (2026-12-18)
- Keep truncation to a minimum; let rows grow so text is not cropped. VERIFIED for rows growing, https://developer.apple.com/design/human-interface-guidelines/layout.md (2026-12-18); SECONDARY for "minimum truncation", search summary of https://developer.apple.com/design/human-interface-guidelines/typography
- Show shortcuts in the UI with the platform's own symbols, and keep every flow usable by keyboard. VERIFIED. https://vercel.com/design/guidelines (2026-12-18)
- Answer a press at once and confirm a choice briefly (a chosen menu item flashes). VERIFIED (July 2023, older than the asked range). https://rauno.me/craft/interaction-design (2026-12-18)
- Do not carry meaning by colour alone; add a text label. VERIFIED. https://vercel.com/design/guidelines (2026-12-18)
- Polish is in alignment and spacing and is felt in use more than seen at first look. VERIFIED. https://linear.app/now/how-we-redesigned-the-linear-ui (Mar 28, 2024; read 2026-12-18)

### 3. Colour, contrast, depth

- Keep the accent small in the palette maths so the UI stays neutral; build themes from a few inputs (base, accent, contrast) in a perceptually even space (LCH). VERIFIED (kit-author level). https://linear.app/now/how-we-redesigned-the-linear-ui (Mar 28, 2024; read 2026-12-18)
- Define many neutral steps before building, and give neutrals a slight hue so they do not look dead. VERIFIED (chapter headings only). https://www.refactoringui.com/ (2026-12-18)
- Tint borders, shadows and text toward the background hue. VERIFIED. https://vercel.com/design/guidelines (2026-12-18)
- Use elevation to rank background, panels and dialogs; shadows show elevation, from one light, built from two layers. VERIFIED. https://linear.app/now/how-we-redesigned-the-linear-ui (2026-12-18) and https://www.refactoringui.com/ (headings; 2026-12-18)
- Contrast floors disagree. Apple: at least 4.5:1, aim 7:1 for small text. Vercel: prefer APCA over WCAG 2. Both VERIFIED. https://developer.apple.com/design/human-interface-guidelines/dark-mode.md and https://vercel.com/design/guidelines (2026-12-18)
- In dark mode backgrounds get dimmer and foregrounds brighter, but not as a plain inversion. VERIFIED. https://developer.apple.com/design/human-interface-guidelines/dark-mode.md (2026-12-18; page log Aug 6, 2024)
- In dark mode a layer above another gets a brighter "elevated" background (not only a shadow); keep two background sets, base and elevated. VERIFIED (iOS and iPadOS section). https://developer.apple.com/design/human-interface-guidelines/dark-mode.md (2026-12-18)
- Linear darkens text and neutral icons in light mode and lightens them in dark mode, and makes contrast a user setting. VERIFIED. https://linear.app/now/how-we-redesigned-the-linear-ui (2026-12-18)
- Use semantic colours that adapt to the appearance; no hard-coded values; test with higher contrast on. VERIFIED. https://developer.apple.com/design/human-interface-guidelines/dark-mode.md (2026-12-18)
- Set color-scheme: dark on the root in dark themes so scrollbars and native parts match. VERIFIED. https://vercel.com/design/guidelines (2026-12-18)

### 4. Motion

- Ask how often the action happens. 100+ times a day (keyboard shortcuts, command palette): no animation. Tens a day (hover, list moves): little or none. Occasional (modal, drawer, toast): normal. Rare moments: more room. VERIFIED. https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md (file in Emil Kowalski's repo, no date; read 2026-12-18)
- Skip animation on frequent keyboard actions so they stay fast. VERIFIED (July 2023). https://rauno.me/craft/interaction-design (2026-12-18)
- Move only for a reason: spatial continuity, state, feedback, or to soften a jarring change. VERIFIED. https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md (2026-12-18)
- Easing: ease-out for enter and exit (the default); ease-in-out for moves on screen; ease for hover and colour; linear for spinners; never ease-in in UI. VERIFIED. https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md (2026-12-18)
- Durations: press 100 to 160 ms; tooltip and small popover 125 to 200; dropdown and select 150 to 250; modal and drawer 200 to 500; other UI under 300 ms. VERIFIED. https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md (2026-12-18)
- Material 3 tiers: short 50 to 200 ms, medium 250 to 400, long 450 to 600, extra long 700 to 1000; the "standard" decelerate curve is for small utility moves. SECONDARY (search result). The docs disagree on whether these tokens are legacy (one page) or still the fallback (same page); a newer spring system is also named. https://m3.material.io/styles/motion/easing-and-duration/tokens-specs (2026-12-18)
- Never grow an element from scale 0: start near 0.9 to 0.97 with opacity 0; popovers grow from their trigger, modals stay centred; pressables dip to about 0.95 to 0.98 on press. VERIFIED. https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md (2026-12-18)
- Animate transform and opacity; never "transition: all"; list the properties. VERIFIED, two sources. https://vercel.com/design/guidelines and https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md (2026-12-18)
- Prefer CSS transitions to keyframes for UI that can fire fast, so it can be retargeted mid-motion; keep it interruptible. VERIFIED. https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md (2026-12-18)
- Stagger a group by 30 to 80 ms and never block input while it plays. VERIFIED. https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md (2026-12-18)
- Reduced motion: keep opacity and colour changes, drop the movement (fewer, not zero). Only apply hover movement on fine pointers. VERIFIED. https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md (2026-12-18)
- Make timing asymmetric: quick on release, slower where the user is deciding. VERIFIED. https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md (2026-12-18)

### 5. Distinct without decoration

No respected source was found that states "one focal element" or "real content, not filler" as a rule (see Not found). What the sources do state, from which the lines below are composed:

- Take the layout from the job: Material 3 names three, feed (long scrolling content), list-detail (pick an item and open it), supporting pane (extra tools beside the main area, main area about two thirds). SECONDARY (search results, one source family). https://m3.material.io/foundations/adaptive-design/canonical-layouts and https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts (2026-12-18)
- As space grows show more of the same functions (sidebar in place of tab bar, overflow items exposed); do not change what the screen does. VERIFIED. https://developer.apple.com/design/human-interface-guidelines/layout.md (2026-12-18)
- Distinct comes from rank: one element clearly first, then second, then third (composed from Apple "order by importance" and RefUI "not every element equal weight"). SECONDARY (composed by the scout).
- Use content of real length and real range (short, average, very long; sparse and dense) when composing the screen. VERIFIED for the length rule. https://vercel.com/design/guidelines (2026-12-18)
- Treat the empty state as a designed screen, not a blank. VERIFIED (chapter heading only). https://www.refactoringui.com/ (2026-12-18)
- Crafted feel is restraint plus exact alignment and spacing, felt in use. VERIFIED. https://linear.app/now/how-we-redesigned-the-linear-ui (Mar 28, 2024; read 2026-12-18)

## Not found

- Q5: no designer essay found that states "one large focal element" or "real content instead of filler" as a practice. The one extended search returned generic vendor blogs (low authority, not used).
- Not read: Stripe, Raycast, Things, Emil Kowalski's blog posts themselves (only his repo file), Material 3 elevation and type-scale pages (search only; the elevation search returned nothing). Budget of 6 searches and 8 pages was used up.
- Apple Typography page opened empty (page needs scripts); type sizes there are SECONDARY from a search summary: iOS default 17 pt and minimum 11 pt, macOS 13 and 10.
- Linear, Vercel, Rauno and Emil pages say nothing on truncation rules, one-accent rules beyond "limit the accent", or exact spacing steps.
- Newest dated sources: Linear Mar 28, 2024; Apple Layout log Sep 9, 2026. Rauno is July 2023; Vercel, Emil and RefUI pages show no date.

## Sources

- https://vercel.com/design/guidelines , Web Interface Guidelines , read 2026-12-18
- https://rauno.me/craft/interaction-design , Invisible Details of Interaction Design (July 2023) , read 2026-12-18
- https://linear.app/now/how-we-redesigned-the-linear-ui , How we redesigned the Linear UI (part II), Mar 28, 2024 , read 2026-12-18
- https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md , Animation Standards Reference (repo file) , read 2026-12-18
- https://www.refactoringui.com/ , Refactoring UI (chapter headings only) , read 2026-12-18
- https://developer.apple.com/design/human-interface-guidelines/layout.md , Layout (HIG) , read 2026-12-18
- https://developer.apple.com/design/human-interface-guidelines/dark-mode.md , Dark Mode (HIG) , read 2026-12-18
- https://developer.apple.com/design/human-interface-guidelines/typography , Typography (HIG), opened empty; search summary only , 2026-12-18
- https://m3.material.io/styles/motion/easing-and-duration/tokens-specs , Easing and duration, search summary only , 2026-12-18
- https://m3.material.io/foundations/interaction/states/state-layers , States, search summary only , 2026-12-18
- https://m3.material.io/foundations/adaptive-design/canonical-layouts , Canonical layouts, search summary only , 2026-12-18
- https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts , Canonical layouts (Android), search summary only , 2026-12-18
