# 0118. An original stands as the app draws it: the sheets that reach it, table parts, and nothing drawn

Date: 2026-12-02. Status: accepted. Changes ADR 0115 in part (which sheets a compiled component's pages load, and when an example that draws nothing is told apart). Plan 43.

## Context

ADR 0115 gave a compiled component its own sheet and the sheets that style its host, and left an example whose element draws nothing where it stands not compared. Measured on the lab kit, three cases still set the copy's page and the original's page apart, or failed an example for a reason that was not a fault of the copy:
- the catalog page of the copies loads every compiled sheet, the original's page only the component's own and used ones. A rule of an unrelated sheet that starts at a class the original draws reached the copy and not the original;
- a package's template may put an element where HTML refuses it (a `span` straight in a table body). The app builds it there node by node. React's page reports it as an error, and the HTML parser moves it out of the table when the original's page is read;
- an example that draws nothing where it stands for a reason no source shows (a part that has no size until its parent's script measures it) was still "a page that could not be shot".

## Decision

- **A compiled sheet joins a component's pages when one of its selectors starts at a class or an own tag that the component's originals draw.** The compiler names those components (`styledBy`); the entry lists the component's own sheet, the used ones, then these, each once, under the contract's cap of 12.
- **An element its source draws where HTML refuses it stays there on both pages.** In the markup of both it stands inside a `template` in that table part, the one element the parser and React both take there. The original's page moves the content into place when it loads. The copy makes the element itself beside the `template`, keeps it there on each render, removes it on unmount, and draws the element's content into it through a portal, so React owns only what is inside.
- **A default slot that stands in places that need different table parts** has no one text that fits them: the example is not compared, with that reason.
- **An original that draws nothing where it stands is advice, not a failure,** also when only the measure shows it. A copy that draws nothing beside an original that draws stays a failure.
- A host its own sheet hides alone, and an empty element whose style sets only custom properties, draw nothing and are told so before any page is opened.

## Turned down

- **Loading every compiled sheet on the original's page.** A component of a hundred-sheet kit would be drawn with rules the app never brings near it, and the contract holds 12 style files.
- **Moving the element where the parser puts it, on both pages.** The copy would then differ from the app, and a visible element would draw above its table.
- **Switching React's nesting check off for compiled kits.** The same check found text put straight into a table body, which was a fault of the compiler.
- **Leaving such an example not compared.** The render step still draws the copy, so the error would still fail it.
- **Counting an example that draws nothing as passing.** It claims a comparison that did not happen (ADR 0115).

## Consequences

- A compiled view's imports no longer mirror `project.styles`: the original's page may load a sheet the view does not import, as the catalog page already does.
- The element the copy makes beside a `template` gets its attributes, not its listeners or a ref. A nested component whose root stands in a table part, and text straight in one, are not handled.
- A rule that hides a host only inside an at-rule is not read as hiding it.
