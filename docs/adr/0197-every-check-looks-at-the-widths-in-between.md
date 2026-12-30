# 0197. Every check looks at the widths in between

Date: 2026-12-29. Status: accepted. Changes ADR 0074 in part (768 gets a picture, two widths join it) and ADR 0073 in part (1024 leaves `--deep`).

## Context

A draft opened in a 654 px window showed a picture standing at the left with an empty half beside it. `kitvas check`, the look of the skill and the critic had passed it: shots were written at 390, 1280 and 1920 px only, 768 was measured without one, nothing was visited between 390 and 768, and 1024 only with `--deep`. A page that nobody had seen between a phone and a laptop passed everything.

## Decision

- **Every check of a screen visits 600 by 960, 768 by 1024 and 1024 by 768** (`BETWEEN_VIEWPORTS`): a small tablet (a phone's layout at its widest), a tablet upright and on its side. Each gets a picture for each state (`build/shots/<state>-<width>.png`), no passes, and only the rules in `DEEP_WIDTH_RULE_IDS`.
- **The people who look get these pictures:** the look step of compose and the critic read the shots at 390, 600, 768, 1024, 1280 and 1920, and ask whether the layout of a phone or a laptop still holds when it is stretched or squeezed.
- `--deep` adds 1440 and 2560. Option values are still visited at 390 and 1280, and a craft board too.

## Turned down

- **A sweep every N px.** Each width is one more visit per state for what three widths show.
- **A rule that measures whether a picture stands in its middle.** Many are meant to stand at an edge, and a look answers it.
- **Pictures of every option value in between.** Ten values would mean 27 more visits.

## Consequences

A plain check of a screen makes two more visits and writes three more pictures per state. A draft that was clean may now report a width rule at 600 or 1024. The studio has no preset for 600 or 1024: it lists such a finding at the nearest preset, as it does for the deep widths, and shows no pin for it.
