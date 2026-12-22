# The Properties pane

The Properties pane is where you change the selected element's props, text and styles in Edit. Selecting, shortcuts, structure, Insert, Layers and the canvas are in [Editor](editor.md); saving and undo are in [History](history.md).

The pane shows only in Edit. With nothing selected it says "Select an element to edit it." While it reads the element it says "Reading the element...". With more than 20 elements selected it says "{count} elements" and "Too many elements for one change. Select fewer."

From top to bottom the pane holds: the header, the context row, the notes, the groups, and the source strip.

## Header and several elements

The header shows the component's name with the kit's icon and the chip "<kit> component", or the tag for a plain element.

When you select several elements the header says "{count} elements" and "Only the rows they share. A change goes to each of them." A side they do not share says "The selected elements do not share this side." A row whose values differ shows "Mixed".

The info mark in the header holds notes about the whole element:

- A Tailwind draft: "This draft styles with utility classes. A change writes one, such as md:hover:p-6."
- An element that passes on more props with a spread: "This element passes on more props with a spread. A prop it sets there cannot be edited here."

An element drawn more than once, with no list note already above, gets "This element is in a list. A change applies to every item."

## Context row: where an edit goes

The row under the header decides where a change is written.

| Control | What it does |
| --- | --- |
| Edits apply to | "All widths" or "{width} and up". The card you last clicked in sets it: the largest kit breakpoint at or below that card's width. A thing on the board edits every width. Click an element in a wider card to edit from that width up. |
| State bar | Default, Hover, Focus, Active. It forces the state on the selected elements in every card and sends your edits to it. It is only a preview and ends with another selection or when you leave Edit. Written as `&:hover`, `&:focus-visible`, `&:active`, or a `hover:` utility in a Tailwind draft. |
| Option target | "All options", or "Only {Option}: {Value}" for each shown value that is not its option's default. It is off, with the hint "Switch an option in the Options menu to edit one value alone.", when every value is a default. See [Options and themes](studio.md#options-and-themes). |
| List scope | "All {count} items" or "This item" (and "Item n"). With no copy chosen it says "Click one item on the canvas first." |

## Where a row's value comes from

Each row says where its value lives:

- "Set here", "From all widths", "From {width} up", "Kit default", "From Default" (the Default state)
- "from prop {prop}", "from utility class"
- "from .{class} in the section styles", "from .{class}, all {count} items"
- "from {shorthand} of .{class}", "Set here, in {shorthand}"
- "kit default; a change adds CSS"
- "{source} · Only {Option}: {Value}", "From all options"

When the code holds nothing, a row shows "computed {value}": the value the page computes.

A row can offer these actions, depending on where the value lives:

| Action | When |
| --- | --- |
| Remove for this width | The value is set for this width. |
| Remove for this state | The value is set for this state. |
| Apply to all widths | The value is set for one width. |
| Remove for this option | The value is set for one option's value. |
| Apply to all options | The value is set for one option's value. |
| Reset | Uses the default: "Remove {name} and use the default" for a prop, and a reset for a style row. |

A change that did not alter the element shows "This change had no visible effect." If the change could not be saved: "The change could not be saved. Try again."

## Suggestion

When a plain element looks like a kit component, the pane says "This looks like <Component> from the kit" with Replace. It works on one element only.

## Groups

The groups come in this order: Component props, Text, Layout, Radius, Spacing, Size, Typography, Background, Border, Accessibility. Each group folds, and the folds are kept in this browser. Accessibility and the "All layout properties" fold start folded.

