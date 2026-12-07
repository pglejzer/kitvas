# 0134. A part made inside a copy given a list takes the next item

Date: 2026-12-05. Status: accepted. Builds on ADR 0125 and ADR 0132. Plan 45.

## Context

A parent draws a part for each item of a list from a definition. In the package its code writes the item on the part after it makes the part's view. A copy draws its parts from its children, so the part had no item: a tree's nodes all registered under one key, and none was made a tab stop or given its place in the set.

A list query's list was made before the first inputs. A setter that subscribes at once then ran before the outlet it needs existed, threw inside a subscription, and the throw stopped the key manager's items.

## Decision

- **The copy of such a parent is given the list** the mount feeds it, and in its own example what its class starts with. A container that draws rows gets no list: its rows are written out.
- **Each part gets its item.** A part's class, made inside a copy given a list, receives the next item before its inputs and start hooks, in the member the parent's code writes. The member is read from the package's code: the class keeps the instance made last in a static member, and code of its module writes on it. The carry writes that name on the class, and the parent's carried file names its list input.
- **A list query's list is made after the first inputs are given,** as in the framework.

## Turned down

- **A differ that reports real changes, so the parent's own code makes the views and writes the item.** That code needs the definition's template, which the copy does not hold, and it throws inside a subscription.
- **The item as a prop of the part's copy.** It is no input of the package, so the copy has no such prop.
- **Reading the member in the stand analysis.** It is a fact of the class's code, and the carry already reads that code.
- **Giving the list to containers that draw rows.** Their rows are written out, and data would start the table's own row drawing.

## Consequences

- The framework's list differs are carried as a stand-in that reports no change, so a class that asks for them keeps its field.
- Limits: the member is looked up only in the module that declares the part's class; items go out in the order parts are made, and a part made again takes the next item; a list that is not a plain list gives no item.
- The order change applies to every carried class: a setter that used the pre-made list at its first input now waits, as in the framework.
