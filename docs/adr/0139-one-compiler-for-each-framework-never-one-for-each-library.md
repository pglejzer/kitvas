# 0139. One compiler for each framework, never one for each library

Date: 2026-12-06. Status: accepted. Plan 45.

## Context

The compiler (ADR 0112) turns a framework's component package into React copies with no agent. It was built on one Angular library and is now measured on a second, and a second framework (Vue) is being added. Each round closes components by a fix in the compiler or its class runtime. A fix made while one library is in front of you can fit that library's habits rather than the framework's rules, even when it names no library: a special case for one helper's shape, one way of binding, one way of opening a panel. Enough of those and the compiler becomes one compiler per library, which breaks on the next library and on the next version of the same one.

## Decision

The compiler reads a framework, never a library. Five rules hold it, each with what enforces it:

| Rule | Enforced by |
| --- | --- |
| The compiler and the run of a package name no component library, in code or comments. | `test/guards/no-library.test.ts` |
| The back end serves every source framework: it imports nothing from a front end; what a framework needs reaches it through the IR. | `compileBackViolations` in `test/guards/architecture.test.ts` |
| A fix follows a rule of the framework: its bugs-list entry has a **Rule:** line, one sentence that names no library and says what the framework does, and a test written red first holds it. | The entry's Rule line and its test |
| That test draws invented fixtures of at least two different shapes, so the rule is not fitted to one pattern. | The test file |
| A change to the compiler is checked again on the real packages of every measured library, their opened and overlay components first, before it is done. | The round's canary, then the whole measure |

## Turned down

- **A compiler, or a profile of special cases, for each library.** Quicker for the library in front of you, but each new library and each new version of one needs its own work, and a fix for one can break another unseen.
- **Enforcing it only by a list of forbidden names.** A fix fitted to one library needs no name of it; the rules on the fix's reason, its fixtures and the measure on every library cover what a name list cannot.

## Consequences

- The back end still writes an Angular example's markup and names the framework's forms module (`back/mount.ts`). It moves to the Angular front end when the Vue front end adds its own example markup, and the boundary test then also forbids a framework's packages in the back end.
- A compiler fix costs a second fixture and a canary run of every measured library.
