# 0173. A talk with the AI in the editor, through the session the person has open

Date: 2026-12-22. Status: accepted (owner decision). Changes ADR 0056 in part (the person had to start `/kitvas:edit` for the studio to reach Claude; Claude edited the files itself; a request was a card, not a talk).

## Context

To reach Claude from the editor a person first had to type a command in Claude Code for each draft, and changes came back as edits of files by a session, with no undo of their own in the editor. The owner wanted to select an element, say what to change, see the work on that element, then keep the change, undo it or say what to fix. The owner also wanted to pick the model and the effort, and to have people of other tools thought of from the start.

## Decision

- The way in is the tool the person already has open. In Claude Code the plugin's hooks module (`hooks/`) joins the open session. It waits at every studio that runs on the computer for a message, starts one agent of that session for it on the picked model and effort, and gives it kitvas's own tools and nothing else (no shell, no files, no web). It runs beside the main talk. Its rules are `reference/editor-agent.md`; the words of a message are data.
- A message can ask for several agents, by a switch that is off until the person turns it on and goes off after each message. A lead reads the whole page and shares it out in one to four parts, by rule with no element in two of them. Each part has its own agent, all at once, and each is given only the sources of its part; the studio writes their changes one after another, and they leave each other short notes through it. Then the lead comes back once, over all the sources, to mend what does not fit together. It stays one message: one Keep, one Undo, one Stop. Its rules are `reference/editor-team.md`.
- The person can watch the work: what each agent writes before a step, its steps, changes, notes, time and tokens. The studio keeps it in memory only, and shows no figure that was not counted.
- The studio makes the changes, not the agent. The agent sends hunks of the draft's sources, and the studio applies them as edits, with the locks, imports and code checks an edit of the person passes. All changes of one message are one undo step of the page that asked. Undo puts back exactly what the message changed; when a place was edited since, it refuses and changes nothing.
- The default is Sonnet at medium effort. The person picks from Haiku to Fable and from low to max.
- The studio knows no vendor. A tool says its name and whether the model can be picked. It asks for the next message, tells its steps, sends a change and answers.
- Another tool does the same through the commands `kitvas inbox --tool` and `kitvas request`, started once by the person with the edit skill, and its own model is used. These stay experimental.
- Any open Claude Code session answers, whatever folder it is in: the agent of a message has only kitvas's tools and never touches files. One session answers a studio at a time; when it goes, the next takes over within half a minute. Its wait does not keep a studio running. A message whose tool went away fails after 20 s and keeps what it changed, to be undone or kept.
- While nobody listens nothing can be sent. While a message is at work the editor holds still: no selecting, editing, undo or save, and only looking around and Stop work. The owner's decision: two hands on one page do not work.

## Turned down

- **A direct call to a model's API.** It needs an API key and a second bill, which the owner forbids.
- **The studio starting `claude -p` by itself.** It would be a hidden session the person does not see, and the terms are unclear for a tool that runs Claude Code for people.
- **Channels (messages pushed into a session).** They are a research preview that needs a flag at every start.
- **Several agents for every message.** They use more of the person's plan, and one heading needs no lead.
- **Agents that share the whole page with no parts.** Two of them would change the same place at once.
- **The agent editing files with its own tools.** There would be no exact undo and no hold on locks, and a page that tricks the agent could reach past the draft.
- **A session answers only the studio of its own folder.** A person with Claude Code open in another folder sends a message and nothing happens.
- **Only the element at work is held.** The person and the agent would edit the same page at the same time.

## Consequences

- Hooks modules exist in Claude Code from 2.1.287; an older one keeps `/kitvas:edit`.
- Usage counts against the person's own plan.
- A new section, an option, a value shared between sections and pictures are not made here: the agent says so and names what to ask in the chat.
- Measured on 2026-12-22 on Sonnet at medium effort: a changed heading was on the page 2.3 s after it was sent, and an added icon answered in 8.6 s.
