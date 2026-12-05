# 0120. The package's run opens what its code opens, and measures more of each instance

Date: 2026-12-03. Status: accepted, changed in part by ADR 0121. Changes ADR 0116 in part (a member called with different arguments is read once for each set, not refused). Builds on ADR 0119. Plan 45.

## Context

After ADR 0119, a compiled kit's originals are the package's own render of each example, mounted as it stands. Measured on the lab kit, three kinds of component were left without a fair comparison:
- **Opened ones.** A menu, a picker or a dialog draws only once something opens it: a trigger the person presses, the component's own method, or a service. At rest the package draws an empty element, so there was nothing to compare.
- **Parts drawn by another component.** A calendar cell, a tree node or a snack bar's content stands only where its parent or a service puts it. Alone, it refuses to start or draws nothing.
- **Values the instance holds.** A prop the examples leave at its default, and a member called with several sets of arguments, were left for an agent to guess. So were the classes the package's code adds once opened.

## Decision

- **A member called with several literal argument sets is read once per set**, each under its own key (`name("arg")`). The copy answers each call with the value its own arguments gave.
- **A prop the examples leave is measured.** It applies when the package drew every example, at least one example leaves the prop, and every example that leaves it held the same value of the prop's kind. That value becomes the copy's default, marked as measured in the package's own render.
- **A component that draws only once opened is opened the way its package opens it**, read from the source and never guessed:
  - It is pressed through the directive whose input takes it.
  - When its class declares an `open()` that takes no argument, the run calls that method instead.
  - When it is drawn by a service, the run calls the service's method that draws it, with the example's text or content.
  The original is what the opening drew. The copy gains an `open` prop, whose state draws the same parts.
- **A part only another component draws stands within that component's example.** This covers a part that component's code hands to a call, and the part a definition holds. The run takes the part's own element from what the parent drew, and reads values on the part's own instance.
- **In the open state, the package's measures win over kept behaviour.** The values the opened instance held, and the classes and attributes the package drew in the open example, are drawn when open. They take precedence over a behaviour file an agent wrote earlier. The open example alone is enough; the at-rest facts still need every example.
- **A parent that refuses to start without data is fed** a short list for its list input, and the first input whose absence makes its start hook throw gets its simplest value. A definition directive holds the part, as the package's own examples do.

## Turned down

- **Drawing every opened component in place, as the compiler alone did.** The package draws it in an overlay or through a service. A copy compared in place is compared with the compiler's guess of its own drawing.
- **Waits added before reading.** The run reads after the framework's own settling. A fixed pause hides timing faults and makes every compile slower.
- **Calling methods by a list of known names, or trying each one.** One rule names the method: a declared `open()` with no argument. Anything else is pressed or served as the source says, or the example is refused with the package's own words.
- **An agent filling the open state.** It guesses what the package's own render already measured. A brief holds the measured values as data.

## Consequences

- More components are compared with the package's own render: the opened ones, the parts their parents or services draw, and the ones the agents' answers used to fill.
- A kept behaviour file can no longer contradict the package's measures in the open state. At rest it still answers what the package did not measure.
- A state that a parent's code sets on one item of a list stays unmeasured: an active cell that its code focuses, an option its key manager highlights. These copies differ there, and the report says so.
- The run still runs package code only while a kit is compiled, offline, in the check's browser (ADR 0119).
