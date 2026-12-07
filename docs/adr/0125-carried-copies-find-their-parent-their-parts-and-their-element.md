# 0125. Carried copies find their parent, their parts and their element as the framework links them

Date: 2026-12-03. Status: accepted, changed in part by ADR 0133. Builds on ADR 0124. Plan 45, rounds M, N and O.

## Context

After ADR 0124, each carried class ran alone:
- a part that injects its parent got nothing;
- a parent that queries the parts in its content got nothing;
- what a class writes on its own element (styles, classes, attributes, appended nodes) went to an element nobody draws.

The bare compile passed 82 of 103.

## Decision

- **A part finds its parent.**
  - A copy that carries its class wraps its element in a context of the instances it stands in (`asParent`).
  - Injecting a class gives the nearest of those instances that is of that class, or whose own declared providers give the token asked for. The providers are kept from the framework's declaration as `static $providers`.
  - Each carried file hands on the package components its class code names, so an outlet that draws one of them draws its copy.
- **What a class writes on its element reaches the drawn element.**
  - The class's host is a detached element of the copy's tag, made before the copy draws, because a constructor may already write on it.
  - Once the copy is drawn, the class's element reference points at the drawn element, so its reads are the page's.
  - After each render, the runtime puts onto the drawn element what was written on the host:
    - the host's inline styles;
    - each attribute the drawn element lacks;
    - its classes. A class put there that the host later dropped is removed, unless the copy draws it itself.
    - each node appended to the host, moved over.
- **A parent finds the parts in its content.**
  - The framework's declaration keeps its content queries as `static $queries`. They are read along the class chain, so a class keeps the queries of the classes it extends.
  - A list query holds an empty list from the start, as the framework's does.
  - Once a copy is drawn, it is given to each parent instance whose content it stands in and whose query asks for it: by its class, by a class it extends, or by a token its own providers give as itself.
    - A parent's content is what a slot of its view draws (`projected`).
    - A first-match query takes the first part; a list query collects all of them.
  - Then the copies draw again.

## Turned down

- **A content query over everything drawn inside the copy.** It caught the parts the copy's own view draws, such as a container's default body, which then vanished. Measured: four components lost, 87 of 103.
- **Filling the queries while the copy renders.** No new drawing follows, so the parent reads its parts too late.
- **The drawn element as the host from the start.** The class is made before the copy draws, and its constructor may write on its host.
- **Only the queries of a class's own declaration.** A class that extends a base lost the base's queries, and the list item stopped drawing.
- **A part's example standing in its parent's code in the catalog**, so that a part finds its parent there as it does in the package's run. Measured: 82 of 103 against 92, with ten components lost and none won. The judge compares the copy's outermost element with the original's root, which is the component alone.

## Consequences

- The bare compile passed 91 of 103 after the parents (164 of 180 examples), and 92 after the content queries (165 of 180). Nothing was lost.
- Still left:
  - a class's queries of its own view, by component or by a template reference;
  - instances of directives that stand on the elements of its view;
  - a part whose example in the catalog has no parent to find.
