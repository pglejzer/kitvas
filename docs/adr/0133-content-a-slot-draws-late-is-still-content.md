# 0133. Content a slot draws only once a query holds it is still content

Date: 2026-12-05. Status: accepted. Changes ADR 0125 in part (a query still never sees what the copy's own view draws, but it now sees what the copy is given and no slot of its view has drawn yet). Plan 45.

## Context

ADR 0125 gives a parent the parts that stand in its content, found by its queries. A copy drew a part given to a slot only when its view drew that slot. A chip's view draws a slot only once its query holds the part given to it, so the query found nothing and the slot stayed empty.

A part on a template (a tab's label, a step's label) was drawn nowhere: a class that asks for the framework's template got nothing, and an outlet given the part or the template it holds drew nothing.

## Decision

- **Undrawn content is still content.** What a copy is given (the parts it keeps, and each named slot's value) that no slot of its view drew in this drawing stands off the page as its content, so its queries find it. Once the view draws the slot, the part stands there only, and the instance that stood off the page gives its place in the query to the new one.
- **A part on a template is drawn where an outlet is given it.** A class that asks for the framework's template as it starts gets one that draws its copy's whole element. While an outlet draws that template, the copy draws nothing where it stands. An outlet given the part, or an object that holds a template, draws that template.
- **A class that asks for its host's tag gets the tag its copy draws,** in small letters.

## Consequences

- Every copy that makes its class and has named slots now starts undrawn slot content off the page (a form field's prefix, suffix and label). This matches the framework.
- A part's copy is made "because a query asks for it" only when the asking class answers a member or writes a style. The rule is not transitive: a template part whose only asker does neither is not made, and this decision does nothing for it.
- The bare compile of Angular Material 22 stays at 103 of 103 and reaches 181 of 181 for the whole kit (ADR 0132).
