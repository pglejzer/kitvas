# 0116. A values file marks what is not filled, and any other JSON is a value

Date: 2026-12-02. Status: accepted, changed in part by ADR 0120. Plan 43.

## Context

A compiled component whose look reads a member the compiler could not read gets a values file, `components/<Name>.values.json`: for each example, the value each such member has at rest. An agent fills it, and the original is drawn from it. Measured on the lab kit after the agents had filled their files, three things left examples without an original:
- the skeleton marked a member to fill with `null`, so a member whose real value at rest is `null` could never be given;
- an object or a list was dropped without a word, though the brief asked for "the value as JSON";
- a method the template calls at rest left the example not compared, even after an agent had written the method.

## Decision

- **A member not filled yet holds the marker `{ "$fill": "<how the view reads it>" }`,** which the skeleton writes. Only that exact object, with the one key `$fill`, means "not filled".
- **Any other JSON is the member's value:** `null`, a text, a number, a boolean, an object or a list. The original reads a filled object's fields and a list's items and length, as the view would.
- **The entry of a method the template calls at rest is the method's result in that example.**
- **A reason no value can lift wins over "not filled".** A call whose arguments the original cannot read, or that differ between two calls in one example, leaves the example not compared with that reason, and the skeleton asks no value for it.
- The brief says what a value may be, and lists only the members that still hold a marker.

## Turned down

- **Keeping `null` as "not filled" and adding a second word for a real null** (a text such as `"null"`). The file would then hold a value that is not the value, and every reader would need the rule.
- **A schema file beside each values file.** One more file for an agent to keep right, for a rule one marker says.
- **Reading the method an agent wrote in the behaviour file.** The compiler would have to run the agent's code to draw an original; it reads text and runs nothing (ADR 0112).

## Consequences

- A values file written before this decision holds `null` where a member was not filled, and that now reads as filled. Such a kit is compiled fresh; no code reads the earlier meaning.
- A call on a filled value (`x.isEmpty()`) is still not read: the example stays not compared, with that reason.
- `kit brief` counts a marker as open, so a component with a member given `null` needs no brief for it.
