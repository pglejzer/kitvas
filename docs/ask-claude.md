# Claude from the studio

How you ask Claude from the editor: the ask bar, the Chat tab and its variants, several agents, watching the work, Improve, suggestions, notes and the reasons of a section.

Editing by hand, shortcuts and selecting are in [editor.md](editor.md). Saving and undo are in [history.md](history.md). The board, where variants can be laid out, is in [board.md](board.md). The Checks pane is in [checks.md](checks.md).

## How Claude answers

The studio, every edit by hand, the builds, the checks and the versions work with no account, no network and no model. Asking Claude needs your own Claude Code. kitvas has no API key and calls no model API: the work is done within your plan and its usage limits.

Open Claude Code in any folder on your computer, with kitvas installed, and trust the folder. It connects to every studio that runs on the computer by itself, with no command and no permission question. Your chat in the terminal stays free and does not fill with these messages. This also holds after `/clear`, and a studio that starts later is found within a few seconds. A session that was open before you installed or updated kitvas takes `/reload-plugins` once, or a restart.

One session takes the messages of a studio at a time, one message after another.

An older Claude Code, and Codex, Cursor, Gemini CLI or OpenCode (experimental), take messages once you run the edit skill, `/kitvas:edit <draft>`. The model is then set in that tool. See [other tools](other-tools.md).

