# How far a rework goes

Read by the rework skill (step 4), before its one message. `KITVAS` is the same command as in that skill, and the steps named here are its steps.

## The questions

Look at the original first, as a visitor: `before/shots/` with its parts, or `before/images/`; only then read `before/problems.json`, so that the list does not write the verdict. Note for yourself what the page is for, what works, what reads as generated and what is broken.

The message of `keep.md` then asks four things, in this order: is anything on the list of what stays missing or not needed, and these three:

1. **How far may it go?** Offer all three. Each has two parts: what stays and what changes, then a line that starts with "On your page:" and says what this one would do to two or three parts of this very page, by their names ("the delivery table closes up, 'Add to basket' gets a contrast you can read"). A line that would fit another page is not written yet.
   - **Refresh:** the sections, their order and their build stay, and so do the colours and the typeface. Sizes, spacing, contrast, states and the phone get better.
   - **Rebuild,** the default: the logo, the colours, the typeface and the content stay. The layout is new: the person picks it from ten sketches of this page.
   - **New look:** the logo, the brand's colour and the content stay. The rest is new: the person picks it from ten sketches of this page. No look is there yet, so its line names the two or three parts whose look would change most, by name and never "everything", and what the person would still know as theirs.

   Under the three write "I would take" one of them, and why: the lightest one that settles what is wrong.
2. **What bothers you about this page, in your own words?**
3. **Do you have other ideas?** Say first what you think fits this page, in two or three lines and by its own parts: what should lead, how it is shown. A page they like, as a link or a picture, is an idea too. The message ends with what comes next: for a rebuild or a new look ten different sketches of the first screen, of which they pick one.

A request that says how far ("only tidy the spacing", "make it look like another product") has answered the first: name the scope you take and ask only the others. "Better" or "nicer" is no answer. No reply to the first means rebuild.

Write into the brief, under its title, `Scope: refresh`, `Scope: rebuild` or `Scope: new look`, and under it `Bothers:` with the person's own words; leave that line out when they gave none. Scopes do not mix: a refresh that finds the layout itself wrong says so and offers a rebuild, it never moves a section on the quiet.

## Refresh

No sketches: Lead, Form and Reference of the Idea say what the original has. After the reply, before the layout, tell the person what will be fixed: up to seven points, each a thing on the page, from their words, the shots and `before/problems.json`. With fewer than three points say that there is little to win, offer a rebuild and end your turn; otherwise go on.

The layout has the original's sections in the original's order, and each `Build:` says how the original builds it. Work from the lowest risk up, and stop when the points are settled:

1. what is broken, and accessibility;
2. hierarchy and type;
3. spacing, alignment and the phone;
4. stray values: one size, radius and shade for one role;
5. states;
6. motion that has a reason.

## Rebuild

Follow `${CLAUDE_PLUGIN_ROOT}/skills/compose/directions.md` from its "1. A page for each sketch", for every kind of screen. The picked sketch gives the first screen and its page the build, section by section; "The page's own look" gives the look, made before the sketches. Hold each first screen against the original's: the old one tidied up is a refresh, not a rebuild.

## New look

Follow `${CLAUDE_PLUGIN_ROOT}/skills/compose/looks.md` from its "1. The looks".

## The page's own look

A refresh and a rebuild wear the page's own colours and typeface. When the active kit has them (it was learned from this product), nothing is needed. Otherwise make a theme `own` by "2. Make the themes" of `looks.md`, with these changes:

- Its source is `before/look.json` (the colours with where they stand and how often, the families, the type of each tag) and the shots, not a look file. For a picture or a Figma frame read the colours by eye, and say so in the report.
- `motion` of `before/look.json` says how the page moves: the version keeps that through the kit's components, and what the kit lacks goes in the report.
- A token the page says nothing about takes the nearest value the page has, never one of the kit's.
- The typeface comes from npm by its name. A name a build tool made (`fontText`, `__Inter_a1b2c3`) is no name: say which typeface the shots show and ask in the message. When npm has no such package take the nearest in build and tell the person both names. A system typeface needs no file.
- A brand is chosen: a logo, a colour or a typeface of its own. A main colour from a framework's stock (the indigo, violet or blue of Tailwind or Bootstrap) or a typeface that is only the default is no brand: name it in the message and ask whether it stays. No answer keeps it.

The option `theme` holds `own` as the default, with its dark pair when the page has a dark scheme. The report says that the theme is this project's addition.
