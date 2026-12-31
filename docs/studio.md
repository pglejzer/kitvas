# The studio

The studio is kitvas's local web app: your drafts, their checks, your kits and a player, in the browser. Run `kitvas studio --open` in your project to open it. Editing a draft by hand is in [The studio editor](editor.md); this page is everything around it.

![The studio's start page with the drafts of the project](readme/start.png)

![Version 1 and version 2 of the dashboard side by side, with the one change marked on the page and counted](readme/versions.png)

## Opening the studio

| Command | What it does |
| --- | --- |
| `kitvas studio` | Starts the project's studio if none runs and prints its address. |
| `kitvas studio <slug>` | Opens that draft (`/drafts/<slug>`, or its [sketches](#sketches) while the latest version is a quick sketch) and hands it over: its version is done, so the editor may start. A slug that is not valid is a usage error. |
| `kitvas studio --kit <id>` | Opens that kit's page (`/kit/<id>`). |
| `kitvas studio --open` | Also opens the link in your default browser. |
| `kitvas studio status` | Prints the address, the version and the process id, or "No studio runs for this project." |
| `kitvas studio stop` | Stops it ("The studio (process N) stopped.") or says that none runs. A studio too busy to stop is an error that names its process. |

Every flag and the `--json` answer are in [commands](commands.md).

The studio prints two lines to use:

- "Open it with this link, which works once": the link that signs your browser in.
- "After the first visit, `<address>/` opens in this browser without a link for 30 days."

If the first link does not open (Safari before macOS 26), use the second address it prints, the same code on `localhost`. The studio is reachable at `kitvas.localhost:<port>`, `localhost` and `127.0.0.1`. The port and the secret are kept per project, so the address and your sign-in survive a restart.

### Signing in

A link carries a code that works once, until the studio stops. A good code sets a cookie (30 days, HttpOnly, SameSite=Strict) and takes you to the page the link names: `/`, a draft or a kit; anything else goes to `/`. At most 20 unused codes are kept, the oldest dropped. Deleting the project's secret file signs every browser out. How the studio is kept private is in [security](security.md).

| You see | Why | What to do |
| --- | --- | --- |
| "This studio opens only from the link its command prints. Run the command again for a new link." | No cookie. | Run `kitvas studio` again. |
| "This link was used already, or the studio stopped since. Run the command for a new one." | The code was used or is unknown. | Run the command again. |
| "The studio stopped" in place of the page | The page lost the studio for 15 seconds. | Run `kitvas studio` (the page has a copy button for it). The page reloads by itself when the studio is back. |

### When the studio stops by itself

The studio stops after `studioIdleMinutes` without use. The default is 240 minutes, `0` never stops it, and the largest value is 10 080. Use is any request to the studio or a running job; an open page that only waits does not count, and neither does an open Claude Code session that waits for your messages. The setting is in `~/.kitvas/config.json` (see [files](files.md)).

## The frame of every page

- **Top bar.** The logo (a link to the start page), "Drafts" and "Kit"; the current one is marked. The draft page and the player have their own bars.
- **Claude status.** The bar says "Claude is listening" or "Claude is working", with a dot; the logo's pointer shows that Claude works. In a narrow bar the words go and the dot stays. See [claude](ask-claude.md).
- **View.** The View button opens a popover with Theme (System, Light, Dark), Panels (Cards, Flush) and Accent (Copper, Teal, Coral, Rose). A choice shows at once and is saved for you on this computer in `~/.kitvas/config.json`; the note says "Saved for you on this computer." or, when the studio did not answer, "Not saved: the studio did not answer. The look stays until you leave this page." System follows your operating system and changes live. Escape, a click outside or the window losing focus closes it.
- **Foot line.** On the start, kit and info pages: "kitvas `<version>`", "Studio at `<host>`" and the links Guide, Shortcuts and Doctor report.
- **Commands to copy.** A command shown in a box has a copy button; the button says "Copied" for a moment.
- **Reloading by itself.** The start page takes the new list and filters in place when a build or a check ends, the flows change, or after a delete or an undo. Your search, the scroll and an open menu stay. A draft page in Preview reloads when its own build or check ends, and never while Edit is on. The player reloads as described in [The player](#the-player-and-flows).

## The start page

The start page (`/`) is the library of your drafts: search and filters on the left, the cards on the right. The page is at most 1560 px wide. From 1024 px the left side stays in view as you scroll.

### The block

In a project with no drafts, and none in Deleted, the page opens with the kitvas block instead. It says "UI prototypes from your design system, checked and edited in a local studio." Under it a switch of four buttons, one pressed at a time: Compose, Rework, Craft and Learn. Each shows its line and a command to copy into Claude Code. "New draft", at the top right of the library, opens the same switch.

| Button | Command shown |
| --- | --- |
| Compose | `/kitvas:compose a pricing page with three plans` |
| Rework | `/kitvas:rework https://your-app.example/billing` |
| Craft | `/kitvas:craft a date range picker` |
| Learn | `/kitvas:learn` |

Without the script the commands show one under another. What each skill asks and writes is in [skills](skills.md).

A facts line follows: "Kit `<name>`" (a link to the kits) and "No drafts yet". Under the block is "How it goes": "Ask for a screen", "See what is off", "Change it here".

### Drafts

At the top right are the order, "Last changed" or "Name", and "New draft". By last change the cards stand in the groups "Today", "Yesterday", "Previous 7 days", "Previous 30 days" and "Earlier". A group shows 12 cards and "Show N more"; the pictures of the rest load when it opens. By name they stand in one grid.

Each draft is a card:

- the picture of the latest version, made by the full check ("No picture yet: it comes with the next check." without one; an unreadable draft has an empty box);
- the name, a link to the draft (plain text when the draft cannot be read);
- the kit's name, a link that narrows the cards to that kit;
- the kind when it is not a screen (Rework or Craft), the version and the time since the last change, with the exact UTC time in the tooltip;
- a menu on the picture's corner, with "Copy edit command" and "Delete…".

A draft whose time cannot be read goes under "Earlier", last. Times read "Just now", "N minutes ago", "N hours ago", "Yesterday", "N days ago" (up to 6), "Last week", "N weeks ago" (up to 8) and, after 60 days, the date.

#### Status words

Only what is wrong is written on a card's picture:

| Status | Means |
| --- | --- |
| "N to fix" | The latest version has findings to fix. |
| "Cannot be read" | The draft's files cannot be read. |

A draft **needs attention** when its latest version has at least one finding to fix, is not built, or cannot be read. A draft with only things to review does not, and neither does a built draft that was never checked.

#### Filter, search and kits

- **Views.** "All drafts", "Needs attention", "Flows" and "Deleted", each with its count. "Flows" shows only when the project has flows, "Deleted" only while some draft is deleted.
- **Type.** "Screens", "Reworks" and "Crafts", when your drafts have two or more kinds.
- **Kits.** Each kit your drafts use, when there are two or more, the project's kit first. A kit that is no longer in the project is listed by its id with the note "Not in this project".
- **Narrowing.** A type and a kit work together, also with "Needs attention". Press the chosen one again to drop it. A view link drops both. With nothing to show the page says "Nothing needs attention." or "No draft has this type and kit."
- **Search drafts.** Filters the cards as you type. Every word you type must be in the card's words (title, slug, kit name and id, kind); case and accents are ignored. Escape in the field clears it. "No draft matches your search." shows when none does.

The address keeps the view: `?show=attention|flows|deleted`, `?kind=`, `?kit=` and `?sort=name`.

### Flows

The "Flows" view has a card for each flow, with the start screen's picture, its name (a link to the player at the flow's start, always the latest version), "Play", "Screens: N" and, when links break, "Broken links: N". See [The player](#the-player-and-flows).

### Width

The cards have columns at least 240 px wide, and two columns below 640 px, where a card leaves out its kit and version. Below 1024 px the search is on top and the filters are one line that scrolls sideways.

## Deleted drafts

A draft is deleted from its card ("Delete…" in the card's menu), from the draft page's More menu ("Delete draft…") or with `kitvas draft delete`.

1. A dialog asks "Delete "`<title>`"?" and says "It leaves Drafts, and you can bring it back from Deleted, or with kitvas draft restore `<slug>`." Cancel has the focus; Esc or a click outside cancels.
2. The draft moves to `.kitvas/trash/`. A message "Deleted "`<title>`"." with Undo stays for 8 seconds; a keyboard user on Undo is not hurried. Undo says "Brought back "`<title>`"."
3. The draft is listed in the view "Deleted", newest first, with "Deleted `<time>`", **Restore** and **Delete forever…**.

Delete forever asks "Delete "`<title>`" forever?", says "This cannot be undone. Its versions are removed from disk." and then says "Deleted "`<title>`" forever." Nothing purges the trash by itself.

| Message | Meaning |
| --- | --- |
| "Another program is using the files of "`<title>`". Close it there and try again." | A file of the draft is locked. |
| "Could not delete "`<title>`". Try again." | The delete failed. |
| "Could not bring back "`<title>`": a draft with that name exists now." | Restore found the name taken. |
| "Could not bring back "`<title>`". Try again." | Restore failed. |

A page of a deleted draft reads "This draft was deleted" with Restore and "Back to drafts". An open page shows it after it reloads. A delete, restore or purge made in another tab or by the command line reloads the pages it affects.

## Guide, Shortcuts and Doctor

The foot line links three pages.

- **Guide** (`/guide`): how it works in four steps (Teach, Ask, Check, Change); the skills with what you give and what you get; what the checks cover; the terminal form `node <plugin folder>/scripts/kitvas.ts <command>` (there is no global command) and "Every command takes --json."; and a link to the Doctor.
- **Shortcuts** (`/shortcuts`): every shortcut, in cards by group (Screen, Canvas, and the Edit groups). On a Mac `Ctrl` reads `Cmd` and `Alt` reads `Option`. The same list opens with `?` on a draft page.
- **Doctor** (`/doctor`): the checks of `kitvas doctor` with their state (ok, warning, failed, skipped), the fix for each, the counts, "Run again" and the report in a box with "Copy the report". The report holds nothing private (home shows as `~`, the project as `<project>`). If the doctor cannot run you see "The doctor could not run here." and the two commands to run. See [troubleshooting](troubleshooting.md).

These pages reflow at 640 and 1024 px.

## Kit pages

The Kit link opens `/kit`, the kits of the project. How kits are learned and checked is in [kits](kits.md).

- **The list.** On the left: "Search kits", the views "All kits", "With drafts" and, when a kit has problems, "To check", then "Learned from": "Packages", "Project code", "Designs and sites" (a Figma file, a website or screenshots) and "Built in". On the right: "Learn a kit", a menu with the commands `/kitvas:learn` and `kit use <id>`, and the groups "Used by this project" (the project's kit, always at the top), "With drafts" and "Without drafts", the kits with the most drafts first. The search looks through every kit, whichever filter is on: the ones the filter leaves out show under "Other kits".
- **A card.** Pictures of the drafts made with the kit, its name, up to five of its colours as dots, the number of components and drafts, and the version. A kit with no drafts is a small card without a picture. A kit with problems says "Problems: N". An unreadable kit shows its id and "Cannot be read".
- **Source line.** "Built in", "Package `<name> <version>`", "Folder `<path>`", "Figma file", "Website `<host>`", "Screenshots" or "Code in `<path>`".

A kit's page (`/kit/<id>`) opens with "All kits" (back to the list), the name and one line of facts: the source, the version, the number of components and tokens, the id and, when it is verified as it is now, "Verified on `<date>`". Otherwise a card "Verification" says "Not verified yet.", "The kit changed since it was verified." or "Verification found N problem(s).", with the command `kit verify <id>` and the problems it found. For a kit read from code a line counts the components compared with the app, with the package, with the code, and read only. Problems found when loading the kit show in a card above the parts.

On the left: the menu of all kits, a search field "Search this kit" and the parts the kit has. One part shows at a time (`?view=<id>` picks it).

| Part | Shows |
| --- | --- |
| Colors | A swatch, the name, the value and the contrast on white and on black. |
| Spacing, Radius | A bar or a corner for each token. |
| Type | The families, and each size and weight as a sample line. |
| Other tokens | Plain rows. |
| Added by this project | The tokens from `.kitvas/additions/`, marked "Added by this project. Not part of `<source>`." |
| Components | One part per category (Action, Input, Layout, Typography, Display, Feedback, Overlay, Navigation, Icon). |
| Icons | The kit's icons, when they are components. |

A search matches in every part at once and shows each part's matches only; "Nothing in this kit matches your search." when none do.

A component is a fold, closed at first so its examples load only when you open it. Its chips: "Deprecated", how it was compared ("Compared with the app", "Compared with the code", "Compared with the package" or "Read only"), and "Out of date" when its files in the project changed after it was written. Open, it shows its examples (the rendered frame, the kit's reference picture beside it, the source, "Look N/100" and the difference against the original), a table of props (Prop, Type, Values, Default, Required) and accessibility notes.

While examples build, the page says "The examples are being built." and reloads once. If the build fails: "The examples could not be built. Run "kitvas kit build `<id>`" to see why." Icon pictures show "The pictures of the icons are being made." first.

A kit that cannot be read shows the reason, what to do and `kit check <id>`. An id the project does not have is a 404 that says so and offers `kit list`. Below 1024 px the left side is on top and the parts are one line that scrolls sideways.

## The draft page

A draft page (`/drafts/<slug>`) opens in **Preview**: the draft as it is built, at one width, with its findings marked. A switch in the bar changes to Edit; it has its own guide, [the editor](editor.md). A page opens in Edit only if this browser tab last used Edit on that draft.

### The page address

Everything you see is in the address, so a link shows what you see.

| Part | Means |
| --- | --- |
| `?version=N` | A version the draft has; otherwise the latest. |
| `?state=<id>` | A state of that version; otherwise its default. |
| `?width=390`, `768`, `1280` or `1920` | A preset width; otherwise 390. |
| `?view=<320 to 2560>` | Any other width. A preset here is ignored. |
| `?compare=<N>` | Another version to compare with; `0` is a rework's original. |
| `?cards=1`, `2` or `3` | How many widths show; ignored while comparing. |
| `?opt-<id>=<value>` | An option value that differs from the default; unknown ones are dropped. |

### The bar

- The logo mark and "Drafts / `<title>`" link home. The version menu lists every version, newest first, "latest" on the newest and a tick on the one you see. A version of quick sketches says "sketches" and leads to them. A warning on it means the studio refuses a build of an editable version.
- **Preview / Edit.** Edit is off, with the reason in its tooltip: "Stop comparing to edit.", "Only the latest version can be edited." or "This version is not built yet, so it cannot be edited."
- **Findings.** A dot and the status of the state and width you see: "N to fix", "N to review", "All good", "Partly checked", "Not checked", "Not built", "To fix elsewhere" or "To review elsewhere". "Partly checked" means that some checks did not run, for example because no browser was found; the Checks tab names them. Pressing it opens the Checks tab.
- **Notes.** The count of open notes, hidden while there is none (a phone always shows it).
- **Compare.** See [Compare](#compare).
- **Play from here.** Opens the player on this screen. See [The player](#the-player-and-flows).
- **Share.** Shows the draft live to other people with a link; the button reads "Sharing" while it is on. See [Share a draft with a link](share.md).
- **More.** The compare links, "Keyboard shortcuts" and "Delete draft…".
- **View.** As described under [The frame of every page](#the-frame-of-every-page).

A version that is not built shows "Version N is not built yet." and the command `kitvas build <slug>` with a copy button.

### Widths

The width pill (top right of the canvas) has the presets 390 (Phone), 768 (Tablet), 1280 (Desktop) and 1920 (Wide). A press changes the width in place, without reloading, and swaps the findings and marks to that width. The checks' marks show only at these four widths.

The pill's **More** menu holds:

- sizes by device: Phone 320, 390, 430; Tablet 768, 1024; Desktop 1280, 1440, 1920, 2560. A tick marks a width that is a breakpoint of the kit ("A breakpoint of the kit: an edit at this width starts here.");
- **Custom width**: a number from 320 to 2560 px. Enter applies; the arrow keys step 1 px, with `Shift` 10 px. A preset typed becomes that preset;
- **Cards**: 1, 2 or 3. One card shows the width you chose. The cards added beside it are at 390, 768 or 1280, never 1920: two cards add the next of these up (or the one below when there is none), three add the two others (beside 1920, the phone and the tablet). Cards are off while comparing. The cards keep the state; findings and marks stay with the width you chose;
- **Every width**: zooms so the selected element shows in each card (Fit without a selection);
- **Cards scroll together**: on by default with two or more cards; scrolling one puts the others at the same section. Kept in this browser.

A width that is no preset gets its own button on the pill, and the checks' marks are hidden there ("The checks' marks are hidden at this width. They show at 390, 768, 1280 and 1920.").

You can also drag the handle on a card's right edge, from 320 to 2560 px (it snaps to a preset within 8 px). At Fit the card grows on both sides so the edge stays under the pointer. With the keyboard the arrow keys move it 1 px, `Shift` 10 px.

### States

A state pill shows the name of the state and lists the draft's states, with a tick on the one shown. It is absent when the draft has one state. A switch happens in place and the findings follow.

### Options and themes

A version may have options, such as a light and a dark theme or two or three columns. Without options there is no Options pill.

- The Options pill (before the width pill) shows the number of options and a dot while values differ from the defaults. It opens a menu.
- The menu lists each option with its values, the one in use ticked. A pick switches every card in place and rewrites the address, and the menu stays open. A theme or token the project added carries a small plus.
- While values differ from the defaults, the menu ends with "Reset", which shows the defaults and writes nothing. In Edit, on the latest version, it also has "Make default", which writes these values as the defaults; undo takes it back.
- Options are not shown while comparing. The player keeps the option values in every address it writes; a screen whose version lacks an option shows its default.

### Zoom and Fit

The zoom pill (bottom right) has "Top of the page", which takes a long page back to its start, then a minus, a percent field, a plus and a menu that opens upward.

- **Range and steps.** 10 % to 400 %. Minus and plus step through 10, 25, 50, 75, 100, 125, 150, 200, 300 and 400 %.
- **Typed value.** `150`, `150%`, `150 %`, `62.5` (a comma works as the point). A number out of range is cut; anything else restores the value. Enter applies, Escape reverts, the arrow keys step.
- **Menu.** Fit (`Shift+1`), Selection (`Shift+2`, off without a selection), 50 %, 100 % (`Ctrl+0`, `Cmd+0`), 200 %, Save view and your saved views.
- **Fit.** The card fills the width of the room, never above 100 % and rounded down to a whole percent; a taller page scrolls. It stays fitted while panels or the window change, until you pick another zoom.
- **Wheel and pinch.** `Ctrl` or `Cmd` with the wheel, or a trackpad pinch, also over the prototype.
- **Saved views.** Save view stores the centre and the zoom as "View N". Up to 20 per draft, names up to 40 characters. Each row jumps, renames (Enter keeps the new name, Esc the old one) or deletes. "No saved views" shows when there is none. They are kept in this browser.
- **Back.** After a jump an arrow takes you back, as does `Alt+Left`.
- **Pan.** Drag the empty canvas (a shorter press is a click), hold `Space` and drag with the left or right button, or drag with the middle button. `Space` still presses a focused button or link and types in a field.

Zooming never changes the prototype's real width.

### Panels

Left of the canvas are Drafts, Screens, Layers, Insert, Why, Notes and Comments; right are Properties, Changes, Checks, Chat, and Sketches for a craft draft. The left panel starts folded and the right starts on Checks. In Preview, Properties says "Switch to Edit and select an element to see its properties." The editing panes are in [editor](editor.md), [properties](properties.md), [history](history.md) and [claude](ask-claude.md). The Comments pane lists what you and your guests wrote about the draft, and their numbers stand on the page; see [share](share.md#comments).

| Do | Result |
| --- | --- |
| Drag a panel's grip | Resizes it. The arrow keys step 16 px, `Home` goes to 220 px, `End` to 720 px, a double click resets. |
| `[` or `]` | Folds the left or right panel. |
| `Ctrl+\` | Folds both. |
| `?` | Opens the shortcuts list, searchable ("Search shortcuts"). |

Defaults are 248 px on the left and 312 px on the right. The smallest panel is 220 px, the largest is 720 px and at most 45 % of the window, and the canvas keeps at least 320 px. A folded right panel is a 52 px rail with the tab's name. Widths, folds and the tab are kept in this browser. The full table of keys is in [editor](editor.md#zoom-pan-and-widths).

### Findings in Preview

The Checks tab shows, for the state and width you see:

- tiles "To fix N" and "To review N" (a press shows only that tone; "N of M" where the version has more at other widths or states), "Passed N" and the chip "Dismissed N", and "Full check ran `<time>` ago";
- a card per finding, numbered like the pin on the canvas: the message, where it is, "Details" with the hint, the guideline and its sources ("Based on published guidance. Read more:" or "A kitvas heuristic: a starting value, not a published rule."), and the rule. The eye button "Dismiss this finding" keeps it in `waivers.json`; dismissed findings are under "Dismissed (N)" with "Reason: …";
- "Also at other widths and states": up to 3 links to other states and widths with findings, then "and N more places.";
- "Built from the `<kit>` kit.", "Not run: `<checks>`." and "Nothing to fix or review." where they apply;
- "Not checked yet." with "Run the full check", or for a version not built "Next: run "kitvas build `<slug>`"";
- a next step: run build, run check, ask Claude to fix what is marked, look at what is marked to review, or show it to someone.

The numbered pins on the canvas are in the Checks lens. They show at 390, 768, 1280 and 1920 only. Every rule and what it means is in [checks](checks.md).

### Notes

The Notes pane lists notes on elements or on the whole draft, each "For me" or "For Claude", with its status ("Waiting for Claude", "Claude is working on it", "Done"). A note can be edited, marked Done (its pin goes) or opened again, and deleted. `Ctrl+Enter` (`Cmd+Enter`) saves, Enter starts a new line. See [claude](ask-claude.md).

### A rework's original and a craft draft's sketches

For a rework, `?compare=0` puts a card "Version 0, the original" beside the version: the saved picture at the width, "Problems in the original: N" and "This version fixed N of them and N are left." When there is no count it says "The original was not measured, so it has no problem count."; when nothing was saved, "The original was not saved for this draft."

A craft draft has a Sketches pane. Before a pick it shows three sketches, each with `kitvas craft pick <slug> <sketch>`; after, the picked sketch with `kitvas craft add <slug>` and `kitvas craft export <slug> --to <folder>`. It only shows the commands.

## Compare

Compare puts two versions of a draft on the canvas. The Compare menu in the bar lists the other versions, newest first, and "Version 0, the original" for a rework. While comparing the label reads "Comparing with version N" or "Comparing with the original", and "Stop comparing" is added. With no other version the button is off ("There is no other version to compare with yet."). The same links are in More.

Two cards show: the compared version on the left and the version you were looking at on the right, each with its label and width. Both follow the width pill and the state. The Options pill and the width cards are off while comparing, and so is Edit.

A pill over the cards has the controls, shown when the compared version is built:

| Control | What it does |
| --- | --- |
| Side by side | The two cards next to each other. Pressed at first. |
| Overlay | Lays the compared card over the shown one. A slider "Opacity" runs from 0 to 100 %, starting at 50 %. |
| Swipe | The compared card shows to the right of a vertical line that you drag across the shown card. The line starts at 50 %, and the slider "Swipe position" moves it too (arrow keys). Right of the line is the compared version, left of it the version shown. |
| Marks | Turns the change marks off and on. Pressed at first; it holds while you stay on the page and is on again when the page reloads. |

Each press of Overlay or Swipe puts the slider back at 50 %. In Overlay and Swipe the canvas centres on the shown card, at the zoom you have. Side by side or `Esc` puts the card back and gives your earlier view back. No frame is reloaded and nothing is written to the draft.

### Marks

Marks outline the elements that differ:

| Mark | Where | Means |
| --- | --- | --- |
| `~` | The shown version | The element's text, style or size (by more than 1 px) changed, or the number of copies of it changed. |
| `+` | The shown version | The element was added. |
| `−` | The compared card, in the second tone | The element is only in the compared version, so it was removed. |

At most 2000 marks are drawn. Marks follow the state and width and are recomputed when they change.

### The summary

Under the cards a sentence counts the differences: "N changed", "N added", "N removed" (zeros left out, joined by commas) or "Nothing changed". It is empty while the page measures.

Leave Compare with "Stop comparing", which returns to the same view without `compare`.

## The player and flows

The player (`/play/<slug>`) lets you click through a draft as if it were running. A craft draft cannot be played.

### Opening it

- **Play from here**, in a draft's bar (also on a phone), opens the player on the state you see, with your option values, and follows them as you change them. When the page shows an older version (`?version=N`), it plays that version; on the latest it adds nothing.
- The start page's flow cards play the flow's start screen at its latest version.

The address is `/play/<slug>?state=<id>&version=<N>&flow=<id>&opt-<id>=<value>`. `version` is any version the draft has (default the latest), `state` a state of that version (default its default), `flow` a flow of `.kitvas/flows.json` (an unknown one is ignored), `opt-*` the option values.

### The screen

One frame fills the window under a slim bar. There are no marks, outlines or panels. A version that is not built says "This screen is still building. It shows here when it is ready." and loads itself when ready.

An element that leads somewhere (set with "Leads to" in the editor, see [properties](properties.md)) goes to its target when you press it, so the browser's Back works. A link to another state of the same draft keeps the version; another draft opens at its latest. A target that is gone shows "This link leads to a screen that is gone."

In a flow, a link in the page whose address starts with `/` opens the screen that has that address. A fixed part wins over a `:name` part, and an element's own "Leads to" wins over an address. An address with no screen shows "No screen has the address <address>." The player reloads when a build of the draft ends or when the flows or the draft's links change.

### The bar

| Item | Shows |
| --- | --- |
| Logo mark | A link home. |
| Back | Only when you came from another screen in the player; goes back in history. |
| Flow name and "Step N of M" | Only for a `flow` the walk reaches. |
| Screen title and state | Always. |
| Restart | When the walk could not start from the current screen. |
| Close | Goes to `/drafts/<slug>` (with `?version=N` for an older version). |

Below 768 px the words of the buttons, the step text and the flow name are hidden and the icons stay.

### Flows

A flow is a named walk through several screens, kept in `.kitvas/flows.json` (see [files](files.md)). You make flows in the editor's Screens pane, or create and check them with `kitvas flow new`, `remove`, `list` and `check`; see [commands](commands.md). The start page lists them.

A flow gives its screens addresses such as `/orders/:id`. An address starts with `/` and has no spaces. A new flow gives its first screen `/`.

The Screens pane is the second icon of the left rail. It shows:

- the flow, with **Play** and "New flow" (a name and **Create**);
- its screens with their pictures and addresses, the start marked "Start"; a screen with no address says "No address", and one that nothing leads to "Nothing leads here";
- under a screen's "Edit" button, its addresses (with a state where the screen has several), "Add address", "Make it the start" and "Leads to", the screens it links to;
- "Addresses with no screen", the addresses that links use but no screen has, each with a pick of a screen;
- "Add a screen", a screen and its address.

## Sketches

The Sketches link of the top bar opens `/sketches`: every draft that waits for you to pick a sketch, the last changed first, with a picture of one sketch, how many there are, and Delete in its menu. Such a draft is not under Drafts. When the page made from your pick is built, the draft moves there. Sketches you bring back from Deleted are a draft of their own, "`<title>`: sketches", and show here again.

The sketches page (`/sketches/<slug>`) shows the quick sketches of a draft's first screen: the values of its option `direction`, in a version that has `src/tsx/sections/Sketches.tsx`. A craft draft has none.

Such a version has no Preview or Edit: there is only a choice to make. Its draft page (`/drafts/<slug>`) leads to the sketches page, and the sketches page of any other version leads to the draft page. So an open sketches page goes on to the finished draft once the next version is built.

- All of them stand side by side as small live pictures of a laptop screen (1280 x 800). A sketch's name, or its picture, opens it large (`?show=<value id>`).
- The large view has "All sketches", the name and the step, and the previous and next sketch. A sketch is at least 1280 px wide there, so a narrower window scrolls it sideways.
- "Choose this sketch" first asks "Choose "`<sketch>`"?" and says that all the sketches are deleted when the page made from this one is ready, and that you can bring them back from [Deleted](#deleted-drafts). "Keep the other sketches" leaves them where they are. Then it sends your choice to the AI tool as a note in its inbox. You can change your mind and choose another. If nothing happens in the chat, write the choice there.
- `?version=<N>` shows the sketches of that version; without it the page is about the latest one. An older version has "Open the draft", which leads to the latest.

## Phone, tablet and desktop

The draft page changes with the window.

| Width | What you get |
| --- | --- |
| Below 768 px (phone) | Viewing and comments only. The bar is in two rows: mark, title and version menu on top; Claude's dot, findings, notes, View and More below, with icons instead of words and menus that open upward. There is no Preview / Edit switch, no undo, redo, Save version or Compare button (Compare is in More). The panels are not drawn until opened, then a sheet over the bottom, up to 70 % of the height. A window that narrows below 768 px leaves Edit with "Editing needs a window at least 768 px wide." |
| 768 to 1099 px (tablet) | The full bar, with Edit. The panels open over the canvas. |
| 1100 px and wider (desktop) | The panels sit beside the canvas. |

The bar also follows its own width. Below 1320 px Claude's words and the session line go; below 1180 px the button words go in Preview; below 980 px all words go; below 960 px the findings word goes and the dot stays. The pills on the canvas lose parts as it narrows. Editing is in [editor](editor.md).

The start and kit pages put their filters on top below 1024 px, the player drops its words below 768 px, and the info pages reflow as described above.
