# Checks

What kitvas checks in a draft. For the rest of kitvas, see the [README](../README.md).

![The Checks tab of a draft and the marks on the canvas](readme/checks.png)

`kitvas check <draft>` builds the latest version of a draft and checks it. It writes the result to `build/json/checks.json` in that version, and the screenshots to `build/shots/<state>-<width>.png`. Its flags are in [commands.md](commands.md). The checks of a kit itself (`kit verify`) are in [kits.md](kits.md).

The answer reads, for example, `Checked "<draft>" version 3: 2 to fix, 5 to review.` (or says there is nothing to fix or review). Each finding shows its severity, rule, place (file, line, column), element, option values (`columns=2`), message and hint. Findings you accepted are listed apart under "Accepted on purpose", with their reason. The answer also lists the checks that did not run, the notes, the screenshots folder and the path of `checks.json`.

## What a check runs

A check has seven parts. In `checks.json` each is marked `ran` or `skipped`.

| Part | What it reads |
| --- | --- |
| `build` | The build's own errors (esbuild, Sass). |
| `types` | The type check of the draft. |
| `ds` | The sources: use of the kit. |
| `a11y` | Accessibility, in the browser. |
| `ui` | Look, measured in the browser. |
| `ux` | Flow, in the browser. |
| `runtime` | The page at run time, in the browser. |

