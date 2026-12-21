# kitvas: a theme as a proposal

Read by the compose, rework and craft skills on the fourth answer of `kit-lacks.md`. `KITVAS` is the command the calling skill names. The theme is the project's own work, written only in `.kitvas/additions/<kit-id>/`; the design system is never changed.

1. Run `KITVAS kit colors <id> --json`. When it lists no colours, say the system sets its colours from JavaScript and stop.
2. Choose a value for each colour from the system's own palette. Grounds take its darkest neutrals, in the order the light ones had. Text and lines take its light ones. The accent and the state colours take the step of their scale that keeps 4.5 to 1 for text and 3 to 1 for shapes. A knob or a mark that must stay light gets an `at` swap.
3. Show the person the list by role, old colour and new. Wait for the yes.
4. Write `tokens.<theme>.json` (`{}` will do) and `colors.<theme>.json`: `{"schemaVersion":1,"swaps":[{"color":"#ffffff","role":"ground","value":"#101820"}]}`, with `at` (one class) where a swap is for one component. Run `KITVAS kit check <id> --json`; it must list no issue.
5. Run `KITVAS kit colors <id> --theme <theme> --json`. Mend the low contrast and the unused swaps, at most two rounds.
6. Say what stayed in the old colour and which components draw images.
