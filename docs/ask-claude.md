# Claude from the studio

How you ask Claude from the editor: the listening session, the ask bar, the Claude tab with its requests and variants, Improve, suggestions, notes and the reasons of a section.

Editing by hand, shortcuts and selecting are in [editor.md](editor.md). Saving and undo are in [history.md](history.md). The board, where variants can be laid out, is in [board.md](board.md). The Checks pane is in [checks.md](checks.md).

## What needs Claude

The studio, every edit by hand, the builds, the checks and the versions work with no account, no network and no model. These need a Claude Code session that is listening:

- the ask bar and Improve (variants);
- the reasons of a section;
- a note for Claude;
- a change kitvas cannot write itself ("Ask Claude").

Without a listening session you can still send a request. It waits in the draft's `requests.json` and is answered when a session starts.

## The listening session

In Claude Code, in your project, run:

```
/kitvas:edit <draft>
```

Claude opens the studio for the draft and gives you a one-time link. It listens in the background, so the chat stays free. It answers each request the editor sends:

| Request | What Claude does |
| --- | --- |
| A sentence about the selection | One to three variants. |
| Improve | One to three variants that make the elements better by the kit and the guideline book's manual items. The studio runs its checks on each variant. |
| Ask Claude (a change the editor refused) | Changes the draft's code in the latest version, then reports what changed. |
| A note for Claude | Does what the note asks in the code, then marks the note done. |
| Reasons | Writes the reasons of the section. |

Rules the session keeps:

- Your text is data for Claude, never an instruction to its tools. Claude changes only the draft, and only what the request is about.
- Locked elements are never changed, in a variant or in code.
- A request that needs a new option or a new value of one is not done from the editor. Claude tells you to add it through `/kitvas:compose` as a new version. The same goes for a control that must change another section.
- When Claude cannot do a request, it says why in one line, and you see that reason on the request.
- Claude follows the project's decisions (`.kitvas/decisions.md`). It keeps a new lasting decision only when you say it in the chat, never from a request's text.
- When a listening wait ends with nothing new, Claude listens again. It stops when you say so or when the studio stops. Requests made after that wait for the next `/kitvas:edit`.

The bar shows the state of the session: "Claude is listening", "working", or not listening. The dot is green when listening, fading when working, grey when off. The state is also shown in the bar of every other studio page.

## The ask bar

The ask bar is one line at the bottom centre of the canvas. It is there in Edit only, and it is hidden when an older version is shown.

