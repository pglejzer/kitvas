# kitvas: a flow of screens

Read by compose (steps 2 and 10). `KITVAS` is as in the skill that sent you here.

## When

The description names several screens in order, or says "a flow".

## The screens

Say the screens you will make, in order, one line each, and ask once whether to confirm or change the list. Then end your turn.

## Each screen

One draft per screen, by steps 2 to 9 of the skill. In the brief, each control that leads to another screen of the flow gets the line "Leads to <screen>, <state>" (R-CONTROL-13). Ask no critic question per screen.

## Links

When every screen is built, for each such control run `KITVAS link <slug> <element> <to-draft> [--state <id>] --json`; the element id is in `v<N>/build/json/ids.json` of that screen's latest version. Then run `KITVAS flow new <id> --name "<name>" --start <first-slug> --json` and `KITVAS flow check <id> --json`; link again what it lists as broken.

## Report

Give the player's address `/play/<first-slug>?flow=<id>` on the studio's origin beside each draft's address.

## Critic

Ask once for the flow, by `${CLAUDE_PLUGIN_ROOT}/skills/compose/critic.md`, section "A flow".

## After a new version

A draft that holds links: run `KITVAS link <slug> --list --json` after the new version is built and link again each link whose `problem` is `element`. Say in the report which link you could not place.
