# 0122. A parent that keeps the parts it is given gets them in its example, and its copy reads them from its children

Date: 2026-12-03. Status: accepted, changed in part by ADR 0179. Builds on ADRs 0119 and 0120. Plan 45, round G.

## Context

After ADR 0121, a container whose code keeps the parts it is given still passed as an empty box. Its compiled example held only text, so neither the package's run nor the copy drew a part:
- **A list of parts the code keeps.** The parent's code fills a member with what a content query finds each time that changes (`this.<query>.changes … this.<member>.reset(…)`), and its drawing loops over that member. No input gives the member, so the copy drew no item, and the part was never compared in place (it stayed at the level `read`).
- **A template drawn with a context.** The parent draws a template declared in its own template through an outlet with a context (`[ngTemplateOutletContext]`), and the template's `let-` names read the context. The front end read such an outlet as an unknown node, so the copy drew nothing there.
- **A part's own content, drawn by the parent.** A part's template is a nameless template that holds its content. The parent draws it through an outlet of the kept item's member, and the part's view query fills that member. The copy drew nothing in its place.
- **The place of each part.** The parent's code sets a value on each kept part to its place among them (`this.<member>.forEach((part, at) => part.<field>.set(at))`), and the drawing reads it for ids, positions and numbers. The copy read nothing there, and drew `NaN`.

## Decision

- **A parent that keeps the parts it is given gets three of them in its example.**
  - The rule applies when a content query asks for a component of the package, the drawing reads a member, and the code fills that member from the query's changes.
  - Each part gets text for every string input the parent's drawing reads of an item.
  - The package's run draws the same example, so the part stands in its parent on both sides and is compared there.
- **The copy reads that member from its own children.** These are the children of the part's type, in order (`partsIn` of the runtime). For each, the copy takes the values the drawing reads of it:
  - the part's content member, which gives that child's own children;
  - the place field, which gives the child's index.
  The member gets no skeleton value of its own.
- **A template the parent draws with a context is drawn in place.** The template must be declared in the same template. The walk gets the outlet's scope, and each `let-` name reads the context's value under its key. A shorthand key reads the name it spells, and a name the context does not give reads nothing. A template that draws itself is drawn one level deep. A template drawn only this way gets no function of its own.
- **A parent's outlet of a kept item's member is the existing outlet node.** It draws what the copy gives that member.

## Turned down

- **Three parts for every content query of a component.** A parent that draws its children through a slot would then draw three of them where its examples draw one, and copies that pass now would differ.
- **Answering the member with the run's measure.** The run sees one count of parts. A copy that replays it draws that count, whatever children it is given.
- **Drawing a context outlet from the run's drawing.** The template is in the source, and the framework draws it in place with the context. Doing the same keeps the copy's own loops and bindings.

## Consequences

- The tab group and the stepper are compared with their parts in place, and they now fail honestly. The stepper's look went from 20 to 99.7. What is left is the state of the selected step, which the step's code computes from its parent.
- The tab group's bodies still draw nothing. The package's code builds each body's content, active class and position through a chain of different code shapes, and no universal rule covers that chain. Its parts sit one level off in the layer walk, so its differences are many but have one cause.
- The grid list stays a named limitation. Its code computes each tile's box from the count, the spans and the columns.
- More copies change when `kit compile` runs again. A container that keeps its parts gets a new example and new originals.
