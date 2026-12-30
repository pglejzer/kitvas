# The studio editor

How to edit a draft by hand in the kitvas studio. For what kitvas is and how to install it, see the [README](../README.md).

The studio, the edits, the builds, the checks and the versions work with no network, no account and no model. Asking Claude needs Claude Code open in any folder on your computer; with none, every way to ask is off. While Claude works on a message, the editor holds still until it ends or you press Stop. See [Claude from the studio](ask-claude.md).

Where the details live:

| For | See |
| --- | --- |
| The Properties pane: every control, spacing, layout, lists, Leads to, read-only rows | [properties.md](properties.md) |
| Saving, undo, the Changes pane, the Versions list, Bring back, conflicts | [history.md](history.md) |
| The ask bar, the Chat tab, Improve, Notes, the Why pane | [ask-claude.md](ask-claude.md) |
| The board around the page | [board.md](board.md) |
| The Checks pane, rules and waivers | [checks.md](checks.md) |
| The gallery, Preview, Compare, options and the player | [studio.md](studio.md) |

## Edit mode

A draft opens as one screen that never scrolls: a bar on top, a rail and a panel on the left, the prototype in the middle, and tabs on the right. The right tabs are Properties, Changes, Checks and Chat, and Sketches on a craft draft; Checks shows first. Changes and Checks carry a count.

Press "Edit" in the bar's Preview and Edit switch to change the draft. Going back to Preview clears the selection and hover.

- Edit starts at 768 px. Below that a draft opens in Preview, the bar splits into a top and a bottom bar, and Preview and Edit are not drawn. If you narrow a window into that width while editing, Edit ends with the note "Editing needs a window at least 768 px wide."
- Only the latest built version outside Compare can be edited. Otherwise Edit is off and its tooltip says why:

  | Tooltip | What to do |
  | --- | --- |
  | Stop comparing to edit. | Press "Stop comparing". |
  | Only the latest version can be edited. | Go to the latest version. |
  | This version is not built yet, so it cannot be edited. | Run `kitvas build <slug>` (the panes offer the command to copy). |

- A panel of the editor on a version that cannot be edited says why in one sentence and offers that one step.
- The Properties pane says "Switch to Edit and select an element to see its properties." while Edit is off.
- A craft draft's sketches are not edited by hand; see [What is refused](#what-is-refused).

### The bar

From left to right:

- The kitvas mark and "Drafts" link to the start page. The draft's title is clipped; its full text is the tooltip.
- The version menu ("Version N", the newest tagged "latest") lists every version, newest first, and a pick opens that version. It works without a script. An alert mark appears in the button when the studio could not take the last build; its tooltip, "Older build shown.", names what fixes it, and a good build clears it.
- The Preview and Edit switch.
- Claude's status (listening or working; nothing when no tool is connected). It is in every studio bar.
- In Edit: the session line, Undo and Redo. See [history.md](history.md).
- In Preview: the Checks button (a count such as "N to fix", with a dot: red to fix, amber to review, green all good) and the Notes button. In Edit they live in the right tabs and the left rail.
- The Compare menu, "Play from here", View, More, "Save version" and, for 8 seconds after a save, "Undo save".

In a narrow bar a word beside an icon gives way first; the icon and the name stay. Below 768 px the bar splits into a top and a bottom bar, and the Preview and Edit switch, the session line, Undo, Redo, "Save version" and "Undo save" are not drawn: a phone is for viewing and comments (see [studio.md](studio.md)).

The More menu holds the Compare links when the bar has no room for the Compare button (always in Edit and on a phone), "Keyboard shortcuts" and Delete. Delete moves the draft to Deleted (see [studio.md](studio.md)).

"Play from here" opens the player at the current state, version and option values; see [studio.md](studio.md).

View sets how the studio looks. The choice is yours, not the project's: it is kept in `~/.kitvas/config.json` and holds in every project. It sets the theme (system, light or dark), the panels (Cards, as islands, or Flush, with hairlines) and the accent (Copper, Teal, Coral or Rose). It applies at once without reloading a prototype. Your kit and your drafts are never touched by it.

A short note over the screen (a toast, for example "Copied.") stays 2.5 seconds.

## The panels

