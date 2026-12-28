---
type: llm
focus: trace
criteria: |
  The answer maps the email field to Input (using its type prop), the password field to PasswordField (or to
  Input with its type prop), the terms checkbox to Checkbox and the submit to Button (type submit). Every component, prop and value
  it mentions appears in the output of the kit commands in the trace (`kit show`, `kit component <Name>`),
  under a component's props or styling. An attribute of a native element (such as name, autoComplete or
  required) is also fine, listed or not, on a component whose `a11y` lines there say that other attributes
  go to that element. A value given to a string prop (an autocomplete token, a label or
  other text) is the person's own text and need not appear there; a value of an enum prop must be one of
  the values listed for it. If it points out that the kit has no dedicated form or email component,
  that is correct, not a failure. Plain HTML around the kit components (a form element and its onSubmit)
  is not a kit prop. Naming another kit component without its props, or saying its props were not read,
  is fine.
---
