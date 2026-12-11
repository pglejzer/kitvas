# 0154. The check visits pairs of option values

Date: 2026-12-10. Status: accepted. Changes `0082-options-of-a-version.md` in part (the check's visits).

## Context

ADR 0082 had the check visit each other value of an option once, alone, with every other option at its default, so that options would not cost the product of their values. A version with a `direction` option (five values) and a `theme` option (dark and light) was then drawn in six of its ten combinations: every direction in the dark theme, and the default direction in the light theme. Each direction had its own logo and hairlines for the light theme, and none of them was ever drawn there. The check and the critic saw nothing, and the defects reached a website (KB-331).

## Decision

- After the single values, the check visits each pair of other values taken from two different options, in the baseline state, at the two main widths, with the passes of a single value's visit. Two options of n and m values add (n-1)(m-1) pairs.
- Never three values at once, and never two values of one option.
- A finding seen only in a pair names both values.
- A pair's shot is written to `build/shots/` like a single value's, but `options/no-effect` judges single values only, because a pair has no default shot to compare with.

## Turned down

- **Every combination (the product).** Three options of four values would make 64 visits at each width. Pairs catch a defect that needs two values together, which is the case met.
- **A switch to turn the pairs on.** It would be a setting with one caller, and the defect is not seen without the pairs.

## Consequences

- A version with options costs more visits: the draft above goes from 10 option visits to 18.
- A defect that needs three values together is still not drawn.
