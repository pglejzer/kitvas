# 0172. One maker for each direction of a sketch

Date: 2026-12-22. Status: accepted, changed in part by ADR 0194. Changes ADR 0166 in part (one maker drew every direction).

## Context

In the quick sketch of ADR 0166 one maker drew all two or three directions, one after another in one context. What it had written for the first direction stood before it when it wrote the next, so parts and proportions came back, and directions meant to differ looked related.

## Decision

- Each direction has its own `kitvas:maker`, all started in one message. Its prompt holds its own direction and reference only.
- The maker of `a` also writes `Sketches.tsx` and `sketches.scss`, which only pick and load the parts.

## Turned down

- **An agent of its own for sketches.** It would repeat the maker's rules on imports, tokens and options in a second file, and the sketch round only switches a few of them off, in one paragraph of the prompt.

## Consequences

A sketch round reads the rules once for each direction, so it takes more tokens, and no longer than its slowest maker.
