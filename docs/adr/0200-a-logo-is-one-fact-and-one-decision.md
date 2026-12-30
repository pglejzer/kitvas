# 0200. A logo is one fact and one decision, drawn by the agent that sees it

Date: 2026-12-30. Status: accepted. Changes `0155-a-logo-has-the-look-the-person-chooses.md` in part (who draws a logo's rough shapes and sketches, and how many). Decided by the owner on 2026-12-30.

## Context

The owner made a logo of his own with craft. Two rounds gave 24 rough shapes, and none reached the board as the sketcher drew it: the main agent redrew the marks it kept. The first round rested on a meaning of the name that the skill had guessed. Version 3 differed from version 2 in gaps and symmetry only, and the owner saw no difference. The checks found nothing wrong with any of it. The rules said how not to spoil a mark and nothing about what gives it a character, so the marks were tidy pictograms made of blocks.

Research on how logos are made (designers' own accounts, over 200 marks looked at, studies) agrees on three points: facts about the owner come before any drawing; a mark is a word, a letter, a form or a thing, not always a thing; and a strong one makes a single decision that the whole drawing obeys. On language models that draw, planning before the first coordinate helps, and looking and correcting without comparing can make a drawing worse.

## Decision

- **Facts are asked first.** For a logo craft asks what is true of its owner and of nobody else in the trade, and what the mark must not be taken for. They stand in the brief's `Facts`; what nobody said is "not known". It also asks which known logos have the character the person wants, and asks again after a round they turn down whole: a first trial went on with letters for a round because nobody had asked, and the answer gave the mark the owner took.
- **An idea is a fact, a kind and a decision.** The kind is a word, a letter, a form or a thing. The decision is one sentence written before anything is drawn.
- **The main agent draws a logo.** It looks at the sheet after each round, puts a redraw beside the old shape and keeps the better one. A round that changed only gaps, radii or symmetry sends it back to the ideas.
- **A new version shows something new.** What only tidies the mark goes into the version at hand.
- **An icon stays with the sketcher**, in the kit's look, from six rough shapes.

## Turned down

- **Better rules for the sketcher, which draws blind.** The rules it had were kept, and the marks were still redrawn by the agent that looked.
- **A bigger model for the sketcher.** It would still not see what it draws. ADR 0155 turned it down too.
- **A check that scores a logo.** Studies found no tested way to judge a mark before it is used, and vision models judge shape poorly. The person is asked what the mark looks like to them.

## Consequences

- A logo uses more of the main model's tokens and no start of the sketcher.
- Craft asks up to six short questions for a logo, in one message.
- Without a browser the main agent does not see its drawing either, and says so.
- The board shows a logo with its name; the mark alone in an avatar and in a tab, and their export, are not made yet.
