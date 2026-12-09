# 0145. A part of a list row leaves as a detached copy, and its row comes from the page

Date: 2026-12-08. Status: accepted. Changes ADR 0072 in part (where an item's key may come from). Builds on ADRs 0098 (the board) and 0065 (copies and their paths).

## Context

A list row is often a component of its own file, drawn by a `.map` in another file: `items.map((m) => <Row key={m.id} c={m} />)`, with `<Avatar name={person.name} size={p.dense ? 24 : 32} />` inside `Row`. The code holds that avatar once, and the list draws it in every row. 1.3.0 made a drag of such a part take a copy and leave every row as it was, but it refused a part that reads the row's data, because those names do not exist on the board. The owner asked for the carry to work. Every design tool checked treats a child of a repeated item as template: it can be copied out detached, the template can be changed, or one instance can be overridden. None lets one row's part leave on its own.

The same parts could not be changed in one row only. ADR 0072 names an item's class by its list's key, but it reads the key from the list in the element's own file, and here the list and its `key` are in another file.

## Decision

- **Out: a detached copy.**
  - Dragging a part drawn more than once out of the page puts a copy on the board. Each `{…}` that reads a name the board cannot bind is written as the literal value it had in the copy the person pressed.
  - The frame reads those values from the drawn page: primitive props and children of the pressed copy's element and of what is inside it (`client/frame/edit/copy-reads.ts`). It sends them with the carry (`carry.reads`, then `insertElement.detached`).
  - The server writes them, and only `literalText` turns a value into code (`src/edit/domain/carry/literals.ts`). A place with no value that can be written out (a function, an object, an element) is still refused with `scope`.
- **The thing remembers.** `Thing.origin` holds the original's id and each literal: the expression it replaced and the value written.
- **Put back replaces the original.** One request: `replaceElement` over `origin.id` with `restore`, plus `removeThing`. A literal still equal to its value gets its expression back. A value the person changed stays, and so shows in every row. Undo is byte for byte, as for every request.
- **One row: the key may come from the page.**
  - For a part with no list around it in its own file, the frame tells the row of the copy picked (`RowEvidence`): the nearest keyed row, the chain of the row's props that holds that key in every drawn row, and the element that draws the row.
  - The server builds the key expression from the part's own parameter and checks that the drawing tag is that component (`rowClassAt`, `src/edit/domain/list/item-class-row.ts`).
  - The class and its rule are then written as ADR 0072 writes them, and hiding is `display: none` in that scope.
  - An element with no class gets its new class first.

## Turned down

- **Refusing the part that reads row data.** This was 1.3.0's answer. It is honest, but it stops the person where every design tool lets them work on.
- **Taking the part out of every row.** That changes every row for one drag.
- **Reading the key from the call site in the other file.** It needs a search of other files, a mapping of props to parameters and the path of the row in that file's lists. The page already holds the answer.
- **Tying each drawn element's props to its copy in the JSX runtime.** That needs a wrapper on every element of every draft, on every render.
- **Keeping the origin under `home`.** `home` is the place a moved element goes back to. A copy has none, and Put back would need to tell the two apart.

## Consequences

- The frame reads React's internal fiber fields (`__reactFiber$`, `memoizedProps`, `return`, `child`, `sibling`, `key`). A page without them gives no values, and the carry is refused as before.
- A row's key read from the page is checked as a class part and a chain of property names, so a wrong frame can only name a class no row has.
- Rows not drawn now (a longer list later) are assumed to hold their key in the same prop. If one does not, its class simply does not match.
- Tests:
  - `test/client/frame/edit/copy-reads.test.ts`;
  - `test/edit/carry/literals.test.ts`;
  - `test/edit/structure/detach.test.ts`;
  - `test/edit/list/item-class-row.test.ts`;
  - `test/edit/inspect/inspect-row.test.ts`;
  - `test/edit/style/item-class-apply.test.ts`;
  - the carry sweep's `Roster` fixture.
