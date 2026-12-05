# 0127. `kit verify` measures whether a component takes a class

Date: 2026-12-04. Status: accepted. Plan 45.

## Context

The studio's editor writes a style on a kit component as a class given to it as `className`, but only when the entry's `styling` lists `className` (`takesClassName` in `src/edit/app/inspect.ts`; the reason `no-classname` in `client/studio/edit/style/ops.ts`). Otherwise every style row of the component is locked. The checks' `ds/unknown-prop` also reported `className` as unknown.

Kits learned by agents often list no `styling`. In the lab's agent-learned kit, 26 of 103 entries lacked it, so their style rows were all locked.

## Decision

- **The `render` step opens each example with a class probe** (`CLASS_PROBE`, `src/shared/values/class-probe.ts`). With it on, the JSX dev runtime gives each kit component written in an example its element id as a class, beside the class the code gave.
- **A component takes a class** when one shown example that writes it shows that class on the page.
- **If its entry lacks `className`**, verify adds it to a project kit's kit.json. It only adds, never removes, and never writes a built-in kit.
- **An entry that lists `className`, or a written kit's component (rule W10), whose class reaches no page** is the issue `kitIssue.classNotTaken`.
- **W10 now asks a written component** to join the `className` it is given to its root's own classes.
- **Every kit renders as React in the catalog**, so a kit from any source is measured the same way.

## Turned down

- **A rule for the agents that write kits, and nothing more.** A rule may be followed or not, nothing checked it, and the lab kit shows the gap.
- **The editor trying a class on each selection** to see whether it lands. That puts a measure in the editor, and it leaves the checks' `ds/unknown-prop` wrong.

## Consequences

- `kit verify` now writes kit.json, where it only read before. The JSON is written again with two spaces.
- verify.json keeps no note of the write, only the kit's new hash.
- Measured on a copy of the lab kit (10 components verified):
  - Tab and Datepicker took the class and got `className` written.
  - Input, Select, Checkbox, RadioGroup, SlideToggle, Slider, Chip and Step write their own class over the given one, and fail with `classNotTaken`.
- The compiled lab kit: all 180 entries take the class, and there is no issue.
