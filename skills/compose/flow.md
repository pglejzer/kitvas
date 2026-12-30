# kitvas: a flow of screens

Read by compose (steps 2 and 10). `KITVAS` is as in the skill that sent you here.

## When

The person wants each screen as a draft of its own, or joins drafts that exist. Several pages of one site, shop or app are one draft: `pages.md`.

## The screens

Say the screens you will make, in order, one line each with its address ("Orders, `/orders`"; one item of a kind: `/orders/:id`; the first is `/`), and ask once whether to confirm or change the list. Then end your turn.

## Each screen

One draft per screen, by steps 2 to 9 of the skill. A control that leads to another screen of the flow gets a line in the brief (R-CONTROL-13). A link (a menu, breadcrumbs, a table row, a card): "Leads to <screen>, <state>, at <address>", and its `href` is that address, a changing part filled from the content (`/orders/1042`). A button: "Leads to <screen>, <state>", linked afterwards. An address never holds a draft's name. Ask no critic question per screen.

## Links

When every screen is built:

1. `KITVAS flow new <id> --name "<name>" --start <first-slug> --json` (the first screen gets the address `/`).
2. For each other screen, `KITVAS flow route <id> <address> <to-draft> [--state <id>] --json`, the address without its first slash (`orders/:id`): Git Bash on Windows rewrites an argument that starts with one.
3. For each button only, `KITVAS link <slug> <element> <to-draft> [--state <id>] --json`; the element id is in `v<N>/build/json/ids.json` of that screen's latest version.
4. `KITVAS flow check <id> --json`: link again what is `broken`. Each address under `missing` gets a route, or its `href` is corrected, or the report names it as a page that does not exist yet.

## Report

Give the player's address `/play/<first-slug>?flow=<id>` on the studio's origin beside each draft's address.

## Critic

Ask once for the flow, by `${CLAUDE_PLUGIN_ROOT}/skills/compose/critic.md`, section "A flow".

## After a new version

A draft that holds links: run `KITVAS link <slug> --list --json` after the new version is built and link again each link whose `problem` is `element`. Say in the report which link you could not place.
