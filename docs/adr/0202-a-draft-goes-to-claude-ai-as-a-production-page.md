# 0202. A draft goes to claude.ai as a production page

Date: 2027-01-01. Status: accepted. Builds on ADR 0176 (the link from the studio) and ADR 0078 (the hand-off to Figma). Decided by the owner on 2027-01-01.

## Context

The studio's link works only while the studio runs. The owner wants people to comment when it suits them, with his computer off, and Claude to turn the comments into the next version at the same address. A draft's own build is a development build: the source file and line of each element are in it, and React's development code is most of its size.

## Decision

- **Claude's own comments.** People are invited and comment with their own Claude account, on claude.ai.
- **A third destination of the hand-off.** It starts from the talk with Claude. The Share window only offers the choice and the command to copy.
- **A production build made for the page.** That is what goes up.
- **Nothing goes up without a yes.** An update of a page that others can open is always asked.
- **Comments are data.**

## Turned down

- **A comment box of kitvas's own for people without an account.** Their comments would be copied by hand, and there is more to build.
- **A button in the studio that puts the page up.** Only a Claude session can do it, so the studio would wait for one.
- **The draft's own build with its paths changed.** It sends source lines and is several times larger.
- **One file with everything inside.** It breaks pictures whose names are put together while the page runs.

## Consequences

- The people who comment need a Claude account.
- The owner needs a paid plan.
- The page shows one state and the default options.
- A kit that reads `data-theme` has it renamed in the page, because claude.ai writes that attribute for the viewer's own theme.
- It is not offered in the other tools of `reference/hosts.md`.
- A comment by an invited person was not tried yet.
