# 0109. A check uses forms and follows the links a page handles

Date: 2026-12-01. Status: accepted. Changes in part `0085-controls-under-the-pointer-and-in-use.md`. Plan 36.

## Context

Since ADR 0085 a check presses every control once. Drafts still passed with faults a person meets in the first minute:

- A button that leaves the page ended the pass without a word, so a clean check had pressed almost nothing.
- A menu or a popover opened under a sticky bar or behind a panel, and no rule looked at what covered it.
- A form took nothing a person would type: a pattern that refuses the format its own placeholder shows, a minimum above the example beside it.
- A draft that is an app with several views, switched by links the page handles itself, was read only in the view it opens with. Every other view went unchecked.
- The navigation item of the page a person is on was pressed and reported as dead, because pressing it changes nothing.

## Decision

A visit at 1280 px ends with three uses of the page, in this order, each once a state and never in an option's other values:

- **`press`**, as before, and: a control with `aria-current` is not used. A layer a use opened is read at its middle for what is painted on top of it (`ui/covered-popup`, `fix`). A use that starts to leave the page ends the pass and is reported with the number of controls not used (`ux/press-stopped`, `review`). The pass does not go back: the visit owns the page's state, and a second load would double the time of a check.
- **`forms`**, at most `FORM_CAP` forms and `FORM_FIELD_CAP` fields. A field whose placeholder shows a format gets a value in that format, the browser is asked whether it takes it (the field's `validity`, which fires no event), and the field's own value is put back. Nothing is typed and nothing is sent. A field that refuses what it asks for is `ux/form-refused` (`fix`) with the constraint. Password, file and search fields are left alone, and so is a field whose placeholder shows no format: nothing says what a person would type there.
- **`views`**, in a deep check only, at most `VIEW_CAP` links. Each link whose click the page handles itself is clicked, the page is read again, and the rules that measure a page run on that view. A click the page does not handle is stopped, so the page is never left. A finding of a view says so in its message ("After … is opened"). axe does not run again.
- What a cap left out is a note of the check with the count, so a short report never reads as a whole one.

## Turned down

- **Going back after a use that leaves the page**, by a second load. It doubles the time of every check for a case one finding names.
- **Typing into the fields and sending the form.** A draft has no server, a send handler may clear the page, and typed keys run the page's own handlers. Asking the browser about a value set on the field answers the question with no side effect.
- **Views named by hand in `states.json`.** Every maker would have to know the list and keep it right, and a link the page already has says the same.
- **A `view` field on a finding.** The studio shows states and widths. It would need a way to open a view, for a message that can simply name it.
- **Following links in every check.** A view costs a whole read of the page. In a normal check that passes the time limit a person waits for.

## Consequences

- A check that stops early says so, and a check that reads less than the page has says how much less.
- A normal check grows by the forms it fills. Only a deep check follows links.
- A view is reached by one click from the page a state opens with. A view two clicks deep is not read.
- The uses change the page for good, so they come last and what is read after them (the kit usage) sees what the controls showed.