| Group | What it holds |
| --- | --- |
| Component props ("{Name} props"; "Attributes" for a plain element) | The kit component's props (variant, size, gap and the rest), each as a select or a switch. A value computed in code says "Set in code: {source}". |
| Text | One text field, "Change text". It refuses empty text, line breaks and the characters `{ } < >`. |
| Layout | Direction (Row, Column), Align, Justify (Start, Centre, End, Stretch, Between), Wrap (a switch) and Gap. The fold "All layout properties" holds display, flex-direction, flex-wrap, justify-content, align-items, align-self, text-align and gap as raw rows. |
| Radius | `border-radius`. |
| Spacing | The box model, below. |
| Size | width, height, min-width, min-height. `auto` is allowed for width and height only. |
| Typography | font-size, font-weight, line-height, color. |
| Background | background-color (swatches), background-image, background-size. |
| Border | border-color, border-width, border-style, outline-color, outline-width, outline-style. |
| Accessibility | A folded card, [below](#accessibility-card). |

Background-image lists the files of the version's `src/img`. With none it says "No images in src/img. Add a file there to pick it."

### Spacing and the box model

The Spacing group draws margin around padding around the element's size ("{w} × {h}"). Each side has a button showing its computed value. Pick a side and its row appears under the box.

"Sides a change sets" decides how many sides one change writes:

| Choice | Writes |
| --- | --- |
| One side | The picked side. |
| Pair | The two sides of that axis, as `-block` or `-inline`. |
| All four | All four sides. |

The rows are margin, margin-block, margin-inline, margin-top/right/bottom/left, and the same set for padding. Only a margin may be negative.

### Typography limits

| Row | Value |
| --- | --- |
| font-weight | A number from 1 to 1000, step 100, starting at 400. |
| line-height | A number or a length, at least 0, step 0.1. It also takes `none` (no unit). |

## Controls in a row

### Token select

A list headed "Choose...". The raw value comes first when the source holds one, then the kit's tokens in groups, then "Custom...". A search field narrows it; with no hit it says "Nothing matches."

- A token whose live check would fail shows a warning ("low contrast", "target under 24 px").
- A theme or token that this project added carries a small plus: "Added by this project. Not part of {source}."
- Pointing at a token previews it in the cards, and leaving takes it back. A row covered by a prop never previews: a pick there asks Claude.

On a token field the arrow keys Up and Down step along the kit's scale, and Shift takes three steps. A held key keeps going without waiting for the build.

### Stepper

For border-radius, border-width, outline-width, width, height, min-width and min-height, when the kit has its own scale of 2 to 6 tokens, the row is a group of stops labelled `name · px` (a pill by name alone). Left, Right, Up, Down, Home and End move between stops and take one. Pointing at a stop previews it on the canvas. The title shows the CSS value or the live-check warning. With any other scale the row is the typed field.

### Swatches

A colour property shows the kit's colour swatches (titled "Kit colours for {property}") when the kit has colour tokens. "Custom..." sits behind them.

### Scrub

Drag a number row's label left or right. Each 8 px of pointer is one step along the kit's scale, and right is up. With Shift, 1 px is 1 unit: a raw value off the kit, never under the property's minimum. The value shows on the label and is written once, when you let go. Esc cancels.

### Keyword rows

Words, icons or a switch (Wrap). An icon alone carries its name as a tooltip. When the code holds a value the row cannot show, it says "In the code: {value}. Pick a word to replace it."

### Custom colour

"Custom..." on a colour opens a panel with:

- a saturation and brightness square, a hue slider and an opacity slider (on the sliders' arrow keys Shift moves 10);
- an eyedropper, only where the browser has one;
- a text field taking `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `hsl()`, and an opacity percent field;
- a contrast warning;
- the line "Off kit · nearest {token}" with "Use {token}".

The canvas shows the colour live while you drag or step with keys. It is written once, on release, Enter or blur. Esc puts the old value back and writes nothing. The panel also closes on a token pick, on pressing Custom again, on a change of selection, on a press outside and when the window loses focus.

An invalid text says: "Not a colour. Use #rgb, #rrggbb, rgb() or hsl(). Nothing was written."

### Custom length

"Custom..." on a length opens a number field with a unit: px, rem or %, and `auto` for width and height. The arrow keys step by 1, and Shift by 10. The least is 0, except for a margin.

| Message | When |
| --- | --- |
| "Not a number. Nothing was written." | The text is not a number. |
| "Least is {limit}..." | Below the least. |
| "Most is {limit}..." | Above the most. |

### Off kit

A typed value is marked "Off kit" with "This value is not a kit token." "Use {token}" ("Write the kit token {token} ({value}) instead") writes the nearest token. The mark also shows in the code and in the Changes pane.

### Tailwind drafts

Style rows write a utility class, for example `md:hover:p-6`. Handles on the canvas do not: "Handles cannot write Tailwind classes. Ask Claude."

## Lists and repeated rows

An element in a list made from data (a `.map` over a literal array in the same file) can be reordered by drag, moved up or down, duplicated, deleted and have its text edited. Each change touches only that item's text. Deleting several says "Delete {count} items".

A note above the pane says what you have:

- "Item n of N in a data list."
- "A data list of N items. Click one on the canvas to move, copy or delete it."
- "A copy keeps its {field}, which is the list's key: change it in the copy."
- "{N} items of a data list. Delete removes them together."
- "Part of a list item. A change shows in all N items."

When a change works on every item, the done message says so: "Deleted/Duplicated/Moved in all N items of the list" (or "every item"). A copy of a part that is in every item stays on the board: "A copy is on the board. This part is in every item of a list, so the page stays as it was. ..."

In Layers a list's row shows "× {count}" with its kind: data (editable), prop, import or computed (read-only), each with a tooltip.

### A list that cannot be edited

A list that comes from a prop, is imported from another file or is computed in code says: "This list comes from a prop / is imported from another file / is computed in code, so kitvas cannot change its items. Moving, copying or deleting one offers Ask Claude." The same goes for a list that "shows more or fewer items than its data has".

## Leads to

For one selected element in a draft that takes links, the pane has a "Leads to" row. A craft draft gets no row. Pick a draft from a select with search ("No screen"; its footer "Remove link"), then a state (the default first). See [flows and links](studio.md).

A problem with the link is named:

- "The built page does not have this element..."
- "The screen this leads to is gone."
- "...no longer has this state."

A change here is one undo step, but it is in no version and opens no edit session. The row is read again whenever the flows change.

## Accessibility card

For one selected element, a folded card shows:

| Line | Shows |
| --- | --- |
| Role | The element's role. |
| Name | The name, with its source: aria-label, aria-labelledby, alt text, its text, title or nothing. |
| Keyboard | "Reached by Tab, number n in the order", "Can take focus" or "Not reached". |
| Contrast | "{ratio}:1 · AA pass/fails · AAA pass/fails". |
| Target | "{w} × {h} px". |
| Alt text | "Missing", or "Empty: a decorative image". |
| Heading | "Level n". |

The header chip says "No problems", "1 problem" or "{n} problems", even while the card is folded. A problem row has "See the finding", which focuses the live finding. Live findings in general are in [Editor](editor.md#live-findings); the full rules are in [Checks](checks.md).

## Source strip

At the foot of the pane, for one element, the strip shows:

- the file and line of the opening tag. Click it to copy `path:line`; the place says "Copied {place}" for 1.4 seconds;
- the tag, as one line of code;
- the file and line of its class rule, with the class name.

## Rows that are read-only

A row that cannot be changed carries the reason. Some reasons are set by the pane itself, and some come from the element.

| Reason shown | Meaning |
| --- | --- |
| Computed in code | The value is worked out in code, so there is no one place to change. |
| Spread on the element | A prop set through a spread cannot be edited here. |
| Place not found | The editor cannot find where the value is written. |
| More than one place matches | The editor cannot pick one. |
| No single plain text | The text is not one string. |
| The element already has a class kitvas cannot extend | Its class is not one kitvas can add a style to, so the value is not written. |
| The kit component takes no class | The component does not take `className`, so a style cannot reach it. |
| Styled by a utility class | In an SCSS draft the value comes from a utility class, and those are not edited there. |
| Set inside a nested block or media query | The value sits inside a nested block or a `@media` block kitvas does not write, so it is read-only. |
| The result would not compile | The change would leave the file broken, so nothing was written. |
| A prop sets it for every width and state | A prop has one value for every width and state. Change the prop, or edit the property at All widths, Default. |
| The kit's own state style wins | The kit's own style for this state wins over a value set here, so it would not show. |
| The width is not a kit breakpoint | A value for one width is written only at one of the kit's breakpoints. |
| No utility class says this value | A Tailwind draft with no class for the value. |
| The element is locked | "This element is locked, so the editor did not change it." With a locked element in the way: "A locked element is in the way, so the editor did not change anything. Unlock it in Layers first." |
| The list key gives no usable class name | The list's `key` does not give each item a name a class can use, so one row alone cannot be styled. |

A row covered by a prop offers "Edit {prop}" and "All widths, Default".

Some changes are refused with Ask Claude, which sends the element, the change you wanted and the reason through the studio's notes ([Claude](ask-claude.md)). The list of those cases is in [Editor](editor.md#what-is-refused).

### Locked elements changed by another writer

If another writer changed a locked element, the editor says "Another writer changed this locked element since it was locked." with the buttons Restore and Unlock. Restore puts the locked source back. Unlock keeps the change. If the element is gone: "The locked element is not there any more." The buttons "Lock again" (select the element first; it must not be locked yet) and "Forget" are offered. After a change by another writer, "{count} locked elements were not found after another writer's change."

If locks or hidden elements could not be saved: "Locks and hidden elements were not saved. They are saved with the next change." Ask Claude from a lock shows a toast that starts "Sent to Claude.", and the answer shows in the Chat tab; if it was not sent, "The request to Claude was not sent."
