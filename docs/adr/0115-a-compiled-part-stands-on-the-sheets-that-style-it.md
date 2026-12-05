# 0115. A compiled part stands on the sheets that style it

Date: 2026-12-02. Status: accepted, changed in part by ADR 0118. Changes ADR 0112 in part (the sheets rule 11 reads, and what a compiled view imports). Plan 42.

## Context

ADR 0112 lets rule 11 see a binding only through the component's own styles or the package's shared sheets. A compiled view imports the kit's helpers and the components it draws. A design system often styles a part from its owner's sheet: a tab link's flex box and padding sit in the tab bar's sheet, and a menu item's in the menu's. Measured on the lab kit, three things followed:
- the copy of such a part had none of those rules;
- rule 11 judged a class set only there as unseen, so the original left it out;
- the two pages were compared on different sheets, and neither showed the part as the app does.

Two smaller gaps showed in the same measure. A content query (the children a component finds in what it is given) was left open for an agent, though an example gives only text, so the query is empty. And an example whose element draws nothing where it stands (a host hidden at rest, or an empty element of its own tag whose content lives in an overlay) was reported as a page that could not be shot.

## Decision

- **A sheet styles a host when the first compound of one of its selectors holds the host's class or its own tag.** That set is one definition (`src/compile/domain/owners.ts`), used twice:
  - rule 11 reads the component's own styles, the package's shared sheets, and every sheet that styles its host;
  - a view imports its own sheet first, then those owner sheets, and the original lists the same sheets.
- **A content query is a state, empty at rest:** a list is `[]`, a first match `null`. A view query stays open.
- **An example whose element draws nothing where it stands is not compared,** and the reason is written. It does not pass.
- Measured on 2026-12-02: with this and the copies drawn with their package's own theme, 53 of the 103 components pass with no agent, against 40 before. The whole kit passes 129 of 178.

## Turned down

- **Keeping rule 11 to the own and shared sheets.** The original would drop classes the app shows, and the count would rise on a weaker comparison.
- **Every sheet of the package**, already turned down in ADR 0112: an unrelated component's switch class then made a whole family look.
- **Counting a part that draws nothing in place as passing**, or leaving it as an unreadable page. The first claims a comparison that did not happen; the second hides the reason in noise.

## Consequences

- A compiled view may import a sibling's sheet. The kit's catalog page already loads every compiled sheet, so the copy page gains nothing it did not have.
- `project.styles` is capped at 12 entries, so a component whose own, owner and part sheets pass 12 loses the last part sheets. Owners come first.
- A content query that a real example could fill (projected components, not text) still needs an agent; no example does that today.
