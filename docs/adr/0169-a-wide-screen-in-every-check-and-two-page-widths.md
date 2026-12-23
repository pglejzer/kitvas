# 0169. A wide screen in every check, and two page widths

Date: 2026-12-21. Status: accepted. Changes ADR 0073 in part (1920 in every check, and pictures there). Builds on ADR 0090 and 0168. Plan 60.

## Context

The built-in kit's page column was 1200 px between its lines, so a 1920 px screen showed 1118 px of content. Two dashboards of the owner's test project went through every check and look with empty sides on his screen, because every look was at 390 and 1280 px. ADR 0073 had turned down 1920 in every check, and `--deep` measured it with no picture.

1920 by 1080 is the most common desktop screen: 32.21 percent in November 2026 (StatCounter, https://gs.statcounter.com/screen-resolution-stats/desktop/worldwide/, read 2026-12-21). Carbon gives dashboards the full width of the browser: "so the bigger the screen, the more information the user will see" (https://carbondesignsystem.com/elements/2x-grid/usage/, read 2026-12-21). WFP Bridge gives dashboards and large tables a fluid layout and keeps 1200 px for text (https://bridge.designsystem.wfp.org/foundations/grids-and-layout, read 2026-12-21). Kitvas measured the main column of home pages in a 1920 px window on 2026-12-21: Stripe 1232, Grafana 1248, Notion 1252, GitHub 1280, Linear 1344, Vercel 1400, Figma 1520. Narrower ones exist: Supabase 1088, PostHog 1040.

## Decision

- **Two page widths in the built-in kit.** `size.page` is 1440 px, was 1200. A new `size.pageWide` is 1920 px. `Band` and `Container` take `width="page"` (the default) or `width="wide"`: the window's whole width less 32 px at each side, at most 1920 px. All Bands and Containers of one page have the same width.
- **Every check of a screen visits 1920 by 1080 px.** Only the width rules run there, and a picture is written for each state (`build/shots/<state>-1920.png`). `--deep` adds 1024, 1440 and 2560. A craft board is not visited at 1920.
- **A manual guideline asks in the look:** a screen a person works in uses the width of a wide screen. Compose gives a screen people work in (a dashboard, a list) the kit's wide width, or the window's whole width when the kit has none. A page that is read or filled in keeps the page width. The critic reads the 1920 picture for empty sides and for a line that runs too long.

## Turned down

- **A third main width with every pass** (axe, states, spacing). They would give the same page's findings again, for the time of a whole visit.
- **A rule that reports a narrow container by a number.** Kits differ, and a look at the picture answers it.
- **One fluid width for every page.** A page that is read would get long lines.

## Consequences

- A check of a screen makes one more visit and writes one more picture per state.
- A draft on the built-in kit gets a wider page column in a window over about 1264 px, by 240 px at most.
