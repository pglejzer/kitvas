# 0165. Learning a React design system runs the component compiler first, and an agent fills only what it leaves

Date: 2026-12-21. Status: accepted. Builds on the component compiler. Plan 57.

## Context

`/kitvas:learn` for an npm package or a folder of React components had an agent read the components and write them, after a question of scope. `kit compile` already writes the components, helpers and style props with no agent, and leaves everything else as it is.

## Decision

- **No scope question.** For `npm` and `repo` sources everything is read. The names the person gave come first in the report.
- **The compile first.** The skill tells the person in one line that kitvas reads every component with no agent, and that a large system takes up to five minutes. It runs `kit compile` in the background.
- **One learner for the base.** It writes tokens, themes, icons, breakpoints, fonts, and a provider's binding, a style sheet or `resolve` where the compile names a gap. It never edits `components`, `helpers` or `styleProps`.
- **Open places at the person's word.** The compile names what no type settles: a `description`, a `category`, a prop. The report counts them and offers a learner for them in one line, never unasked. A learner fills those places and `a11y` only.
- **A compile keeps what was filled.** At a place the compile names as open, and always for `a11y`, it keeps what a learner wrote. The rest of a component is the compiler's. The fill is kept in `kit.json` itself, with no fragment beside it.
- **A fix round does not edit compiled components.** An issue in a component the compiler wrote goes in the report as left.
- **A kit learned before.** "More components" means a compile. It replaces the examples an agent wrote, so the person is asked first.

## Turned down

- **The agent reading every component by itself.** The compile writes every component with no agent, so the agent's reading repeats work the compiler does.

## Consequences

- A `code` kit, a Figma, website or screenshots kit keep the agent that writes components.
- Tokens still need an agent. Tokens without one are left for 1.8.0.
- A component whose example does not draw is named in the report as open, not hidden.