With nobody listening, nothing can be sent. The field of the ask bar and of the Chat tab is off and says "Open Claude Code to ask for changes here". The model picker and the key hint are hidden, and Send is off. Every button that asks Claude is off too and says why. All of it turns on by itself when a session comes. Asking for the reasons of a section still works and waits for the edit skill (see [Why this design](#why-this-design)).

## A message

1. Select an element or a section. With [**Several agents**](#several-agents) on, you do not have to.
2. Write in the ask bar or in the Chat tab.
3. Pick the model (Haiku, Sonnet, Opus, Fable) and the effort (low, medium, high, extra high, max). Sonnet on medium is the default, and your choice is remembered.
4. Press `Enter`.

While Claude works, colours run round the element with a soft light, a sheen passes over it, and a pill above it says what it does now, for example "Claude is working: reading the page", with **Stop**. The steps are "reading the page", "reading the kit", "changing the page" and "checking the change". Before anyone takes the message, the pill says "Waiting for AI" and offers **Take back**.

The change then shows in the page. When it replaced or removed what you had selected, the element around it is selected. The pill and the message in the Chat tab offer **Keep**, **Undo** and **What to fix**. You can also go on working without pressing Keep. Until you decide, a still dashed ring stays on the element; select it to see the pill.

![The editor after a message to Claude: the revenue chart is now drawn as bars, Keep, Undo and What to fix are above it, and the Chat tab holds the message and Claude's answer](readme/chat.png)

- **What to fix** puts the cursor in the field, and your next words go on from that change. The ask bar's chip says "Goes on: <element>", and the Chat tab says "Goes on from: <words>".
- **Undo.** Each message's change is one undo step. `Ctrl+Z` takes it back and the message says "Undone"; `Ctrl+Y` brings it back and it says "Kept". If the page was edited in the same place since, you see "Not undone: the page was edited in the same place since."
- **While Claude works, the editor holds still.** Nothing can be selected, dragged, typed, undone, saved or sent, and the panels, the left rail and the pills at the top of the canvas are fainter. Scrolling, zooming, Preview, the Chat tab and **Stop** still work, and the Send button of the ask bar is Stop. This also holds while a message waits and a session listens. When the work ends, everything works again at once, with your selection where it was.
- **What Claude knows.** Each message starts with the code of what you chose and of the parts it is built from, an outline of the page, the kit, the project's decisions and the last 10 answered messages of the chat, with what you kept or undid. So "a bit darker" works as the next message. It does not read your chat in the terminal, and it knows a picture by its file name only.
- **Checks.** After its change Claude gets the studio's findings on what it changed, measured in the width cards open on the canvas, and mends what it broke before it answers.
- **Several looks.** Ask for them, for example "show me three looks of this heading", and you get variants.

A message cannot make a new screen or version, add an option, change a locked element or change another draft. Claude says why in one sentence, in your language: "Claude could not do it: <reason>". It also fails with the reason when the tool goes silent for 20 s; send it again.

## Several agents

The field of the Chat tab has a switch, **Several agents**. With it on, a message is about the whole page, or about your selection if you have one.

1. A lead agent shares the work out in one to four parts. Every part has its own agent, and they work all at once.
2. Each agent has its own colour: a glowing ring round its elements and a small tag, for example "Prices: changing the page".
3. The changes come onto the page one after another while you watch, and the agents write short notes to each other.
4. When all are done, the lead checks the whole page, fixes what does not fit together and answers.

**Keep**, **Undo** and **Stop** take the whole message. The model and effort you pick hold for every agent. Several agents use more of your Claude plan. The switch goes off after you send, and it is there only when Claude Code is the tool that listens.

An agent can also move whole sections into another order, also when it works alone.

## Watch the work

Under every message Claude works on there is **Watch the work**, later **How it was done**. It unfolds in the chat, for one agent or several, and shows:

- the time and tokens of the whole message;
- one row per agent, with its colour, what it says it is doing and its time;
- the agent's tokens and their share in percent;
- a line under the row that shows when the agent worked.

Press a row to see all the agent said, its steps, its changes with how many things are left to fix, and its notes to the others. The elements of its part flash on the page. One agent alone has no row. Its words and steps show right away.

The view shows what the agents write about their work. Claude Code does not hand over the model's own thinking. It is kept only while the studio runs.

## The ask bar

The ask bar is one line at the bottom centre of the canvas, in Edit on the latest version. It has a dot (the listening state), a chip with what is selected (the element's name, or "N elements"), a field, the model and effort, the key hint `Ctrl+K` (`Cmd+K`) and a Send icon. With nothing selected the field is off and says "Select an element to ask Claude". With [**Several agents**](#several-agents) on, the chip says "The whole page" and you can write at once.

`Ctrl+K` (`Cmd+K`) puts the cursor in the bar, also from another field. `Esc` in an empty field leaves it. `Enter` or the Send icon sends; `Shift+Enter` does not, nor does `Enter` while an input method is composing.

A message holds up to 1 000 characters and 20 elements. Longer text is cut: "Sent. The text was cut to N characters." If the post fails: "Not sent. Your words are kept."

Below 768 px the page is for viewing and comments, and there is no asking there.

### Commands with a slash

Type `/` first to see a list of commands: **Improve** first, then every action of the right-click menu that runs by itself (all but Replace), each with its icon, its key and, when off, its reason. Type words to filter by the label or the id.

| Key | In the list |
| --- | --- |
| `Down`, `Up` | Move through the list and wrap round. |
| `Enter` | Run the active command. With a `/` in the field, `Enter` never sends a message. |
| `Esc` | Close the list for this text. A second `Esc` with an empty field leaves the bar. |

"No such command" shows when no command matches.

### Improve

Improve sends a message with no words about the selection. With nothing selected you see "Select an element first". Run it from the `/` list.

### The action bar

The action bar sits above the selection. Its **Ask Claude** button puts the cursor in the ask bar, and is off while nobody listens. The rest of it is in [editor.md](editor.md#the-action-bar-and-the-variant-pill).

## The Chat tab

The Chat tab is the fourth tab of the right panel. At the top is the status: "Claude is listening", "Claude is working" or "No AI tool is connected". With none it adds "Open Claude Code in any folder and it connects by itself. In another tool, run the edit skill."

Below are the draft's messages, from the oldest to the newest. Each shows the element, how long ago it was sent, your words and pictures, the steps, the answer and the buttons. With none it says "No messages yet. Select an element and say what to change."

**Clear chat**, at the end of the status, removes the finished messages once you confirm it, and Claude starts afresh. What they changed on the page stays, and `Ctrl+Z` still takes it back.

At the bottom is the field, with "Add a picture", [**Several agents**](#several-agents), the model and effort, and Send. `Shift+Enter` starts a new line.

A message takes up to 4 pictures (PNG, JPEG, WebP, AVIF or GIF), added with the button, pasted or dropped. They are stored in the draft's version and can be used on the page.

### Variants

An answer can hold up to 3 variants. A variant has a label of up to 60 characters and up to 40 changes. A variant card shows:

- a number, its label, "1 change" or "N changes", and chips for what it sets;
- signs: "Applied"; "Out of date"; "Changes text" (applying drops words of the text there now); "Off-kit value" (a value is not a kit token);
- "Hover to see it on the canvas", or "On the canvas now";
- a check line: "Point at it or focus it to preview and check it.", "Checking…", "No problems found.", or the problems with their tones. When checks cannot run before Apply: "Its changes show after Apply; the checks run then." or "Some changes show only after Apply."

Point at a card or focus it to preview it on the canvas. The preview does not run while a mouse button is held, while a drag runs, or when Edit is off. A card that cannot be tried says why:

| Message | Meaning |
| --- | --- |
| Turn on Edit to try it. | You are in Preview. |
| Go back to now to try it. | An older version is shown. |
| Reading the elements… | The studio is still reading them. |
| Already like this: nothing to apply. | The elements already have these values. |
| Cannot be applied. | Followed by the reason: an element is gone or unread, it is locked, a value or text or format does not fit, a utility class is gone, a change appears twice, there are too many changes, or a prop is not in this context. |

Choose a card by click, `Enter` or `Space`. The row under the cards says "Choose a variant to apply it.", then "Apply is one undo step". It has **Discard**, which lets the choice go, and **Apply variant N**, which is off until a ready card is chosen.

When elements changed after you asked, the message says "The elements changed after this request." and offers **Ask again**, which sends the same words about the same elements. If they are gone: "Its elements are gone; select others to ask again."

### The variant pill

When the selected element has an answer with variants, a pill shows over the selection. It appears in Edit, in the Design lens, on the latest version.

| Control | What it does |
| --- | --- |
| Previous, "Variant N of M", Next | Flip through the variants, round the ends. `Left` and `Right` do the same. |
| Lay out on the board | Lays out every variant as things on the [board](board.md), as one undo step. It is not offered for a request that is out of date, about more than one element, whose change names an element outside the selection, or on an element whose code uses values of its section. |
| Discard | Closes the pill until the selection changes or Claude answers again. The message stays in the tab. |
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

A note for Claude is also sent as a message (text cut to 1 000 characters). The toast starts "Note saved and sent to Claude." and the answer shows in the Chat tab. If the message could not be sent: "Note saved, but the request to Claude was not sent." Deleting the note or marking it done drops a message that still waits. When Claude finishes, the note is marked done. The note's status reads "Waiting for Claude", "Claude is working on it" or "Done".

### The Notes pane

The Notes pane is in the left rail. It says "Notes" and "N open". Open notes come first, then done ones, each group oldest first. Pins are labelled N1, N2 and so on, in list order. The Add form at the top has a field, the "For" choice and **Add**.

A row shows "On <name>", "Was on <name>, which is gone" or "On the whole draft". Click it to select the element ("Select the element of this note"; "Not pinned: its element is not in this version" when it is not here). The buttons are **Edit**, **Done** ("Mark this note done; its pin goes away") or **Open again**, and **Delete**.

With none, the pane says "No notes yet. Right-click an element and choose Note… to pin one."

## Why this design

The Why pane is in the left rail. It has one card per section, in the order of the layout. A section the layout does not name goes after. A card shows:

- the section's name, which selects the section's root (off without an element);
- its reasons, with the first words in bold, and "Written by Claude";
- chips for the guideline ids ("Guidelines");
- a chip "May be out of date" when the section changed after the lines were written.

A section with no reasons says "No reasons are written for this section yet." and offers **Ask Claude for the reasons**. Reasons are not answered by the open session on its own, so it then says "Asked. Run /kitvas:edit in Claude Code for the answer." Claude writes them in the section's `why/` file of the version.

The pane reads again when requests or builds change. It shows "Reading the reasons.", "The reasons could not be read." or "There are no sections to explain yet." The Why lens shows the same reasons as pins on the canvas; see [editor.md](editor.md).

## Messages of the Claude parts

| Message | When |
| --- | --- |
| Sent to Claude. | A button that asks Claude sent its message. |
| Sent. The answer shows here. | Ask again sent the message. |
| Could not send the request. | The post failed. |
| Not sent. Your words are kept. | The ask bar or the Chat tab could not send. |
| Claude cannot take requests yet. | The studio cannot take messages yet. |
| Open Claude Code to ask for changes here | No tool is connected. |
| Claude is working. Press Stop to edit. | You tried to edit while Claude works. |
| A message takes at most 4 pictures. | You added more. |
| Not stopped: the message may be finished already. | Stop or Take back came too late. |
| Stopped. Its changes stayed because the page was edited since. | A stopped message had already changed the page. |
| The studio could not save your choice. Try again. | Keep or Undo failed. |