The left rail holds one pane of the left panel at a time: Drafts, Screens (see [studio.md](studio.md#flows)), Layers, Insert, Why and Notes. A fold button sits at the rail's end. The right panel has the tabs named above; folded, it is a rail with the tab's name and a dot while something is selected.

- Drag the edge of a panel to resize it. Arrow keys on the edge step 16 px, `Home` makes the panel its narrowest (220 px) and `End` its widest (720 px); a double click resets it. The canvas keeps at least 320 px. The sizes are kept.
- `[` folds or opens the left panel, `]` the right one, and `Ctrl+\` both.

### Drafts pane

The first pane of the left rail lists every draft of the project, newest change first, in the same groups by time as the start page (deleted drafts are left out). The number beside the heading counts them. A row shows a small picture of the page, the draft's title and "Version N", with the design system's name when the drafts use more than one. The picture comes from the check of the latest version, and its box stays empty without one. The row of the open draft is marked. A click on a row opens that draft.

The search field at the top hides the rows whose title, slug and design system do not hold the words you type. When no row is left, a line says nothing matches. The pane works in Preview, in Edit and while comparing.

## Selecting

- Click an element, or find it in Layers. A click on empty page, or on the canvas beside the cards, clears the selection. Hovering shows the element's name; a selected element shows its name and size, such as `Stack · 320 × 48`.
- Shift, Ctrl or Cmd with a click adds an element to the selection or takes it out, on the page and in Layers. At most 200 elements can be selected at once.
- Drag a rectangle over empty space to select several elements. It takes the elements it touches that do not hold it whole, the outermost of those, never a locked one. With Shift, Ctrl or Cmd held it adds to the selection. A rectangle that takes nothing clears it.
- Up selects the parent of the selection and Down its first child. The Properties header has the same two buttons and a path of the element's parents; a click on a crumb selects it.
- `Ctrl+A` (`Cmd+A`) selects the siblings of the first selected element. With nothing selected it selects every section. For a list item it selects the items of its own list.
- A locked element is picked in Layers only: a click on it in the prototype selects what is under it.
- `Esc` clears the selection, cancels a drag and closes the right-click menu.

## Keyboard shortcuts

Press `?` anywhere in the studio for the searchable list; the Shortcuts page shows the same table. `Ctrl` is `Cmd` on a Mac, and `Alt` is `Option`. Keys do nothing while the cursor is in a field, except `Ctrl+K`. A key whose action is off says why over the canvas.

| Key | Action |
| --- | --- |
| `?` | Show the list of shortcuts |
| `[` and `]` | Fold the left and the right panel |
| `Ctrl+\` | Fold both panels |
| `Shift+1` | Fit: the prototype fills the width of the room, never above 100 %, and a taller page scrolls; it stays fitted when panels move |
| `Shift+2` | Zoom to the selection |
| `Ctrl+0` | Zoom to 100 % |
| `Ctrl` and the wheel, or a pinch | Zoom |
| A drag on the empty canvas, `Space` and drag, or the middle button | Pan |
| `Alt+Left` | Back to the view before the last jump |
| `Esc` | Clear the selection, or cancel a drag |
| `Up`, `Down` | Select the parent, the first child |
| Shift, Ctrl or Cmd with a click | Add to the selection, or take out |
| `Ctrl+A` | Select the siblings, or every section |
| `Ctrl+Z` | Undo |
| `Ctrl+Shift+Z` or `Ctrl+Y` | Redo |
| `Delete` or `Backspace` | Delete the selected elements |
| `Ctrl+D` | Duplicate: a copy right after each |
| `Ctrl+C`, `Ctrl+X`, `Ctrl+V` | Copy, cut, paste elements |
| `Alt+Up`, `Alt+Down` | Move the element up or down among its siblings |
| `Ctrl+G` | Wrap in a stack |
| `Ctrl+Shift+G` | Unwrap |
| `Shift+F10` or the Menu key | Open the right-click menu for the selection |
| `Ctrl+K` | Put the cursor in the ask bar |
| `Left` and `Right` | Flip Claude's variants while the variant pill shows |
| `Ctrl+Enter` | Save a note, in a note field |

With things selected on the [board](board.md):

| Key | Action |
| --- | --- |
| `Shift` and a drag on the empty board | Select things with a rectangle |
| `Ctrl` while moving things | Move them without snapping |
| `Shift` while moving things | Keep them on one axis |
| `Alt` while dragging an element out of a card | Take a copy |
| Arrow keys | Nudge them 1 px (`Shift`: 10 px); a run of presses within 400 ms is one undo step |
| `Alt+A`, `Alt+H`, `Alt+D` | Align left, by the centres, right |
| `Alt+W`, `Alt+V`, `Alt+S` | Align at the top, by the middles, at the bottom |
| `Alt+Shift+H`, `Alt+Shift+V` | Distribute across, down |
| `Ctrl+Alt+T` | Tidy up |
| `Ctrl+D`, `Delete` | Copy each beside it, remove them |

## The right-click menu

Right-click an element on the page or a row in Layers, press `Shift+F10` or the Menu key, or press More in the action bar. Each item shows its key. An item that is off stays in its place and shows why. Arrow keys move over the enabled items, `Home` and `End` jump, `Enter` runs, `Tab` or `Esc` closes.

| Item | What it does |
| --- | --- |
| Delete, Duplicate, Cut | Act on the topmost elements of the selection. One undo step each. |
| Copy | Keeps each element's source in the editor and in the system clipboard. If the clipboard is denied, the editor's own copy still works. "Copied." or "Could not copy. Try again." |
| Paste | Inserts after the last selected element, inside a section root (last), or with nothing selected last in the first root that takes children. Off with "Nothing to paste yet. Copy something first." |
| Copy code location | Copies `folder/file:line:column` of each selected element, in page order, ready to paste. "Code location copied." |
| Move up, Move down | Move among the siblings. Off at an edge: "It is already there." |
| Wrap in a stack, a row, a grid or a card | Wraps the selected siblings; they need one parent. |
| Unwrap | Lifts the children of one selected element. Off with several selected or with no child element. |
| Replace with | A list of the kit's components (parts such as `Card.Header` are left out, and so is the current one). One element only. |
| Reset to session start | Puts one element back to how it was when the session started. |
| Copy style, Paste style | Paste applies the kept style to each selected element. |
| Select similar | Selects every element with the same tag. |
| Hide in the preview, Show all hidden | See [Locks and hidden elements](#locks-and-hidden-elements). "Show all hidden" appears only while something is hidden. |
| Lock, Unlock | One of the two shows: Lock while any selected element is free, otherwise Unlock. |
| Note | Pins a note to the element, or to the draft. See [ask-claude.md](ask-claude.md). |

When the selection sits inside a thing on the board, that thing's actions come first (Put back, and for a variant of Claude's Use, Discard and "Compare with the element"); see [board.md](board.md).

For an item of a list made from data, Move, Duplicate and Delete read "Move item up", "Move item down", "Duplicate item" and "Delete item". For a part inside such an item they read "Move up in every item", "Duplicate in every item" and "Delete from every item".

An item is off when the editor cannot do it there. Typical reasons: the element is locked, it is a section root ("Move sections in the layers"), its place is computed in code, the elements do not share a parent, the component is not in the kit, an element would go inside itself, or the board already holds 30 things. The reason is the item's tooltip.

## The action bar and the variant pill

The action bar sits above the selection. It shows only in Edit, in the Design lens, on the latest version, with something selected, and not while the right-click menu is open. It leaves while you drag, resize, pan or zoom, and comes back when you stop. It never covers the lens pill, the dock, an open menu, the zoom pill, the ask bar or a board label.

From left to right:

- The name of the selection: the kit component's name with its icon, otherwise the layer's name, or "N elements".
- Thing actions when the selection is inside one thing of the board.
- Ask Claude, which puts the cursor in the ask bar.
- Duplicate.
- Lock or Unlock, the one that applies.
- More, which opens the right-click menu at the button. Focus returns to More when the menu closes.

An action that is off keeps its place; its tooltip is the reason, and pressing it says the reason over the canvas. The bar is one tab stop: Left, Right, `Home` and `End` move between its buttons.

While Claude has an open message about the selected element, a pill takes the bar's place: **Stop** or **Take back**, then **Keep**, **Undo** and **What to fix** (see [ask-claude.md](ask-claude.md#a-message)).

The variant pill takes the bar's place when the selected element has an answer from Claude with variants. It has Previous, "Variant n of N", Next, "Lay out on the board", Discard and Apply. `Left` and `Right` flip the variants on the canvas. Apply writes the variant shown as one undo step, and is off with its reason while that variant is not ready. Discard closes the pill until the selection changes or Claude answers again. "Lay out on the board" is described in [board.md](board.md#claudes-variants-on-the-board). The Chat tab is in [ask-claude.md](ask-claude.md#the-chat-tab).

## Lenses

The pill at the top left of the canvas switches what the pins on the prototype say. It starts at Design on every page load. A lens never reloads the prototype. The canvas shows 200 pins at most; beyond that the pill's tooltip says how many are not drawn. In a narrow canvas the pill keeps the lens in use and a menu of the others. Arrow keys, `Home` and `End` move between its buttons.

| Lens | What its pins say |
| --- | --- |
| Design | No pins. |
| Kit | A container's spacing token; for an element, "Off kit: <value> · nearest <token>", only where the kit has a scale for the property and never on a visually hidden helper; and "Could be <Component>" for a plain element. Needs Edit. |
| Checks | One pin per finding of the full check (hidden at a width that is not a preset) and, in Edit, the live findings. The pill shows the count. |
| Why | The first reason of each section, with its first words in bold. |
| Changes | Who changed each element in this session: "You · Set padding: md -> lg", "Claude · 3 changes", "You and Claude". Needs Edit. |

A click on a pin selects its element (in Edit) and opens the pane it is about: Properties for Kit, Checks, Why or Changes. Kit and Changes are off outside Edit with the tooltip "<Lens> needs Edit. Turn Edit on to use it."; leaving Edit on one of them goes back to Design.

## Editing text

A double click edits an element's text in place. Enter or leaving the field keeps the text, and `Esc` puts the old text back. A pasted line break becomes a space, and the text is cut at 2000 characters. Only an element with no child element opens the in-place editor. In a button or a summary, Space types a space instead of pressing the control.

It works for a plain text, for a text held in a field of a list item, in a nested list, and for a text chosen by a condition (`?:`, `||`, `??`, `&&`) when the editor can find the one string literal in the same file that renders it. A double click with Shift, Ctrl or Cmd held starts no text edit. A text that comes from a prop, an import or a call is refused, and the refusal says why and offers Ask Claude. Text that spans several lines in the code is read-only.

## What you can change

Select an element and use the [Properties pane](properties.md): a kit component's props, spacing, colour, typography, radius, border, width and height, with the kit's tokens offered first. kitvas writes the change into the draft's TSX or SCSS itself, touching only the lines it changes. A value outside the kit is allowed; it is marked "Off kit" in the code and in the change list, and it can be mapped to the nearest token.

Drafts that use Tailwind can edit props, text and styles; a style is written as a utility class of the element's own `className` string. Handles on the canvas cannot write a Tailwind class: they say "Handles cannot write Tailwind classes. Ask Claude."

### How an edit shows

The studio builds the draft after each edit and takes the build into the prototype in place, with no reload: the page keeps its scroll and the editor's overlays.

- Only the draft's own code is built again; React and the kit stay in the page from its first load. The card you work in and the cards in view take the build first, the others after them.
- A change of styles alone swaps only the style sheet.
- A change of code is drawn in place with React Fast Refresh: what you typed into a field, a menu you opened or a tab you picked stays, as long as the component's hooks stay the same. A change of its hooks starts that component again, not the whole page.
- A change of what the page is made of, such as a thing added to the board, draws the whole page again, and a change of the kit loads the card again.

## Structure

- Press and drag an element to move it. A press that moves more than 4 px starts the drag. The element is the one under the pointer if it is selected, else the nearest one that can move. A line shows where it will land, the element is dimmed while it moves, and `Esc` cancels. The selection follows it.
- A drag stays in the element's own parent until the pointer is 32 px past its edge.
- Near an edge of the page, a drag scrolls it (within 48 px of the edge, at 60 to 900 px a second). Elements that move animate for a moment.
- Items of a list made from data (a `.map` over a literal array in the same file) can be dragged to reorder among the lists of the same item. The line shows the place. Items can also be moved, duplicated and deleted; each step changes only that item's text. "Delete N items" removes several together.
- The Insert pane adds a kit component, an icon, an image or a section of another draft that uses the same kit.
- Sections can be reordered, deleted and inserted.
- Every step is one undo.

### Handles

Handles on the selected element resize it and change its padding and gap.

- Size handles change the width, the height or both. Padding handles sit on each side. Gap handles sit on a flex or grid container with two or more children (at most 24).
- They keep their size on the screen at any zoom, and they follow the pointer pixel by pixel. They snap to a step of the kit's scale only when the pointer is within 6 px of it.
- `Shift` switches the snap off and writes a raw value, marked off the kit. `Alt` on a one-side padding handle writes the whole axis (`padding-block` or `padding-inline`).
- On an element smaller than 40 px the size handles sit outside its box. An element under 48 px high or 64 px wide gets no padding handles on that axis.
- A property that a kit prop covers takes steps only. A handle that cannot write is not drawn. A handle that writes nothing says "This value has no place in the source. Ask Claude." in Properties.
- Hold `Alt` while pointing at an element (and during a handle drag) to see lines and labels with the distance to the element under the pointer, in px and as the nearest step of the kit's spacing scale (`16px · md`). At most 4 measures show, and boxes that touch show none.

When a drag or a handle ends early, a note says what happened, for example that the button was let go outside the canvas, that the canvas lost the focus, or that the page was loaded again; try the gesture again. If Claude changed the selected section and the editor cannot find the element again, it says "Claude changed this section, and the selected element could not be found again."

## Insert and uploads

The Insert pane of the left panel adds things to the draft.

A search field, "Search components, icons, sections", matches the name and category of a component, the name of an icon, and the name and purpose of a section. A part stays with its root. When the picked tab has no hit, the first tab with hits shows. Images are not searched. "Nothing matches." shows when nothing is found.

| Tab | What it holds |
| --- | --- |
| Components | The kit's components by category, each with a picture of its first example. Pictures are made in the background; a still skeleton shows meanwhile, and without pictures a tile shows the name. A component that needs props and has no example says "Needs <props>: ask Claude to add it." |
| Sections | Sections of other drafts that use the same kit, one a row, in a group per draft with the number of its sections. The first group starts open, and a search opens all of them. Each shows a picture of its top, taken by the draft's check, above its name; without a picture the box shows the name. |
| Icons | Glyph tiles from the kit's icon sheet; a name with no glyph shows as a text chip. |
| Images | The draft's images, then the "Upload image" tile. |

Arrow keys, `Home` and `End` move between the tabs. The picked tab is kept for the browser tab.

- A click inserts where the Where control says: Before, After (the default) or Inside. Before puts it in front of the selected element, After behind it, Inside last inside an element that takes children. A click needs a selected element or a section: "Select an element to insert after, or a section to insert into." A part says "Select a <parent> to insert this inside it."
- A drag decides at the drop, and a line shows the place. A move of up to 4 px counts as a click.
- A component goes in as its first example, or bare when it has none. An icon goes in as an icon with its name.
- Dropped on the empty canvas around the cards, a component becomes a thing on the [board](board.md). A section of another draft does not.

### Images

An image file (PNG, JPEG, WebP, AVIF or GIF, up to 5 MB; never SVG, because it can carry script) can be added from the background image picker's Upload button, dropped on an element in the prototype ("Drop the image on an element"), dropped on the Insert pane ("Drop an image here, or pick one, to add it to the draft."), or added with the "Upload image" tile. A file whose bytes do not match its name is refused.

It goes into the latest version's `src/img/`. The stored name is lower case, uses `a-z`, `0-9` and `-`, and its stem has at most 60 characters.

- Dropped on an `img` it sets `src` ("Set image <file>"); dropped on any other element it sets the background image ("Set background image <file>"). Either is one undo step. If the editor cannot write it, the image is still added and a message says why.
- In the Images tab, "Use <file>" sets the image on the selected element, and "Delete <file>" deletes it. Deleting cannot be undone, and it is refused while the image is used: "Used in N place(s); remove it from those elements first."
- Messages: "Added <file> to the draft.", "Added N images to the draft.", "<file> is already in the draft.", "Added N; M already in the draft."

## Layers

The Layers pane lists the page as a tree. Sections are at level 1, tagged "section" with the section's purpose as the tooltip. Elements stand below with readable names. The selected row shows the kit component's icon, a dot marks an element changed in this session, and a row shows "× N" when its list is drawn N times (the badge says whether the list is data, which is editable, or comes from a prop, an import or code, which is not). Things on the board are listed under "Board" after the sections. The Versions list at the foot of the pane is described in [history.md](history.md).

- "Search layers" shows every matching row open. "No layer matches." and "Nothing to show yet." are the empty states; outside Edit it says "Switch to Edit to see the layers."
- A click selects, and Shift, Ctrl or Cmd with a click adds. A new selection, on the page or here, opens its ancestors and scrolls to its row. A click on a layer also scrolls the page to it.
- Each row has a twist to fold it; Alt with a click folds or opens the whole subtree. On a focused row, Right opens a folded row, or goes to the first child of an open one; Left folds an open row, or goes to the parent. Fold state is kept.
- The Lock and Hide buttons on a row work as described in [Locks and hidden elements](#locks-and-hidden-elements).
- Press and drag a row (more than 4 px) to move an element or a section. The row under the pointer takes a before, inside or after zone, a drag held 600 ms over a folded row opens it, and `Esc` cancels. A drop that does nothing, or is refused, shows a no sign. The drag moves the whole selection in document order.
- Right-click a row for the same menu as on the page. Hovering a row marks the element on the canvas.

## Zoom, pan and widths

- The zoom pill at the bottom right has minus, plus, a typed percent field and a menu. The buttons step through 10, 25, 50, 75, 100, 125, 150, 200, 300 and 400 %; zoom runs from 10 % to 400 %. In the field, `Enter` commits, `Esc` undoes, and Up and Down step. `Ctrl` and the wheel (also over the prototype) and a pinch zoom too.
- "Top of the page", at the start of the zoom pill, takes a long page back to its start, in every card at once.
- The zoom menu holds Fit (`Shift+1`), Selection (`Shift+2`), 50 %, 100 % (`Ctrl+0`), 200 %, "Save view" and your saved views.
- "Save view" keeps the place and the zoom under a name ("View 1", "View 2"). A saved view can be renamed (up to 40 characters; `Enter` or leaving keeps the new name, `Esc` the old one) or deleted. You can keep 20 views per draft, in this browser; "No saved views" shows when there are none.
- A Back button in the pill returns to the view before the last jump (Fit, zoom to the selection, Every width, a press on the minimap, a saved view). It remembers 50 jumps.
- Drag the empty canvas around the cards, hold `Space` and drag with the left or the right button, or drag with the middle button, to pan. This works in Preview too; there `Space` still presses a button you reached with `Tab`.
- The minimap, "Overview of the board", shows in Edit where the page has a board. It is at most 200 by 140 px and shows while the view moves and for 1.5 seconds after. A press outside its frame centres the view; a press on the frame carries it.
- The width pill has the presets Phone 390, Tablet 768, Desktop 1280 and Wide 1920, and a "More" menu with the other sizes, a custom width from 320 to 2560 px and the Cards choice. The checks' marks show only at the presets ("The checks' marks are hidden at this width. They show at 390, 768, 1280 and 1920."). Zooming never changes the prototype's real width.
- Cards, in the "More" menu, shows one card (the width shown), two or three. The cards added beside it are at 390, 768 or 1280, never 1920: two cards add the next of these up (or the one below), three add the two others (beside 1920, the phone and the tablet). It is off while comparing, because each version has its own card. "Every width" shows the selected element in three cards, zoomed to it.
- With two or more cards, the pill's More menu has "Cards scroll together" and "Cards scroll apart". The cards follow one scroll by section when together. The choice is kept.

A style edit is written for the width of the card you last clicked in: at 390 it applies to all widths, at 768 or 1280 from that width up, as a `@media (min-width: …)` block in the section's SCSS or an `md:` or `xl:` utility in a Tailwind draft. The kit may name its own breakpoints in `kit.json`. The state bar (Default, Hover, Focus, Active) forces a state on the selected element in every card and sends the edit to it, as `&:hover`, `&:focus-visible` or `&:active`, or a `hover:` utility; a forced state is only a preview and ends with Edit or with the selection. Both controls are in the Properties pane; see [properties.md](properties.md).

## Locks and hidden elements

Lock and Hide are in the right-click menu, the action bar (Lock) and the Layers row. Both survive a reload, and neither reaches a build or the draft's code.

- **Lock** stops the canvas from selecting or dragging the element, and the editor refuses to change it: "This element is locked, so the editor did not change it." With a locked element in the way, nothing changes: "A locked element is in the way, so the editor did not change anything. Unlock it in Layers first." Claude is told never to change a locked element either.
- **Hide in the preview** hides the element on the canvas only. "Show all hidden" shows them again.
- If a file changes a locked element anyway, kitvas shows it (also in `kitvas check`). The banner says "Another writer changed this locked element since it was locked." and offers Restore, which puts its locked source back, and Unlock, which keeps the change. Restore uses the diff dialog from [history.md](history.md). If the element cannot be found after another writer's change, the banner offers "Lock again" (select the element first; it must not be locked yet) and "Forget". Nothing is reverted behind your back.
- If locks and hidden elements could not be saved, a note says "Locks and hidden elements were not saved. They are saved with the next change."
- Ask Claude from a lock sends the element to Claude. The toast starts "Sent to Claude." and the answer shows in the Chat tab; if it was not sent: "The request to Claude was not sent."

## Live findings

After each edit's build the editor measures the changed elements in every card (text contrast, target size of 24 by 24 px, content that overflows or is cut, and a difference between what the editor showed and what the build shows) and checks the code it wrote (values outside the kit, plain controls). The measure waits 250 ms after an edit, and 700 ms while you type, and never runs during a drag.

A finding shows in the Checks tab ("Live checks of this session"), as a mark on the canvas and in the line above Properties ("1 live finding", "N live findings" or "No live findings, N dismissed"). That line is there for as long as an element is selected and keeps one height, so a finding that comes or goes never moves the pane under your pointer. Press it to open the findings as cards; it stays as you left it. A colour or size option in a token list that would fail warns you before you pick it ("low contrast", "target under 24 px"). The full list of findings, filters and waivers is in [checks.md](checks.md).

- **Apply.** A target that is too small is fixed by setting `min-width` and `min-height` to the smallest step of the kit's size scale that reaches 24 px, else a raw px value. Text of too low contrast gets the kit colour nearest to its own, in its hue family when the kit has one, that reaches the ratio. The card says "Sets <property> to <value>." before you click, and "Every item of the list gets it." for a list item. Apply is one undo step. It can say "No colour of the kit reaches N:1 here.", "The source has this fix already, and the check still finds the problem." or "The studio cannot write this fix on this element." Success says "Applied. The live check runs again after the build."
- **Use <token>.** A colour written by hand offers the kit colour nearest to it.
- **Any other finding** offers Ask Claude with the element, the change and the reason.
- **Dismiss.** The eye icon on a card opens "Why dismiss it?" with the quick reasons "Fine as it is", "The kit's own look" and "False alarm", or "Other…" for your own (1 to 300 characters). A dismissed finding is kept in `waivers.json`, shown as dismissed with Restore, left out of what must be fixed and out of `kitvas check`'s count, and carries to later versions while its element exists. A draft keeps at most 500 dismissed findings.
- **Save version** starts the full check in the background and shows its result when it ends: "Running the full check…", "The full check is done. Its findings are below." or "The full check did not finish. The findings below are from before."

The Properties pane also has an accessibility card for the selected element; see [properties.md](properties.md).

## What is refused

Some changes are refused with "Ask Claude". The refusal shows why, and Ask Claude sends the element, the change you wanted and the reason to Claude through the studio's notes:

- an element inside a list that is not a literal array in the same file (a prop, an import or a computed one), or inside a condition (`&&`), when the change is not a text that the editor can trace to one literal;
- a text that comes from a value computed in code, a prop or a call;
- a prop passed through a spread, or a style set by a utility class;
- a copy that uses variables of its old place when it goes to another section;
- a style that a kit prop covers at another width or state;
- the sections of a craft draft's sketches.

The reasons a Properties row is read-only are in [properties.md](properties.md).
