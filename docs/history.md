# Saving and going back

How a version is saved while you edit, how undo and redo work, what the Changes pane lists, how to look at an older version and bring one element back, and what happens when Claude or another tool writes the same files.

The bar, the shortcuts and selecting are in [editor.md](editor.md). The Checks pane is in [checks.md](checks.md). Asking Claude is in [ask-claude.md](ask-claude.md).

## Save version

Your first edit starts a new version. Every later edit goes into it, and every change is saved at once. The line in the bar says where you are:

| Line in the bar | Meaning |
| --- | --- |
| Your first change starts a new version. | No session is open yet. |
| Version N, K changes | A session is open. "· M off-kit" is added when undo steps hold values outside the kit. |
| Claude is still writing this version | A skill has not finished the version. See [A version Claude is still writing](#a-version-claude-is-still-writing). |
| The change could not be saved. Try again. | The last change failed. The history stays as it was. The line clears when the next request is answered. |

**Save version** ends the session. It is in the bar and in the foot of the Changes pane, and it is off while no session is open or while a request runs. After a save the full check starts in the background, and each Save version button says "Saved" for a moment. The next edit starts another version.

### Undo save

For 8 seconds after a save, **Undo save** appears in the bar. It reopens the same session with its undo steps, redo steps and change list back. It works only while no new session has started. Otherwise you see one of these notes (shown for 5 seconds):

| Message | When |
| --- | --- |
| Cannot undo the save: a newer version or session has started. | Another version or session exists now. |
| Could not undo the save. Try again. | The request failed. |

## Undo and redo

Undo and redo are buttons in the bar (in Edit), buttons in the Changes pane, and keys: `Ctrl+Z` (`Cmd+Z`) undoes, `Ctrl+Shift+Z` or `Ctrl+Y` (with `Cmd` on a Mac) redoes. One gesture is one undo step. A run of arrow-key nudges within 400 ms is one step. The buttons are off when there is nothing to undo or redo, and while a request is on its way.

The list of changes holds what differs from the last saved version. An undone step leaves the list, and a redo puts it back. The counts in the bar, on the Changes tab and on the Changes lens say how many changes are in effect.

### History kept across a reload

The studio keeps the undo steps, the redo steps and the lines of the change list in your browser, one entry per draft. A reload of the page does not empty them. They are dropped when the version or the session is no longer the same.

| Limit | Value |
| --- | --- |
| Steps kept per list | The newest 200 |
| One step or line larger than | 250 000 characters: nothing of it is kept |
| Whole entry larger than | 2 000 000 characters: the oldest undo steps go first, then the oldest lines, then the farthest redo steps |

If the browser refuses to store the entry, the history lives in the page only and is lost on reload. Save version clears the history. Undo save brings it back.

## A version Claude is still writing

While a skill still writes a version, your first change is refused with "Claude is still writing this version, so the change was not made." The note has an **Edit anyway** button, which makes the change. The note clears when the skill hands the draft over.

## Claude or another tool writes the same files

A change of the draft's files by Claude or by another tool shows live in the frames and in the Changes pane. Another tab of the same page counts as another writer. The editor matches the elements you hold to the new code, first by where they come from, then by text and path.

When a write of yours meets a file that changed since the editor read it, a banner "The source changed" appears above the right panels, on every tab.

| Banner text | Buttons |
| --- | --- |
| {file} holds a different value than the one you edited. Keep your change, or keep what is there now? | Keep mine (writes over the file), Keep theirs (keeps what is there and drops your step) |
| The place you edited in {file} is gone. Your change cannot be written. | Keep theirs |
| {file} changed since this step, so it cannot be undone or redone. Keep what is there now. | Keep theirs |

The buttons are off while the choice is being applied. When an undo keeps theirs, its step stays done and the older steps follow the new code.

### A refused change

Some changes are refused, for example a text that comes from a value computed in code. The refusal says why and has an **Ask Claude** button. It sends the element, the change you wanted and the reason to Claude. See [Asking Claude](ask-claude.md#the-ask-bar) for how a request is answered, and [editor.md](editor.md#what-is-refused) for what is refused.

## The Changes pane

The Changes tab (right panel) lists the session's changes, newest first.

| Part | What it does |
| --- | --- |
| Filter "All N / You N / Claude N" | Hides lines, never the undo. "Nothing here yet." when a filter has no line, "No changes yet." with none at all. |
| A change line | Shows the element name (click it to select the element; it is off for a change by Claude to whole files), a "Claude" tag for Claude's changes, the time ("now", "N min", "N h", "N d"; the tooltip has the clock time), the change as chips (`label old -> new`, a value cut at 24 characters), the reason Claude gave or the row title for your own change, an "off-kit" flag, and a flag "The build differs from what the editor showed" when the build shows another value. A new line flashes once. |
| Undo this change | On the newest line, when it is yours and it is the top of the undo steps. Same as the bar's Undo. |
| Version marker at the end | "Version N" with "saved <time>" and "The last saved version." or "Everything above is not in a version yet". With a session open it is the version before the session's. |
| Foot | "N changes, not saved" (or "1 change, not saved"), **Undo all** and **Save version**. Undo all runs the undo steps one by one and stops at a conflict, a refusal or a failed request; redo brings the steps back. Both are off while busy or when empty. |
| Values outside the kit | "N values outside the kit." or "No values outside the kit." One row per value: `.class property value` and a button "Map to <token>", which writes the nearest kit token as one change. It reads "No near token" and is off when the kit has none or the file is not a section's style sheet. |

The tab's count is the number of lines in the list.

## The Versions list

The Versions list is at the bottom of the Layers pane in the left panel. It is hidden with fewer than 2 versions and on a compared page.

Each row is one version, "Now" first, then older ones newest first. A row has:

- a thumbnail (the check's shot cropped to the top, or a neutral box);
- the name ("Now" or "Version N");
- a status line: "No changes", "N changes, not saved", or "Saved HH:MM" with "All good", "Partly checked", "N to fix", "N to review" or "Not checked";
- a chip for the selected element: "Changed", "Maybe changed" or "Not here yet".

A version saved while the page is open slides in.

### Look at an older version

Click a version to see it read only, in every card, with Edit off. The studio first checks that the version has a build ("Opening version N…", then "Loading version N…"). If not, you see "Version N has no build to show." or "That did not work. Try again." for 6 seconds. The bar's version pill names the version shown. The selection goes with Edit.

To return, click "Now", use **Back to now** at the head of the list (it brings the latest version, Edit and the selected element back), or press Edit.

### Bring back an element

While you view an older version, **Bring back this element** (an icon at the head of the list) brings one element back as it was. It is off unless an element was selected when you left "now" and the element exists in that version. The tooltip says: "Select an element in Edit first; it must exist in this version." When the element is not in that version you see "The element was not in version N."

It opens the dialog "Bring back from version N". The dialog shows:

- the file;
- "Adds the import of {names} from the kit." when a kit import is needed (kitvas adds it);
- "kitvas cannot write this: the current file lacks {names}." when an identifier the current file lacks blocks it;
- two columns, "To bring back" and "Now", line by line, with changed lines marked.

| Button | What it does |
| --- | --- |
| Accept | Applies it as one undo step, "Brought back from version N", and selects the new element. Off when blocked. |
| Cancel | Closes the dialog. The close icon and `Esc` do the same. |
| Ask Claude | Shown only when blocked. Sends "Please bring the element <id> back as it was in version N ..." (cut at 1 000 characters). The toast starts "Sent to Claude." and the answer shows in the Chat tab, or it says "The request to Claude was not sent." |

The same dialog appears when you restore a lock that a file changed.
