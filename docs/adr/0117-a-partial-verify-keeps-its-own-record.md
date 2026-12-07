# 0117. A partial verify keeps its own record

Date: 2026-12-02. Status: accepted. Plan 43.

## Context

`kit verify` writes its answer to `verify.json`, the kit's record, and `kit brief` reads a component's findings and the passing set from it. `kit verify --only <Name>` checks a few components after a fix and, by design, did not write the record, so the record stayed the last whole run's. A fix round then ran `--only` on what it changed and asked for briefs, and the briefs held none of the findings that run had just found; once a file changed, the kit's hash no longer matched the record and the briefs held no finding at all.

## Decision

- **A run with `--only` writes its answer to `verify-only.json`, beside `verify.json`.** Each run overwrites the last one; nothing is merged.
- **`verify.json` stays the record of the last whole run.** The whole count comes only from a whole run.
- **`kit brief` reads both.** A record speaks for a component when its hash is the kit's and it ran that component (it has no `only`, or its `only` names it). Of the records that speak for a component, the newest gives its findings.
- `passing` is worked out the same way, and is unknown when no record speaks for the kit as it is.

## Turned down

- **Merging a partial run into `verify.json`.** The record would then mix runs made on different files, and its counts would be of no one run.
- **Leaving briefs on the whole run only.** A fix round would need a whole verify, about 40 minutes on the lab kit, before each brief.
- **A record per component.** A hundred files to keep in step with the kit's hash, for what two files say.

## Consequences

- The kit's hash covers `kit.json`, the tokens, the `components/` tree and `originals/`, so any fix makes every older record stale. A fix round therefore reads the partial run it has just made, and nothing older.
- A second `--only` run on other components overwrites the first. A fix round briefs from the run it has just made.
