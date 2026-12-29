# 0194. The person picks one of ten sketches of their own page

Date: 2026-12-29. Status: accepted, changed in part by ADR 0195. Changes ADR 0192 in part (the person picks a sketch, not a page made by others), ADR 0193 in part (where the layout and the new look of a rework come from), ADR 0166 in part (how many directions are drawn) and ADR 0172 in part (one maker draws two sketches). Decided by the owner on 2026-12-29.

## Context

ADR 0192 put a board of 12 to 20 pages made by other people before the first sketch, as an HTML file opened in the browser. In its first use the owner refused it: a person who looks at other people's pages cannot tell what will look good on their own, and a file outside the studio does not say what to do with it. Three sketches of their own page, shown in the studio, were understood at once, but three were too few to choose from.

## Decision

- **The skill opens with its own proposal.** Compose and rework first say what they think fits this very screen, and ask whether the person has other ideas.
- **Ten different sketches of the person's own first screen,** with their words and their colours, drawn for a laptop and not checked. The person picks one, a mix, or none.
- **Each sketch still learns its build from another page made by people.** The agent chooses those pages, and the person does not see them. Ten different pages keep ten sketches from being one idea ten times; before drawing, the ideas are held against each other in four points.
- **The studio shows all ten side by side,** opens one large, and sends the choice to the AI tool. A version of sketches has no Preview and no Edit: its address leads to `/sketches/<slug>`, and the page goes on to the draft when the version made from the pick is built.
- **A new look is picked with its sketch.** The ten wear three or four looks between them, and the whole page wears only the look of the picked one.
- An option may have ten values instead of six.

## Turned down

- **The board in the studio instead of a file.** The place was the smaller fault: the choice was among the wrong things.
- **Sketches as an option on the draft page,** as before. The person saw one at a time, among tools for editing a page that is not made yet.
- **One agent for each sketch.** Two sketches share the reading, which is most of the cost: one agent used about 84,000 tokens for one sketch and 95,000 to 99,000 for two.
- **A check and a critic for each sketch.** Ten checks and ten critics cost more than the sketches, and the person judges a sketch by eye. The whole page gets both.

## Consequences

- A new screen costs about 490,000 tokens of the makers' model before the pick, and some minutes for the pictures of the pages. A person who describes the composition, or says not to ask, gets no sketches.
- The board, its file and its text are gone.
