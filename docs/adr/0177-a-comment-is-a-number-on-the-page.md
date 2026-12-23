# 0177. A comment is a number on the page

Date: 2026-12-23. Status: accepted (owner decision). Builds on ADRs 0077, 0105, 0175 and 0176. Plan 69.

## Context

The owner wanted comments people see without opening a list: numbers on the page, several on one element, a window of words when the pointer is on one, and a switch to hide them. A draft's own code is not trusted (ADR 0175), and until this day only the lens pins took the pointer in the frame (ADR 0077).

## Decision

- **The numbers are drawn in the frame,** in a closed shadow root like the pins, and take the pointer by the same rule. The frame is told an element, numbers and colours, nothing else.
- **The window, the menu and every word and name** belong to the page around the frame.
- **A comment knows which copy of a list's item it is about** (`{ id, item }`), as a selection does.
- **A number is the comment's place in the draft's list,** done ones counted, so list and page always agree. Deleting one moves the later ones down by one.
- **The switch is one screen's own** and lasts as long as its tab.
- **Below 768 px there is no window over the page.** A tap opens the list (ADR 0105).

## Turned down

- **The words in the frame.** The draft's code could read what guests write.
- **The numbers drawn by the page over the frame.** They would lag behind each scroll and need the place of every element all the time.
- **One mark with a count per element.** It does not say who wrote or how many wait.
- **A number kept for good in the file.** It leaves gaps after each delete, and it is a second truth beside the list.
- **The switch kept in kitvas's data folder.** A guest has none.

## Consequences

- Two overlays take the pointer now, and share one rule for it (`client/frame/page/overlay/own-pointer.ts`).
- The right click of the browser is gone on a shared page wherever an element is; outside every element it stays.
- A comment on an element that left the version has no number and says "Not in this version" in the list.
