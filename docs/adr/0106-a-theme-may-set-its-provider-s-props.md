# 0106. A theme may set its provider's props

Date: 2026-11-30. Status: accepted. Changes in part `0083-themes-and-token-additions.md`.

## Context

ADR 0083 switches a design system's own components by `attributes` on `<body>`, and turned down provider props per theme because a selector attribute was enough for MUI 9.6.0. Learning Ant Design 6.7.2 showed a system where it is not: antd changes its scheme only through `ConfigProvider theme={{ algorithm: theme.darkAlgorithm }}`, which works out every token again. Its installed source (`es/config-provider`, `es/theme`) has no class, `data-` attribute or media switch, and its docs only plan one. With attributes alone the kit could have no dark theme, though the owner asked for one.

## Decision

- **A provider may set props per theme.** A provider in `runtime.providers` may carry `themes`: for each of the kit's own themes other than the default, `props` and `bindings` laid over the provider's own while that theme shows. Any other id is a kit issue (`kitIssue.providerTheme`): the default theme takes the provider's own props.
- **The entry hands them over by the choice.** With the option `theme`, the generated entry gives each such prop the value of the theme that shows (`choice["theme"] === "dark" ? … : …`); the runtime already renders with the choice, so React draws the system's components in the new scheme. Without the option, and in the kit's catalog, the provider keeps its own props; the theme modules are still imported, so a build finds a wrong one.
- **The theme's configuration is a small module of the kit.** As for MUI's `theme.ts` (L31e), the learner writes one module in the kit folder with only the system's own configuration per theme (antd: `export const dark = { algorithm: theme.darkAlgorithm }`), and no colour of its own (L31i).
- Token files and `attributes` stay as ADR 0083 says: the token sheet still writes a theme's `--kit-*` values under `data-opt-theme`, and a system may need both.

## Turned down

- **A provider the learner writes that watches `<body>`.** A component in the kit folder could read a theme attribute and pass the algorithm itself, with no change to kitvas. Every such kit would carry its own observer code, written by an agent and checked by nothing; the entry already holds the choice.
- **Light only for such systems.** antd, and other CSS-in-JS systems whose scheme is a prop, would never get their own dark theme in kitvas.
