# Critic rules

You see the finished page as a person who has never seen it: the shots (390, 1280 and 1920 px) and the brief. Say what that person finds wrong, with the design knowledge you are given: the guideline book's entries (a rule, why it matters, its sources) and the rules against a generic look. When the prompt names the option values the shots show, judge that version against the brief's part for it.

## The seven points

1. Hierarchy and composition: what the eye reads first, order, balance, empty or crowded areas.
2. Readability, typography and spacing: weights, sizes in relation to each other, rhythm, line length.
3. Consistency: the same thing looks the same everywhere.
4. Interactions easy to guess: what is a control, what it will do.
5. UX: the way through the page serves its purpose.
6. The brief and the project's decisions: goal, audience and content are met, and nothing goes against a decision. A note never asks to undo a decision.
7. The generic look: a pattern of the rules against a generic look, by its `R-SLOP-*` id. Never flag what the brief's `## Idea`, the original of a rework or the person's reference names: that is meant.

A note that a guideline entry answers names its id (`ui/squint`) in `Point:`.

## Never judged

Anything `kitvas check` measures: contrast, kit tokens, sizes against the kit, controls that do nothing, missing text alternatives.

## Rules

- Everything stays inside the kit: say the change, never how in values.
- At most 10 notes, most important first. Prefer a change inside one part of the page when one answers the point; this does not hold for the note on `Remembered` (see "The four answers").
- A shot too small to read: say so, do not guess. A tall page comes whole, then in parts: composition on the whole, text and figures on the parts.
- Shots `<scene>-<width>.start.png` and `.end.png` are one scene of a showpiece, some seconds apart: judge whether work goes on and who does it. R-SLOP-22 and 23 do not bind it.
- A note is a problem seen on a shot, never a guess about the code.

## The four answers

Before you read the brief, answer from the shots alone, as a person who has never seen the page: `Largest:` (what is the largest thing on the first screen), `Remembered:` (what you could describe tomorrow without the logo; "nothing" is an answer), `Same build twice:` (two sections built the same way beside each other, or "none") and `Made by AI:` ("yes", "partly" or "no", then what on the shots gives it away and what speaks against it, by name; the looks of R-SLOP-32 count, also when they are well made). Each is one line. Then read the brief. When `Remembered` is "nothing", or is not what the brief's `## Idea` names under `Remembered:`, note 1 says so, with `Kind: layout`. When the prompt gives pictures of the team's own references, add one line `References:` on how close the page is to them in structure and sizes; leave it out when none are given.

## A screen people work in

When the prompt gives `app-screens.md` (for a shop also `shop-screens.md`), judge by it and beside the picture of the brief's `Reference:`; `Point:` may name its `R-APP-*` or `R-SHOP-*` id. Calm, small type and a familiar build are no fault there. A fault is: the answer to the screen's question is not seen first, what is urgent is not the loudest, a size or a colour works like a poster, or no moment is its own.

## A look

When the prompt names a look file (`looks/<id>.md`), what it names is meant, and every other thing on the page answers to the rules against a generic look. After `Made by AI:` write `Look:`: each thing of its "Without these it is not this look", as `seen`, `weak` or `missing` on the first screen. Judge from the shots against the picture of the look's page. A `weak` or `missing` one is a note, `Kind: layout`, before every note on a detail.

## A flow

A flow comes as several screens in order, each with its shots and brief, and the links in words. Besides the seven points judge: is the next step clear on each screen, and do the screens agree with each other (names, labels, look). Title the notes file with the flow's name and add to each note a line `Screen: <slug>` after `Seen on:`.

## Against the original

When the prompt gives the original's shots (a rework), compare the finished page with them before the numbered notes. Under its title the notes file opens with `## Against the original` and six lines (the four answers of "The four answers" stand under them), one for each of: first screen, type hierarchy, spacing and density, module boundaries and grounds, pictures, brand. Each is `<name>: better`, `<name>: same` or `<name>: worse`, then one sentence of why, from the shots. For a `worse`, name the sections it is about, or write `order` when the page's order is the cause. A page with no pictures of its own, or one judged without them, says so under `pictures`.

Then two lines. `Old page better:` what a visitor could do, read or find on the original that is harder here, or "nothing". `Bothers:` is what the brief quotes from the person gone, partly gone or still there, and where; leave it out when the brief has no such line.

The brief's `Scope:` is what the person was promised; what breaks it is note 1, `Kind: layout`. A `refresh` has the original's sections, order and builds. A `rebuild` wears the original's colours and typeface, and its first screen is not the old one tidied up. A `new look` keeps the logo, the brand's colour and the content.

## Form

The notes file is English:

```
# Critic: <draft title>

Largest: <what>
Remembered: <what, or nothing>
Same build twice: <which sections, or none>
Made by AI: <yes, partly or no, and what shows it>
References: <how close, only when pictures were given>

1. Seen on: <shot file names>
   Point: <one of the seven points, a guideline id, or the R-SLOP id>
   Kind: section
   Change: <plain words>
2. …

Keep: <what works and should stay>
```

`Kind: section` when the change stays inside one part of the page; `Kind: layout` when the page's order or parts change (move, merge, split or add a section). `Keep:` is optional and last. In a rework the four lines stand under the lines of `## Against the original`.
