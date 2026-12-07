# 0124. A compiled copy carries its package's own class code

Date: 2026-12-03. Status: accepted, changed in part by ADR 0141. Changes ADR 0112 in part: an agent no longer writes what a component's own class code answers. Builds on ADRs 0119 and 0120. Plan 45, round L.

## Context

The owner set a new goal for the compiler: a kit that needs no agent at all. Only the bare compile counts, with no behaviour or values file an agent wrote.

At 7f52ee1 the agent-filled kit passed 96 of 103 components. Those passes rested on 87 behaviour files that tailors had filled. The same compile with no agent passed 82 of 103, and 155 of 180 examples.

After rounds I to K of plan 45, the copies still lacked most of what their components' classes compute: 87 behaviour skeletons, 200 open calls and 104 open fields. The package's run measures a value only in the examples it draws (ADRs 0119 to 0121), so a value a draft's own props change cannot be measured.

## Decision

- **The copy carries the class.**
  - The front end carries each class a compiled component needs, from the package and the classes it extends, with each function and value at a module's top those classes read.
  - Each source module becomes one plain script, `components/carried/<package>/<module>.js`, kept apart so their names never meet.
  - The kit's type check reads only the stub types (`<Name>.carried.d.ts`, `carried/runtime.d.ts`), never the carried scripts.
- **The framework is stood in for.**
  - What the framework's compiler added to a class for itself is left out.
  - The framework objects a class reads have stand-ins on the kit's class runtime (`components/carried/runtime.js`): injection, signals, computed values, inputs, models, outputs, effects, the emitter, tokens, the element and change-detector references, the document and two attribute transforms.
  - Any other export of the framework, and anything of a package that is not read, is `$absent`, and using it throws.
  - A dependency installed beside the package is imported the way the package imports it.
  - What the root of a copy gives (`root.js`) is the classes the package provides at its root, and what each of its entry points' provider functions that takes no argument gives, as the package's own run is given.
- **One instance per copy.**
  - A copy keeps one instance of its class across its renders.
  - Its props are the class's inputs, and its callbacks the class's outputs.
  - The framework's hooks run when the framework would call them: as inputs change, as it starts (before the first drawing), once it is drawn, and as it ends.
- **A failed step loses only its own effects.**
  - A constructor and each hook run one statement at a time, so a statement that fails loses only what it may set on the instance.
  - Reading a lost member gives undefined, and the view draws the value the package's own run measured (ADR 0119).
  - A lost signal keeps its container, with its value marked lost until something sets it.
- **What is filled from outside is not carried.** A member is not carried when it reads, however far through methods and getters, a field that something outside its class fills: a field with no first value, no input, and no assignment anywhere in the class's code. It stays measured.
- **What is carried leaves the brief.** The open members the carried code answers are no longer open (`leftOpen`). No brief asks for them and no values skeleton holds them.

## Turned down

- **Measuring each value, and nothing more** (ADRs 0119 to 0121 alone). It covers only the examples the run draws. A value a draft's props change is never measured.
- **Agents writing the behaviour**, as in ADR 0112. The owner's goal rules them out, and the count is of the bare compile.
- **Mounting the real framework component** (native adapters, already turned down in ADR 0112). It stays turned down: the carried class runs on stand-ins, and a draft stays React all the way down.
- **Running a constructor or a hook whole.** One failing statement would lose the whole instance.
- **A lost read throwing the kit's own error, caught by a window listener.** Under `file:` the page gets "Script error." with no error object, so the kit's own error cannot be told apart. The throw also stopped a method before it cleared its own flag.

## Consequences

- The compiler still runs nothing. Carried code runs only in a copy, in the page.
- A kit now has the carried scripts, `framework.js`, `root.js`, the runtime and their types.
- The bare compile passed 81 of 103 after this round alone, because a carried object drawn in an outlet crashed. The outlet now draws nothing for an object that is not a node. With the reads rule and the installed imports it passed 82, and with ADR 0125 it passes 92.
- A stand-in is added only when a measured component needs it.
