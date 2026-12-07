# 0132. An example's copy stands as the run stood it

Date: 2026-12-05. Status: accepted. Changes ADR 0125 in part (a part's example may stand in its parent's code, when the run held it whole). Builds on ADR 0129. Plan 45.

## Context

ADR 0125 turned down a part's example standing in its parent's code in the catalog: it measured 82 of 103 against 92. That held while the run drew each part alone.

Some parts cannot be read alone:
- a part its parent draws from a definition for each item of a list: alone it has no tab stop and no place among the items its parent's code writes on it (a tree's node);
- a part only another component's view draws: alone it draws nothing visible (a calendar's body);
- a part that stands for a table's column: the package draws no element for it, only the cells its view holds, and its original was a lone header cell;
- a part of two forms: the copy could not name the attribute that chooses its other form.

In each case the run held the example whole, in the parts it stood it in, and the copy stood alone.

## Decision

- **The copy of an example the run held whole stands in the parts the run stood it in** (`stoodIn`, `back/stood.ts`), fed as the run fed them.
- **A part its parent draws from a definition stands in that parent, on the definition, with its root marked.** The run then holds it whole, and its copy stands in the parent once for each item of the list. This applies when the parent has no rows and takes no content.
- **A part only another component's view draws has that view's example.** It gets a second stand, the first example of the first component whose template draws it, with no root marked. The run holds it whole there, and its copy is that view's example. The limit: it passes exactly when that view does. It proves the copy is right as the view draws it, and nothing about the part written alone, which the package draws nothing visible of. The owner accepted this.
- **A part that stands for a column stands in the table whose rows hold its cells.** The run holds it whole while its parent draws, whether or not its marked root is on the page. The copy's view returns the cell it is asked for by its definition's name, with no element of its own. Both sides stand the table as a table element when the cells are table cells.
- **The attribute that chooses a part's other form is a prop of its copy.** It reaches the root through the rest props, so the carried class reads it on its host.

## Turned down

- **Giving the copy what the run gave it for a part only another view draws** (the part cut out of the view, its copy written alone with the run's inputs). It needs the run's inputs written into the example as props, the example's tag taken from the run, and the table placed around it on both sides: too much for the case.
- **Reading values on the part inside the view.** They would become the copy's defaults in every drawing, date dependent and wrong in a draft.
- **Holding every part that stands in another whole.** It would change the originals of all parts a parent's code draws, which pass today.
- **Declaring every selector attribute as a prop on every copy.** It would change every view for one case; only the attributes of other forms are declared.
- **A new prop for the form.** It needs a way in the view to write the attribute, where the rest props already do it.
- **Putting a row definition's marked element inside the row.** The row's view draws only its cell outlet, so the element would never draw.
- **Tracking the table tag level by level.** The column, a `div`, sits between the cell and the table and breaks the chain; the example's own tag is used for every part.

## Consequences

- The bare compile of Angular Material 22 passes the whole kit: 181 of 181, with the 103 measured components at 103 of 103.
- A part the run held whole is compared in the parts it stands in, so its result follows theirs.
- The catalog's example of such a part is the parent's or the view's code, not the part alone.
