# 0130. A carried class is made on the element its copy draws

Date: 2026-12-04. Status: accepted. Changes ADR 0125 in part (the class's host is no longer a detached element whose writes are put on the drawn one after each render; on a page the host is the drawn element from the class's first step). Plan 45.

## Context

ADR 0125 made a copy's class on the copy's first render, before the copy's element exists, with a detached element of the copy's tag as its host. Once drawn, the class's handle moved to the drawn element, and what the class had written on the detached one was put on it after each render.

That holds for a class that only writes on its host. A class that keeps the element as it is made, or starts something on it there, kept the detached one for good:

- A listener it added there, itself or through the framework's renderer, never heard the page: a press on the drawn element did nothing.
- A listener of the page that asks the kept element whether it holds the event's target was always told no.
- A service that keeps what it watches by element, and looks each element around the event's target up, never found the drawn one. No answer of a stand-in can change that: the two elements are two keys.
- An attribute the class put on its host, which other code later took off the drawn element, came back after the next render, because the detached host still had it.

## Decision

- **On a page, the class is made once its copy's element is drawn, with that element as its host.** The copy's first render draws its element alone, with nothing inside. Then the class is made on it, inside the copies it stands in, and given to their queries, and the copy draws again at once, before the page is painted, now with what it draws inside.
- **A part's class is made after its parent's.** What a copy draws inside it is first drawn only once the copy's class is made, so a part still finds its parent as it starts. Each level of copies takes one more drawing, all in the same turn.
- **The hooks that run once a copy is shown, and its effects, run when every class of that turn is made:** a part's before those of the copy it stands in, as before. A parent's hook then reads all the parts in its content, at any depth.
- **What the class's code writes stays without a second element.** Styles, attributes and appended nodes are written on the drawn element itself, and React leaves alone what it did not draw. A class the code put there that a drawing of the copy's own classes dropped is put back, as on an element that makes a directive. A node the code appended before the copy drew what is inside stands after that, as it did.
- **Where nothing is drawn (a server's render), nothing changes:** the class is made on the first render, its host what the document there gives, or none.

## Turned down

- **The detached host answering as the drawn element once drawn** (its listeners added there, its containment, geometry and appends the drawn element's, its later writes the drawn element's truth). It covers the listeners and the attribute. It cannot cover code that keeps elements by identity and looks the drawn one up, and an element that only answers as another cannot stand where the page needs a real one. It would also keep two elements and the copying between them.
- **Drawing the whole copy first and making its classes after, parents first.** The first drawing would have no instance to read, so it would draw parts the class never asks for and make their classes, which changes what the package's code counts.
- **Making the class a second time on the drawn element.** A constructor that registers something or takes a number would do so twice.

## Consequences

- The copy of every carried class takes two drawings to appear, and a part one more for each copy it stands in, all before the page is painted.
- A copy's first drawing holds only its element. A page that is hydrated from a server's markup would not match it; kitvas draws copies on the page only.
- The hooks of a shown copy run right after the drawing instead of inside it. Code that reads the page in the same turn as the first render, before them, reads it without what they set.
- The detached host, the copying of its styles, attributes, classes and nodes after each render, and the copying after a part's hooks are gone.
- A copy whose tag changes while it is on the page gets a new element, and what the class wrote on the old one is not written again.