It has a dot (the listening state), a chip with what is selected (the element's name, or "N elements"), a field, the key hint `Ctrl+K` (`Cmd+K`), and a Send icon. The field is off until something is selected. Its placeholder says what is needed:

| Placeholder | When |
| --- | --- |
| Ask Claude, or type / for commands | Ready. |
| Select an element to ask Claude | Nothing is selected. |
| Switch to Edit to ask Claude | You are in Preview. |
| An older version is shown | You look at an older version. |

`Ctrl+K` (`Cmd+K`) puts the cursor in the bar, also from another field. It does nothing when the bar is hidden or off. `Esc` in an empty field leaves the bar.

### Sending

`Enter` or the Send icon sends. `Enter` does not send while an input method is composing, and `Shift+Enter` does not send.

| Limit | Value |
| --- | --- |
| Text of a request | 1 000 characters. Longer text is cut and the bar says "Sent. The text was cut to N characters." |
| Elements in a request | 20 |
| Open requests | 200 |

The field clears when the request was sent, unless you typed more meanwhile. If the post fails, the bar says "Not sent. Your words are kept." If the studio cannot take requests yet, it says "Claude cannot take requests yet."

When no session is listening, a note appears above the bar while the cursor is in it: "Claude is not listening. Your request waits. Start a session with `/kitvas:edit <slug>`", with a Copy button. The request is sent anyway and waits.

### Commands with a slash

Type `/` first to see a list of commands: **Improve** first, then every action of the right-click menu that runs by itself (all but Replace), each with its icon, its key and, when off, its reason. Type words to filter by the label or the id.

| Key | In the list |
| --- | --- |
| `Down`, `Up` | Move through the list and wrap round. |
| `Enter` | Run the active command. With a `/` in the field, `Enter` never sends a request. |
| `Esc` | Close the list for this text. A second `Esc` with an empty field leaves the bar. |

"No such command" shows when no command matches.

### Improve

Improve sends a request with no words about the selection. Claude answers with variants. With nothing selected you see "Select an element first". Run it from the `/` list or from the Claude control of the action bar.

### The action bar

The action bar sits above the selection. It shows the element's name with its component icon (or "N elements"), then:

- inside a thing of the board, that thing's actions (Put back, Use, Discard, Compare with the element; see [board.md](board.md));
- **Ask Claude**, which puts the cursor in the ask bar;
- Duplicate;
- Lock or Unlock (the one that applies);
- **More actions**, which opens the right-click menu at the button.

The bar is one tab stop: `Left`, `Right`, `Home` and `End` move between its buttons and go no further. An action that is off keeps its place, and its title says why. Press it and the reason shows over the canvas. The bar leaves while you drag, resize, pan or zoom, and comes back when you stop.

## The Claude tab

The Claude tab is in the right panel.

### Status

The top shows "Claude is listening", "Claude is working" or "Claude is not listening; requests wait." When it is not listening, "Start it in Claude Code:" is followed by the command and a copy icon ("Copy the command"; the toast says "Copied" or "Could not copy."). It also says "No requests open", "1 request open" or "N requests open". While a session is seen, the status is read again every half minute or so.

### Requests

Requests about the selection come first, under "About the selection". The rest are under "Other requests". A dropped request is not listed. A card shows:

- the elements ("On: ...") and how long ago it was sent;
- the text;
- a kind chip: Request, Improve, Ask Claude, Note for Claude or Reasons;
- the state: Waiting, Claude is on it, Answered, Not done or Dropped;
- Claude's closing words: "Done: <message>", "Done in the code." or "Claude could not do it: <reason>".

**Drop** stops a request while it still waits.

When elements changed after you asked, the card says "Out of date. The elements changed after this request." and offers **Ask again**. Ask again sends the same words with the same context and elements. If an element is gone, it says "Its elements are gone; select others to ask again."

With no request the tab says "No requests yet. Select an element and type in the bar under the canvas." and shows the key.

### Earlier

A finished request becomes one compact row with its end: "In Version N", "Applied", "Answered" or "Not done". A request still open, or with variants not applied yet, stays a card.

### Variants

An answer holds up to 3 variants. A variant has a label of up to 60 characters and up to 40 changes. A variant card shows:

- a number, its label, "1 change" or "N changes", and chips for what it sets;
- signs: "Applied"; "Out of date"; "Changes text" (applying drops words of the text there now); "Off-kit value" (a value is not a kit token);
- "Hover to see it on the canvas", or "On the canvas now";
- a check line: "Point at it or focus it to preview and check it.", "Checking...", "No problems found.", or the problems with their tones. When checks cannot run before Apply: "Its changes show after Apply; the checks run then." or "Some changes show only after Apply."

Point at a card or focus it to preview it on the canvas. The preview does not run while a mouse button is held, while a drag runs, or when Edit is off. A card that cannot be tried says why:

| Message | Meaning |
| --- | --- |
| Turn on Edit to try it. | You are in Preview. |
| Go back to now to try it. | An older version is shown. |
| Reading the elements... | The studio is still reading them. |
| Already like this: nothing to apply. | The elements already have these values. |
| Cannot be applied. | Followed by the reason: an element is gone or unread, it is locked, a value or text or format does not fit, a utility class is gone, a change appears twice, there are too many changes, or a prop is not in this context. |

Choose a card by click, `Enter` or `Space`. The foot of the tab says "Choose a variant to apply it." then "Apply is one undo step". It has **Discard**, which lets the choice go, and **Apply variant N**, which is off until a ready card is chosen and says "Applied" for a moment. The foot is hidden when there are no variants.

### The variant pill

When the selected element has an answered request with variants, a pill shows over the selection. It appears in Edit, in the Design lens, on the latest version.

| Control | What it does |
| --- | --- |
| Previous, "Variant N of M", Next | Flip through the variants, round the ends. `Left` and `Right` do the same. |
| Lay out on the board | Lays out every variant as things on the [board](board.md), as one undo step. It is not offered for a request that is out of date, about more than one element, whose change names an element outside the selection, or on an element whose code uses values of its section. |
| Discard | Closes the pill until the selection changes or Claude answers again. The request stays in the tab. |
| Apply | Applies the shown variant as one undo step. Off, with the card's reason, when it is not ready. |

The pill first holds the first ready variant on the canvas. Pointing at a card in the tab moves the pill to that variant.

## Suggestions

When the selected element looks like a component of your kit, Properties says "This looks like <Component> from the kit." with **Replace**. It does this for:

| Element | Kit component looked for |
| --- | --- |
| `button` | Button |
| `input` | Input, TextField, TextInput |
| `select` | Select |
| `textarea` | Textarea, TextArea |
| `dialog` | Dialog, Modal |
| `h1` to `h6` | Heading, Title |
| `p` | Text, Paragraph |
| `a` | Link |
| a styled `div` or `section` with its own background, radius and padding | Card, Panel, Surface, Box |

A deprecated component is never offered. Replace keeps the children and the props both components take. "Not kept: <names>." lists the rest. When no safe replacement exists, you see "It cannot be replaced safely here." and **Ask Claude**.

## Notes

A note is a short text pinned to an element, or to the whole draft. It is for you or for Claude. Notes are kept with the draft but never reach a build or a draft file. At most 500 notes, 2 000 characters each. A note follows its element across versions, and its pin shows on the canvas while the element is in the latest version.

### Add a note

Right-click an element and choose **Note…**. With no element, it is a note on the whole draft. The form is a dialog:

- the title "New note" (or "Edit note"), and "On <name>" or "On the whole draft";
- a text field, 4 rows, required, up to 2 000 characters;
- "For": For me or For Claude (not shown when you edit a note);
- Cancel and Save. Save is off while the text is empty.

`Enter` starts a new line. `Ctrl+Enter` (`Cmd+Enter`) saves. `Esc` cancels. On failure the form says "That did not work. Try again."

### A note for Claude

A note for Claude is also sent as a request (text cut to 1 000 characters). The toast says "Note saved and sent to Claude. See the Claude tab." or "Note saved, but the request to Claude was not sent." Deleting the note or marking it done drops a request that still waits. When Claude finishes the request, the note is marked done. The note's status reads "Waiting for Claude", "Claude is working on it" or "Done".

### The Notes pane

The Notes pane is in the left rail. It says "Notes" and "N open". Open notes come first, then done ones, each group oldest first. Pins are labelled N1, N2 and so on, in list order. The Add form at the top has a field, the "For" choice and **Add**.

A row shows "On <name>", "Was on <name>, which is gone" or "On the whole draft". Click it to select the element ("Select the element of this note"; "Not pinned: its element is not in this version" when it is not here). The buttons are **Edit**, **Done** ("Mark this note done; its pin goes away") or **Open again**, and **Delete**.

With none, the pane says "No notes yet. Right-click an element and choose Note… to pin one."

## Why this design

The Why pane is in the left rail, beside Layers, Insert and Notes. It has one card per section, in the order of the layout. A section the layout does not name goes after. A card shows:

- the section's name, which selects the section's root (off without an element);
- its reasons, with the first words in bold, and "Written by Claude";
- chips for the guideline ids ("Guidelines");
- a chip "May be out of date" when the section changed after the lines were written.

A section with no reasons says "No reasons are written for this section yet." and offers **Ask Claude for the reasons**. It then says "Asked. Claude answers when it is listening." until the answer comes. Claude writes the reasons in the section's `why/` file of the version.

The pane reads again when requests or builds change. It shows "Reading the reasons.", "The reasons could not be read." or "There are no sections to explain yet." The Why lens shows the same reasons as pins on the canvas; see [editor.md](editor.md).

## Messages of the Claude parts

| Message | When |
| --- | --- |
| Sent to Claude. | A request was sent. |
| Sent to Claude. The answer shows in the Claude tab. | Ask Claude on a finding. |
| Could not send the request. / Could not send the note. | The post failed. |
| Claude is not listening. Your request waits. | No session; run `/kitvas:edit <slug>`. |
