# 0163. A rework sees its original, keeps its pictures with a yes, and is judged against it

Date: 2026-12-21. Status: accepted. Changes ADR 0045 in part: the original's pictures may enter the draft, and a rework has one step compose only offers, the critic.

## Context

A rework passed every check and still looked worse than its original. The makers got the text and the list of what must stay, never the page. The original's pictures became grey boxes. Nobody compared the two looks: the checks measure rules, and the critic was offered at the end, without the original.

## Decision

- **The makers see the original.** A section's context holds `original`: the shots, the parts of a tall shot, and the saved pictures (`originalOf` in `src/checks/app/rework/original.ts`). The layout names the parts a section comes from on an `Original:` line. The check cuts each section of the version out of the page (`build/shots/sections/`), so its maker compares the two.
- **Pictures come in with a yes.** `rework new` lists the pictures the page shows (`inventory.pictures`). After the person says yes, `kitvas rework images <slug>` saves them into the version's `src/img/`, by the same rules as the studio's upload (`src/drafts/domain/images.ts`). An SVG is not saved: it may hold script.
- **The critic judges a rework, always.** It gets the original's shots beside the version's and says better, same or worse on six points. A "worse" goes to a fix round and is told to the person.

## Turned down

- **An agent of its own for the verdict.** It would repeat the critic's inputs and rules.
- **Fetching a picture from its address.** A second way to the network needs a guard of its own. The page is opened again through the guard of the capture, and the bytes are those of the page's own answers.
- **Matching the original's sections to the version's by code.** Text matching guesses wrong where a rework joins or splits sections. The agent that orders the page has looked at the original, so it names the parts.

## Consequences

- A rework costs one critic run more, on the session's model.
- With no browser there are no shots of the version: the critic does not run, and the report says that nobody compared the look.
- A picture the page did not load at 390 or 1280 px is not saved, and is listed as left.