- Build and types: a build error is a finding of the rule `build/<source>`, with the text the tool wrote. A type error is a finding of a rule starting with `types/`. Only a type error under `src/` is `fix`; for a project kit, errors outside `src/` are dropped because `kit verify` checks them.
- Kit rules: these read the sources, not the page: imports only from the kit, plain controls where the kit has a component, colours and sizes written by hand instead of tokens, and, for a Tailwind kit, arbitrary or unknown classes. In the page, kit components are held to the kit's catalog: unknown props, bad values, missing props.
- The browser visit: the page is opened in a real browser at 390 by 844 px and 1280 by 900 px, in every state of the draft, and a screenshot is written for each state and width. It reads accessibility (axe), blank states, console errors and failed requests, and measures the layout for the `ui` and `ux` rules.
- The wide visit at 1920 by 1080 px: every check of a screen visits it, runs only the rules that look at width (see [Rules that run at other widths](#rules-that-run-at-other-widths)) and writes a screenshot for each state (`build/shots/<state>-1920.png`).
- The visits in between, at 600 by 960, 768 by 1024 and 1024 by 768 px: every check of a screen visits them, runs only the rules that look at width and writes a screenshot for each state and width.
- The reflow pass at 320 by 568 px: it runs in the 390 px visit and reads whether the page still fits a narrow screen.
- The text spacing pass: in the main visits the page is read again with line height 1.5, letter spacing 0.12em, word spacing 0.16em and paragraph spacing 2em, to measure `a11y/text-spacing`.
- The start page picture: the visit of the default state at 1280 px also writes `build/shots/card.webp`: the top 1280 by 1050 px at half size, for the studio's start page. If the capture fails, nothing is written.
- Tall pages: a page taller than 1800 px is shot in parts, kept in `build/shots/parts/`, and joined into the whole shot. Lazy images are loaded before the facts and the shot.
- Big pages: the rules look at the first 3,000 elements of a page. A note says when a page has more.
- Repeated findings: a rule reports at most 5 findings in one visit, and for findings caused by a kit component's own markup, one per component. One finding is kept for each rule, place and message; the states, widths and option values it was seen in are joined on it.

### `--deep`

`kitvas check <draft> --deep` does everything above, and adds:

- measured visits at 1440 by 900 and 2560 by 1440 px, where only the width rules run;
- stress passes in both main visits: the page held sideways at 844 by 390 px (`a11y/orientation`), short texts made much longer (`ui/long-text`), a long number such as `-1,234,567,890.12` put in each price and count (`ui/long-number`), motion that starts by itself (`a11y/motion`) and text over images (`a11y/contrast-on-image`);
- the followed links described under [Controls](#controls).

You can make every check of a project deep: set `check: deep` in `.kitvas/decisions.md`. Compose runs `--deep` before it hands over a final version. A craft board is never deep.

### Without a browser

The browser checks are skipped with a note, and the build, types and kit rules still run. The note says `a11y, ui, ux and runtime need Chrome, Edge or Chromium; none was found. Run "kitvas browser install".` When the build failed, it says `a11y, ui, ux and runtime need a page; the build failed.` kitvas downloads nothing unless you run `kitvas browser install`.

### A craft board

A craft board is visited at 390 and 1280 px only. Besides the build, types, `ds`, `runtime` and axe, only the craft rules run (`ui/icon-*` and `ui/logo-*`).

## Controls

- Under the pointer and with focus: at both widths every control is put under the real pointer and given keyboard focus, and its text is read in each state. At most 60 controls are tried. `a11y/state-contrast` reports a text under 4.5:1 (large text 3:1) when the pointer is over the control or it has focus. Under the pointer the fill that appears behind a row is read too, and `ui/hover-past-lines` reports one that sticks out past the lines beside it.
- Closed things opened: at both widths, at most 20 buttons that open something (a menu, a panel, a closed "details") are opened, read, and closed again. Text they show counts as on the page.
- Each control used once: at 1280 px, after everything that only reads the page, each button, group of toggles, select and search field is used once. At most 40 controls are used. `ux/dead-control` reports one that changes nothing a person can see. `ui/covered-popup` reports a menu, a list or a panel a press opened that is painted under other content. `ux/press-stopped` reports a button that left the page, and says how many controls after it were not used. Links and form submit buttons are never pressed.
- Forms filled: then at most 5 forms of the page (30 fields in all) are filled the way their fields ask: a field whose placeholder shows a format (`yyyy-mm-dd`, `12345`) gets a value in that format. `ux/form-refused` reports a field the browser refuses once filled that way, so a form that cannot be sent is found without sending it. The values are put back and nothing is typed or sent. A field whose placeholder shows no format, or one with a name in it (`d mmm yyyy`), is left alone. A note says how many forms were left out.
- Links followed, with `--deep`: last, at most 12 links the page handles itself (a tab, a route, a row that opens a detail) are followed, and the rules that measure the page run again on each view (axe does not). A finding seen only there starts with `After "<view>" is opened:`. A link to another site or to a new tab is never followed. A note says how many links were left out.
- The uses of a page (used once, forms, links) run once a state at 1280 px and never in an option's other values.

## Shared values and options

- Shared values: `ux/shared-unused` reads the sections and reports a value that no control sets or that no section reads.
- Options: the default combination is checked as always, then each value that is not an option's default is visited alone, then each pair of such values from two different options (never more than two at once), at 390 and 1280 px in the baseline state. Screenshots of these visits are named `<state>-<width>.<option>-<value>.png`, and `<state>-<width>.<option>-<value>.<option>-<value>.png` for a pair. A finding seen only with a value or a pair names it. `options/no-effect` reports a value whose pages look the same as the default's, and `options/unknown` a `data-opt-` selector in the SCSS that names an option or value the file does not declare.

## Severity

A finding is `fix` when it is wrong: a sourced threshold or plainly broken output. It is `review` when a person decides. Some rules are `mixed`: some of their findings are `fix` and some `review`. A finding caused by a kit component's own markup is always `review`, with the hint "This comes from inside the kit component <X>. Do not restyle it: use another variant or prop, or leave it as a note for the kit's owners." Every finding has a place, a message and a hint.

## The rules

`kitvas guidelines` lists the book: every rule of `a11y/`, `ui/`, `ux/`, `options/` and `edit/` with its mode, severity, basis, why, thresholds and sources. `kitvas guidelines <id>` shows one, and `--check a11y|ui|ux`, `--mode auto|deep|manual` and `--screen <kind>` narrow the list (flags: [commands.md](commands.md)). `ds/`, `runtime/`, `build/` and `types/` rules and the `a11y/` results of axe have no entry in the book. A book entry says whether its basis is a fetched source or a heuristic.

A rule is in one of three modes: `auto` (a tool runs it), `deep` (a tool runs it in `--deep` only), `manual` (the skill reads it by eye in the look step; no tool runs it).

In the tables, "Severity" is what a finding of the rule gets.

### Build and types

| Rule | Severity | What it asks for |
| --- | --- | --- |
| `build/<source>` | fix | The build failed at this place: fix the code, then check again. |
| `types/…` | fix under `src/` | A type error. Use only the props and values the kit lists. |

### Use of the kit (`ds/`)

| Rule | Severity | What it asks for |
| --- | --- | --- |
| `ds/foreign-import` | fix | Import only from the kit, `react`, the kit's icon package and the draft's own files. A comment or a text that reads like an import from outside them counts too. |
| `ds/style-import` | fix | Do not import a style file in a section; `index.scss` already includes each section's styles. |
| `ds/not-in-catalog` | fix | Use a component the kit's catalog lists. |
| `ds/raw-control` | review | A plain tag stands where the kit has a component; use the component. |
| `ds/unknown-token` | fix | A `--kit-*` name is not a token of the kit. |
| `ds/raw-color` | fix | A colour is written by hand (hex, colour function, name); use a colour token. |
| `ds/raw-size` | fix when the value equals a token, review when it is off the scale | A spacing, radius or font size is written by hand. A kit with no tokens of that kind gets no size findings. |
| `ds/tailwind-arbitrary` | fix for an arbitrary colour, else review | A Tailwind class holds an arbitrary value; use a class from the theme. |
| `ds/tailwind-unknown` | review | A Tailwind class produced no CSS; check the spelling. |
| `ds/unknown-prop` | fix; no finding in a file the types check passed whole | A component gets a prop its catalog does not list. |
| `ds/bad-value` | fix | A prop gets a value it does not take; the message lists the allowed ones. |
| `ds/missing-prop` | fix | A required prop is missing. |

### The page at run time (`runtime/`)

| Rule | Severity | What it asks for |
| --- | --- | --- |
| `runtime/blank` | fix | A state shows nothing. Every state shows something, at least a line saying there is nothing to show. |
| `runtime/page-error` | fix | The page threw an error nobody caught. |
| `runtime/console-error` | fix | The browser logged an error while showing the page. |
| `runtime/console-warning` | review | The browser logged a warning. |
| `runtime/request-failed` | fix | A file could not be loaded. Put it in `src/img/` and refer to it as `../img/<file>`. |

### Accessibility (`a11y/`)

Any rule id of the axe engine (`a11y/<axe id>`) is a finding too: `fix` for a critical or serious impact, else `review`, and `review` when it comes from a kit component's own markup. Its message is axe's own help text.

| Rule | Severity | What it asks for |
| --- | --- | --- |
| `a11y/reflow` | fix | At 320 px wide the page does not scroll sideways, apart from tables, code and media. |
| `a11y/text-spacing` | fix | Text stays whole and apart from its neighbours when line, letter and word spacing are widened. |
| `a11y/focus-visible` | fix | Every element that takes keyboard focus shows that it has it. |
| `a11y/focus-hidden` | mixed | A fixed or sticky bar does not cover the element that has focus. |
| `a11y/focus-order` | review | Focus moves through a column from top to bottom, never back up. |
| `a11y/control-contrast` | mixed | The border or fill of an input, select, checkbox, radio or switch has at least 3:1 contrast. |
| `a11y/graphic-contrast` | fix | A graphic with no text of its own (an icon, a logo, a drawn image) has at least 3:1 with what is behind it, read from its pixels. |
| `a11y/focus-contrast` | fix | A custom focus ring has at least 3:1 with what is next to it. |
| `a11y/contrast-unsure` | review | Text over an image, gradient or overlay, and a symbol a tool cannot measure, is to be checked by eye. |
| `a11y/state-contrast` | fix | A control's text keeps 4.5:1 (3:1 for large text) under the pointer and with keyboard focus, also when the control is on. |
| `a11y/error-text` | fix | A field in an error state has error text linked with `aria-describedby` or `aria-errormessage`. |
| `a11y/autocomplete` | review | A field about the person (name, email, phone, address, card) names its purpose with `autocomplete`. |
| `a11y/orientation` (deep) | fix | The page works upright and sideways and does not lock itself to one orientation. |
| `a11y/motion` (deep) | review | Motion that starts on its own and goes on for more than a few seconds can be paused, and stops when the person asks for reduced motion. |
| `a11y/contrast-on-image` (deep) | fix | Text over a photo or gradient keeps 4.5:1, or 3:1 for large text (24 px, or 18.66 px bold from weight 700). |

Manual entries, read by eye: `a11y/drag-alternative` (anything done by dragging can also be done with a click, a tap or a key) and `a11y/redundant-entry` (do not ask for the same information twice in one flow).

### Look (`ui/`)

All `review` unless noted.

| Rule | Severity | What it asks for |
| --- | --- | --- |
| `ui/page-overflow` | fix | The page does not scroll sideways. |
| `ui/clipped-text` | mixed | Text is never cut off by its box. |
| `ui/heading-gap` | review | A heading sits closer to the content under it than to the group above. |
| `ui/edge-gap` | review | Text keeps at least 16 px from the screen edge on a phone (390 px). |
| `ui/stray-edge` | review | A block a few pixels off its column's left edge looks like a mistake. |
| `ui/card-sizes` | review | Cards in one row have the same height (within 8 px). |
| `ui/orphan-card` | review | Avoid a card grid whose last row holds a single card. |
| `ui/nested-frame` | review | Do not put a card inside a card. A frame that holds only a picture (an image, a background picture, `svg`, video, canvas), the frame of a control, and a small mark such as an avatar or a chip are not cards. |
| `ui/triple-frame` | review | Mark a box with one cue, not a border, a shadow and a fill together. |
| `ui/shadow-count` | review | At most four different shadows on a page. |
| `ui/sticky-chrome` | review | Fixed and sticky bars take no more than a fifth of the screen height. |
| `ui/section-edges` | review | The sections of a page start their content at one shared left edge (needs 3 sections). |
| `ui/sticky-gap` | review | Bars that stick to the top meet each other, with no gap of 1 to 64 px. |
| `ui/browser-scrollbar` | review | A row of links or buttons, up to 96 px high, that scrolls sideways does not show the browser's scrollbar. |
| `ui/frame-on-edge` | review | A framed box does not start or end on the line where the ground changes (within 8 px). |
| `ui/hover-past-lines` | review | What a row is filled with under the pointer ends where the lines beside it end (1 px of slack). |
| `ui/faint-divider` | review | A 1 px dividing line has contrast of at least 1.1:1 with its ground. |
| `ui/font-missing` | review | Every font the page's text asks for first is available. |
| `ui/line-length` | review | A paragraph holds at most 80 characters per line (45 to 90 is comfortable). |
| `ui/line-height` | review | Body text of three lines or more has a line height of 1.3 to 1.8. |
| `ui/heading-line-height` | review | Wrapped headings keep a line height of 1.0 to 1.35. |
| `ui/text-size` | review | On a phone, paragraphs are at least 14 px and no text is under 12 px. |
| `ui/type-sizes` | review | At most five font sizes. |
| `ui/type-weights` | review | Two or three font weights. |
| `ui/heading-scale` | review | Heading sizes step apart by at least 1.1, and the top heading is at least 1.5 times the body. |
| `ui/centered-text` | review | Do not centre blocks of three lines or more. |
| `ui/justified-text` | review | Do not justify text. |
| `ui/many-large` | review | At most two large elements in one section on the first screen. |
| `ui/flat-hierarchy` | review | Use more than one size and weight of text, so the page has an order. |
| `ui/hue-count` | review | About two main hues and two supporting ones, plus neutrals (at most four). |
| `ui/image-distorted` | review | An image keeps its own proportions or is cropped with `object-fit`. |
| `ui/placeholder-media` | review | No plain grey boxes where images belong. |
| `ui/wireframe` | review | A finished page does not look like a wireframe. |
| `ui/upscaled-image` | review | A raster image is at most 1.25 times as wide or tall as its file. |
| `ui/stretched-field` | review | At 1280 px or wider a text field, text area or select is at most 640 px wide. |
| `ui/wrapped-action` | review | A button's visible label stays on one line at every width. |
| `ui/narrow-column` | review | A block of three or more lines has at least 25 characters on its longest line. |
| `ui/broken-word` | review | No line ends in the middle of a word. |
| `ui/squeezed-column` | review | Table columns take the width their content needs. |
| `ui/covered-popup` | fix | A menu, list or panel a control opens is drawn on top of the page. |
| `ui/overlap-after-use` | review | Text that moves when a control is used does not land on other text. |
| `ui/long-text` (deep) | review | Short texts (under 40 characters, made three times longer) still fit. |
| `ui/long-number` (deep) | review | Prices, totals and counts still fit when the number gets long. |
| `ui/transition-all` | review | A transition names its properties, never `all`. |
| `ui/image-size` | review | Images carry their size (width and height, or an aspect ratio). |

`ui/transition-all` and `ui/image-size` read the sources. The eleven manual entries are read by the skill in its look step and no tool runs them: `ui/squint`, `ui/few-sizes`, `ui/one-boundary`, `ui/real-media`, `ui/ground-colour`, `ui/mobile-text` (body text at least 16 px on a phone), `ui/real-copy`, `ui/brand-visible`, `ui/thumb-reach`, `ui/wide-screen` (dashboard and list screens use the window's width at 1920 px) and `ui/row-same-anatomy` (cards side by side in one row share one build).

A page captured for a rework gets `ui/no-viewport` (`fix`): the page sets a viewport meta tag.

### Icons and logos of a craft board

| Rule | Severity | What it asks for |
| --- | --- | --- |
| `ui/icon-grid` | fix | A new icon uses the same viewBox as the kit's icons. |
| `ui/icon-stroke` | review | It uses the same stroke width as the kit's icons (within 0.25). |
| `ui/icon-colour` | fix | It uses `currentColor` only (none and transparent are fine). |
| `ui/icon-small` | review | At 16 px no part is thinner than one device pixel. |
| `ui/logo-mono` | fix | A logo has a one-colour variant. |
| `ui/logo-small` | review | A logo stays legible at 32 px, with no part thinner than one device pixel. |
| `ui/logo-contrast` | fix | A logo has at least 3:1 against both a light and a dark ground. |

### Flow (`ux/`)

| Rule | Severity | What it asks for |
| --- | --- | --- |
| `ux/empty-region` | fix | A region that is empty in a state says so, and does not stay blank. |
| `ux/empty-next-step` | review | An empty state explains what belongs there and offers a next step. |
| `ux/loading-says-empty` | fix | A loading state never says nothing was found. |
| `ux/loading-indicator` | fix | A loading state shows that the system is working. |
| `ux/error-recovery` | fix | An error state gives a way to recover. |
| `ux/state-shift` | review | The header, navigation and footer stay put when the state changes. |
| `ux/one-primary` | review | A screen section has one primary action. |
| `ux/danger-primary` | review | A destructive action is not the main call to action. |
| `ux/button-text` | review | A button is named for what it does ("Save changes", not "OK"). A "details" summary is left out. |
| `ux/dead-control` | review | Every control changes something a person can see when it is used. |
| `ux/link-text` | review | A link's text says where it goes. |
| `ux/same-text-links` | review | Links with the same text lead to the same place. |
| `ux/same-name` | review | Buttons repeated in a list or table are named for their row. |
| `ux/hidden-nav` | review | On a desktop width the main navigation is visible. |
| `ux/current-page` | review | A navigation marks the page the person is on (every screen kind but a landing page; needs 2 links). |
| `ux/placeholder-text` | mixed | No placeholder copy is left in the page. |
| `ux/visible-label` | mixed | Every field has a label that stays visible. |
| `ux/fieldset` | fix | Radio buttons and checkboxes that answer one question sit in a group with a legend. |
| `ux/required-marks` | review | Required or optional fields are marked in one consistent way within a form. |
| `ux/label-position` | review | On a narrow screen the label sits above its field. |
| `ux/single-column` | review | A narrow form is one column of fields. |
| `ux/field-count` | review | A checkout or sign-up form asks for at most 8 fields. |
| `ux/input-type` | review | A field uses the input type that matches what it asks for. |
| `ux/submit` | review | A form with fields has a button that submits it. |
| `ux/error-wording` | review | An error text says what is wrong and how to fix it, in more than one word. |
| `ux/broken-anchor` | fix | A link to a place on the page points at an id that exists. |
| `ux/keeps-input` | fix | An error never clears what the person typed. |
| `ux/press-stopped` | review | A button changes the page it is on; only a link leads to another page. |
| `ux/form-refused` | fix | A form filled the way its fields ask can be sent. |
| `ux/paste-blocked` | fix | Fields allow pasting. |
| `ux/autofocus` | review | Nothing grabs focus by itself when the page opens. |
| `ux/shared-unused` | fix | A shared value is set by a control and read by a section. |

`ux/paste-blocked` and `ux/autofocus` read the sources. The twelve manual entries are `ux/error-says-fix`, `ux/confirm-destructive`, `ux/validate-late`, `ux/one-question`, `ux/toggle-immediate`, `ux/success-feedback`, `ux/headings-specific`, `ux/front-load`, `ux/guest-checkout` (checkout screens only), `ux/listing-card-minimum` (list screens only), `ux/available-first` (list screens only) and `ux/late-content-room`.

A rework draft adds three rules:

| Rule | Severity | What it asks for |
| --- | --- | --- |
| `ux/protected` | fix | An item you asked to keep is missing. An item that shows once you open a menu or a disclosure counts as on the page. An item that names widths is asked for at those widths only. Put it back, or take it off the protected list. |
| `ux/before-problems` | review | A problem of the original is not gone. The hint says how many times it was on the original and is on the version. |
| `ux/action-now-link` | review | A control that does something on the original's page is only a link to another address here. Build what it opens or does; keep the link only if the original leads away too. |

The score counts broken output only: text that is cut, overflows or cannot be read, pictures that are distorted, targets too small, names. A rule about taste in arrangement (frames in frames, centred text, the number of sizes, hues or shadows, card sizes, section edges and the like) is marked `composition` in the book. It counts neither as fixed nor as left, `ux/before-problems` does not ask about it, and "Problems in the original" does not count it. `problems.json` still holds every finding, so a draft made before is scored the same when it is computed again.

### Options and locks

| Rule | Severity | What it asks for |
| --- | --- | --- |
| `options/no-effect` | review | A value whose pages look the same as the default's at both widths. Make it change something, or take it out of `options.json`. |
| `options/unknown` | fix | A `data-opt-<id>` selector in the SCSS names an option or value that `options.json` does not declare. |
| `edit/locked-changed` | fix | A locked element's source differs from the text kept when you locked it (whitespace is ignored; moving an ancestor is no change). If the element is lost, the message says `The locked element <id> was not found.` The studio offers Restore; nothing is reverted by the check. |

### Rules that run at other widths

At 600, 768, 1024 and 1920 px and at the deep widths only these 14 rules run: `ui/page-overflow`, `ui/clipped-text`, `ui/line-length`, `ui/card-sizes`, `ui/upscaled-image`, `ui/stretched-field`, `ui/wrapped-action`, `ui/narrow-column`, `ui/section-edges`, `ui/frame-on-edge`, `ui/sticky-gap`, `ui/browser-scrollbar`, `ui/broken-word` and `ui/squeezed-column`.

## `checks.json`

`build/json/checks.json` holds the result of the last check of the version.

| Field | Holds |
| --- | --- |
| `schemaVersion` | 1. |
| `slug`, `version` | The draft and the version checked. |
| `checks` | The seven parts, each `ran` or `skipped`. |
| `summary` | `fix` and `review` counts, and `waived` when something was dismissed. |
| `browser` | The browser used, or null. |
| `notes` | The notes of the check. |
| `shots` | Each screenshot: `state`, `width`, `file`. |
| `findings` | The findings. |
| `waived` | The dismissed findings, each with its reason. |
| `deep` | Present for a deep check. |
| `rework` | For a rework draft: `fixed` and `left`, the original's problems gone and not gone. |

A finding holds `check`, `rule`, `severity`, `file`, `line`, `column`, `element`, `message`, `hint`, `states`, `widths` and `options`.

## The Checks pane

In the studio the Checks tab of a draft holds the findings of the last check. Marks on the canvas show where each one is; the Checks lens in the editor shows a pin for each finding ([editor.md](editor.md)). Live findings while you edit are also in [editor.md](editor.md).

At the top, "Show findings" has four choices, each with a count: All, To fix, To review and Dismissed. The count on the tab is the count to fix. Below, the findings sit in groups: "N to fix", "N to review", "Dismissed (N)" and "Passed". Under the counts, "Also at other widths and states" lines point to findings in other states and widths ("<state> at <width> px: N to fix, M to review", at most three links, then "and N more places").

### Run again

The pane starts the full check, the same as Save version does. The button reads "Run again", "Run the full check" before a first run, or "Running…" while it works, when it is off. The pane says "Not checked yet." before a first run, and later "Full check ran <just now, N minutes, N hours or N days> ago", refreshed every 30 seconds. When the check is done it says "The full check is done. Its findings are below." If it fails: "The full check did not finish. The findings below are from before."

### A finding card

A card shows the number of its mark on the canvas, a short name ("Text contrast is too low", "The target is too small", "Colour written by hand"), "<element> in <section>", the details, and a row of evidence (a ratio against what is needed, a size against 24 by 24 px, a width in a box, the nearest token, a sample of text). "Details" opens the file and line, the sources ("Read more:") and whether the rule is a kitvas heuristic or "Based on published guidance." A finding seen with option values carries a chip such as "Columns: 2".

The foot has two buttons: **Use <token>** when a kit colour is near (then **Ask Claude** is a small icon on the card), otherwise **Ask Claude**; and **Show on canvas**.

- **Show on canvas** selects the element, scrolls to it and flashes it. For a finding seen with option values, it first sets those options.
- **Use <token>** appears in Edit on the latest version, when the finding has an element and a kit colour is near. It sets the colour to the token as one undo step. If it cannot, it says "Could not read the element. Try again." or "The studio cannot find where this colour is written. Ask Claude."
- **Ask Claude** sends a message about the element. The toast starts "Sent to Claude." and the answer shows in the Chat tab. The button is off for that finding afterwards. See [ask-claude.md](ask-claude.md).

### Dismiss a finding

The eye-off icon in the card's head dismisses a finding with a reason: "Fine as it is", "The kit's own look" or "False alarm" (each saves at once), or "Other…", which opens a field. A reason is required ("Write a reason.") and has up to 300 characters ("A reason can have up to 300 characters."). `Esc` closes the row.

A dismissed card moves to the Dismissed group at once and shows "Dismissed: <reason>" with **Restore**, which puts it back. A draft keeps at most 500 waivers; past that the studio says "Too many findings are dismissed already." If saving fails: "The change was not saved."

## Waivers

A finding you dismiss, with a reason, is kept in the draft's `waivers.json`. It is listed with its reason in `checks.json` under `waived`, counted in `summary.waived`, and left out of the findings and of the `fix` and `review` counts. It is not marked on the canvas and is not counted by `kitvas check`.

- A waiver on an element is kept only while the build has that element. A finding with no element is waived only by a waiver with none.
- When an element is renamed, its waiver follows it to the latest version.
- A waived finding is never counted as a fix in the log of fixes.

## The log of fixes

Each check compares its findings with the last check of the same version, and each whole `kit verify` with the last one of the kit. kitvas keeps the problems a round fixed in `.kitvas/fixes.jsonl`: the rule, the place and the lines that changed. The same problem is found by rule and element, else by rule and file, never by line. A problem counts as fixed only when a file it points to changed, and nothing is recorded:

- after a failed build, or a failed schema in `kit verify`;
- when the two checks did not run the same checks (one with a browser, one without, or one deep);
- for `kit verify --only`;
- across `kit compile`.

The file keeps the last 5,000 fixes, stays on your computer and is never sent. It is how the makers of kitvas find the fixes that repeat and turn them into rules (ADR 0110).
