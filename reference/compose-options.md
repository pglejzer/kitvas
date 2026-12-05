# Rules for makers: options

Read by the `maker` agent beside `compose.md`.

## Options

These apply when `options` in the context lists options (ADR 0082).

- R-COMPOSE-49: The default value of an option is the base code. Another value is the override, written as a block in the same rule or a branch on the prop.
- R-COMPOSE-50: Read an option only through the prop (`options.columns === '2'`) for structure, and through `[data-opt-<id>="<value>"] &` for style. Never from the address, storage, the DOM or a timer.
- R-COMPOSE-51: Every value of an option the section touches shows a real difference at both main widths. A value that looks like the default is an `options/no-effect` finding.
- R-COMPOSE-52: Order of blocks in a rule: its own declarations; `@media` blocks, ascending; option blocks, in the order of `options.json` and of its values; state blocks (`&:hover`, …) last. An option block may hold `@media` and state blocks in that same order.
- R-COMPOSE-53: A wholly different layout for a value goes into its own component file in the section's folder; the section picks it by the prop.
