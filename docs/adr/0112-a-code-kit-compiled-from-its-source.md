# 0112. A `code` kit compiled from its source

Date: 2026-12-02. Status: accepted, changed in part by ADR 0180. ADRs 0115, 0119 and 0124 changed it in part before. Changes ADR 0093 in part (a `code` kit may come from an installed package, and its files from a compiler). Spec: `docs/specs/2026-12-01-kitvas-component-compiler-design.md`, stage 2. Evidence: `docs/design/compiler-poc/report.md`. Plan 38.

## Context

A `code` kit (ADR 0093) is written by agents: a tailor reads each component of a project in another technology and writes its React copy and its original by hand. On Angular Material that took 103 components, three fix rounds and millions of tokens. The copy still differed from its original in most components, and every new design system paid the same again.

The spike of 2026-12-01 read an installed Angular package's compiled declarations with Angular's own template parser, wrote an IR, and wrote each component's view, sheet and original from it. With ten reading rules, 56 of the 103 components passed `kit verify` `original` with no agent. Its first rule held names of one library (an animation switch, a platform check, an id generator).

## Decision

- **A compiler module, `src/compile/`**, turns a package's declarations into the IR and the IR into kit files and a plain description of each component.
  - It imports nothing outside its folder and no package at run time. The parser is handed in, and its types are imported as types only. A guard test holds that boundary.
  - So the module can leave kitvas as its own package (`kitvas-shuttle`, the owner's name) with nothing rewritten.
- **A package is a `code` source:**
  - `kit new <id> --from code:npm:<package>` compiles every component the package exports;
  - `kit compile` writes the kit again;
  - `kit brief` hands agents only the members the compiler left open, at most six components a brief, each member with its definition.
  - The source records the package and its installed version.
- **Rule 11 replaces library names.** A binding changes the look only when a sheet that styles the component can see it: the component's own styles, or the package's shared sheets (declarations with styles and nothing to draw).
  - A class binding counts when such a rule sets something other than a transition or an animation.
  - A binding of `id`, `for`, `name`, `tabindex`, `role`, `aria-*` or `data-*` counts when such a selector names it.
  - Otherwise the member is behaviour, and the original does not draw it.
  - Measured on 2026-12-02: 62 of 103 pass with no agent, against 56 with the library names.
- **The compiler's files are not a tailor's.** W11 (a component imports only `react` and its own CSS Module) and W12 (colours and sizes only through `--kit-*`) do not hold for them.
  - A compiled view imports the kit's shared helpers (`components/compiled.ts`) and the components it draws.
  - A compiled sheet is the package's own CSS.
  - An agent writes only a component's behaviour file and the values of its open members.

## Turned down

- **Native adapters**, a kit component that mounts the real Angular component. The build would link Angular's runtime, the editor and the checks would have to reach inside a mounted component, and a draft would no longer be React all the way down. The owner turned it down.
- **Agents alone, fed better** (scripts that hand the tailors each template, style and case). The lab did this, and a design system still cost millions of tokens with most copies differing from their originals.
- **Library names in the compiler**, as the spike's rule 1 had them. Every new design system would need its own names, and kitvas's rules name no library.
- **Rule 11 read across every sheet of the package.** An animation switch class that one component's sheet uses for a `stroke-dasharray` then made the whole button family look (Task 0 of plan 38).

## Consequences

- A component whose open members are all behaviour passes with no agent. Its behaviour file is a skeleton until an agent fills it, and the drawn original does not need it.
- A condition the compiler cannot read (a server check in an `@if`) still makes a component look. Such members go to `kit brief`.
- Only Angular packages compile so far. `code:npm:` with any other package is refused before a file is written, and a project's folder (`code:<folder>`) still works.
- A second `kit compile` keeps a filled behaviour file and filled values byte for byte, and writes a skeleton again only when the members changed.
- `@angular/compiler` 22.3.0 is a dependency of kitvas, loaded only when a front end reads a package.
