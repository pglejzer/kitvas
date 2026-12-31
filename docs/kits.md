# Your design system

A kit describes one design system: components, tokens and icons. The rework and craft skills look for yours first (`kitvas kit detect`) and offer to learn it before they fall back to the built-in kitvas UI kit. For the rest of kitvas, see the [README](../README.md).

This page covers the built-in kit, learning a kit from each kind of source, checking it with `kit verify`, and what a kit holds. The conversation of `/kitvas:learn` step by step is in [skills.md](skills.md). Every flag of `kitvas kit` is in [commands.md](commands.md). The checks of a draft are in [checks.md](checks.md).

## The built-in kitvas UI kit

`kitvas-ui` is the only built-in kit. It carries the studio's own look, is MIT-licensed, and uses the typeface Figtree (SIL OFL). It is the kit of a project that sets none, and the one used when no learned kit exists. `kitvas kit use <id>` changes it.

- Components: 112, in the groups action, typography, layout, input, navigation, overlay, feedback and display.
  - action: Button, IconButton, Link.
  - typography: Text, Heading, Kbd, CodeBlock.
  - layout: Stack, Grid, Card, Island, Group, Row, Separator, Bar, Inverse, Band, Container, PageHeader, AppShell, TimeGrid, Splitter, Kanban.
  - input: Input, Textarea, Search, Select, DateField, Stepper, Checkbox, Radio, Switch, Slider, SegmentedControl, FieldGroup, DateRange, RangeSlider, Combobox, Calendar, SlotGrid, FileField, CodeField, TagsField, PasswordField, TimeField, Rating, ColorField, ChoiceCards.
  - navigation: Tabs, Nav, NavDrawer, Menu, Breadcrumbs, Pagination, Steps, ContextMenu.
  - overlay: Dialog, Popover, Tooltip, Toast, Drawer, Toaster, CommandPalette, HoverCard, Tour, Confirm, Lightbox, Consent.
  - feedback: Alert, Skeleton, Progress, EmptyState, Spinner, Ring.
  - display: Icon, Badge, Price, ProductCard, ProductRow, ScaleRange, PromoTile, List, Gallery, Carousel, Disclosure, Reveal, RevealText, Marquee, Chip, Pill, Count, Dot, Swatch, Avatar, Picture, Table, Timeline, Message, Meter, Stat, Figures, LineChart, BarChart, SplitBar, DescriptionList, Tree, AvatarGroup, Compare, CountUp, Quote, DonutChart, Heatmap.
- Sizes and states: controls come in `sm` (28 px, the default), `md` (36 px) and `lg` (44 px). Every control has rest, hover, focus, pressed and disabled looks; a field also has an invalid look.
- Display pages: for landing pages and hero sections the tokens go further, with text of 64, 80, 96 and 128 px (`--kit-font-size-6xl` to `-9xl`), weight 700 (`--kit-font-weight-heavy`), line height 1.05 (`--kit-line-height-display`), radii of 24 and 40 px, spaces of 128 and 160 px (`--kit-space-128`, `--kit-space-160`) and a 56 px control height (`--kit-size-control-xl`). A page lifts a part with the two public shadows, `--kit-shadow-pop` and `--kit-shadow-frame`.
- Motion: durations of 720 and 1400 ms (`--kit-motion-reveal`, `--kit-motion-drift`) beside the 140, 240 and 560 ms ones, three easings (`--kit-ease-out`, `--kit-ease-emphasis`, `--kit-ease-in-out`), the keyframes `kit-fade-in`, `kit-rise-far`, `kit-scale-in`, `kit-marquee`, `kit-spin` and `kit-draw` (no timing in them), and `Marquee`, a looping strip with a pause button. A person who asks for reduced motion gets none of it.
- Icons: 137 in all, the studio's own and more made for product screens, among them a phone call, sport and repair (`bike`, `helmet`, `ski`, `wrench`) and two social networks (`facebook`, `instagram`).
- Menus, photos and prices: an item of `Nav` can hold places under it (`items`, one level), which `variant="row"` opens from a small button and `variant="list"` shows indented. `Picture` takes `focus` (the point that stays in view), `zoom` and `ground="blend"` for a product photographed on white that lies on a coloured ground; on a dark ground use `ground="white"`, and `ground="cutout"` is for a picture with a see-through ground of its own, which stands on the page with no box behind it. `Price` goes up to `2xl` and `3xl` for a price that leads a screen. `Lightbox` shows one photo of a set large over the page, with previous, next, a count and the arrow keys; `onPress` makes a whole `Picture` the button that opens it, and `ratio` also takes `2/1`, `own` (nothing cropped) and `fill` (as high as the text beside it).
- Lists, sizes and language: `Table` with `stacked` turns each row into a block on a phone, and `rowHeader` on a column makes its cells name their rows for a screen reader, as a stacked table's first column does already. `Heading` takes `wideSize` (from 1280 px) beside `phoneSize`, `Grid` takes `tabletColumns` up to 4 and `phoneColumns` up to 3, `Carousel` takes `itemWidth="xl"` for texts such as opinions, and `List` takes `marker="none"`. `IconButton` takes `variant="solid"`, the accent fill, for a main action where only an icon fits. `Disclosure` takes `mark="chevron"`, a chevron before the question in place of the plus at the row's end, for a row whose end holds a control of its own; its question is bold. Every `Disclosure` unrolls and folds smoothly, except under reduced motion. `NavDrawer` with `upTo="tablet"` shows the menu button on a tablet too; its `closeLabel` and the `externalNote` of `Link` hold the hidden words in the page's language.
- Cookie consent: `Consent` is a small window that asks a visitor to accept all, reject all or customize, without blocking the page; its words can be in the page's language. It takes `open` (the page can open it again, for example from its footer), `groups` (each with `use`: `always`, `choice` or `none`, and its `cookies`, each with `name`, `time` and `about`, drawn as short rows; the row of a `none` group shows `noneLabel`), `allowed` and `onAnswer`; the window steps aside while the dialog with the groups is open and comes back if that closes without an answer. That dialog keeps its height and its scrollbar's room, so nothing moves as a group opens or closes, and up to 480 px wide it takes the whole screen, title at the top and buttons at the bottom. It stores nothing and blocks no cookies, which is the work of the real site.
- Themes: ten, listed below.

### The ten themes

A draft offers them through its `theme` option. Each theme has one token file in the kit's `json/` folder.

| Theme id | Label |
| --- | --- |
| `light` (the default) | Light |
| `dark` | Dark |
| `light-teal` | Light, teal |
| `dark-teal` | Dark, teal |
| `light-coral` | Light, coral |
| `dark-coral` | Dark, coral |
| `light-rose` | Light, rose |
| `dark-rose` | Dark, rose |
| `light-festive` | Light, festive: red, fir green and gold |
| `dark-festive` | Dark, festive |

## Learning a kit

kitvas can learn from:

| Source | Meaning |
| --- | --- |
| `npm:<package>` | A React design-system package already installed in your project, public or private, with or without types. |
| `repo:<folder>` | A folder of your own React components that kitvas can build, in TypeScript or JavaScript. |
| `code:<folder>` | The code of your components, templates or styles, in any technology or none. |
| `code:npm:<package>` | An installed component package of another technology. kitvas compiles it with no agent. |
| `figma:<url>` | A Figma design link, read through your own Figma MCP. |
| `web:<url>` | A website, up to 5 pages. |
| `images:<folder>` | Screenshots. |

To set one up:

1. If it is a package, install it in your project yourself. kitvas never installs a design system. When a package is missing, kitvas gives you the install command and stops.
2. Run `/kitvas:learn`. A folder (`repo:`, `code:`, `images:`) may lie outside the project Claude Code is open in: give it as `../design-system/src/components` or as an absolute path. Give the folder of the components, not the whole repository. The kit lives in `.kitvas/kits/<id>/`; commit it to share it with your team.
3. `kitvas kit verify <id>` checks the kit. `/kitvas:learn` fixes what it reports.
4. `kitvas kit use <id>` makes it the project's kit. `/kitvas:learn` offers it when `schema`, `imports` and `types` passed, then opens the kit's page in the studio.

What craft adds goes to `.kitvas/additions/<kit-id>/`, next to the kit, never into the kit's package.

#### One folder for the kits of many repositories

You do not need to open Claude Code in each project. Make an empty folder, open Claude Code in it and run `/kitvas:learn`. Give the path of each design system's components, for example `../design-system/src/components`. Every kit is kept in that folder's `.kitvas/`, so all of them are in one place. kitvas reads the other project's packages, tsconfig and styles from where they are and writes nothing there. Claude Code asks before it reads outside the folder; `/add-dir <folder>` stops the question. If a package is missing, install it in that project yourself.

### What you are asked

With no source named, `/kitvas:learn` asks at most two things in one message: the source and the kit id. For `code` of more than 30 components (a folder of `.vue` files aside) it also asks the scope: the core (about 30 components), which is the default, or everything. An `npm` or `repo` source has no scope: kitvas reads every component, up to five minutes for a large system. If the kit id exists, you are asked for another id, or offered the existing kit for adding components. What you type and what it asks are in [skills.md](skills.md).

### An npm package or a folder of your components

Tailwind 3 and 4 are supported; the major version of `tailwindcss` decides the build. Tailwind 2 or older is refused. The package needs React 18 or newer. If `imports` fails for a reason kitvas cannot fix in the kit, `/kitvas:learn` offers a `code` kit instead.

`kitvas kit compile <id>` writes every component of the package or folder with its props, parts, state, one example opened in a browser, the helpers and the shared style props, with no agent. Run it again after the package or folder changed; it replaces the examples. `kitvas kit show <id>` lists the components and gaps, and `kitvas kit exports <id>` says how many the package offers and how many the kit lacks. The compile also reads tokens from the theme its pages show, when the kit has none. One agent then writes what compile cannot read: other themes, icons, fonts, breakpoints and what the compile names as open, and tokens only when it found none. A second kind of agent, only when you ask, fills the descriptions and props the types leave open. For a website kit, run `kitvas kit scan <id> --url <address>` first.

### A kit from code in any technology

Drafts are written in React. When your components are written in anything else (`.vue` files aside, see below), `/kitvas:learn` reads their code as text and writes each one again in React, with your own names and values. Nothing of your project is built or run.

```bash
kitvas kit new acme --from code:src/components
```

- Each component in the kit says which of your files it came from (`project`). A hand-off writes the result back in your project's technology and points at your own component.
- For every example the agent also writes the component's own markup as your code draws it, in `originals/`. kitvas compiles your real style files, draws that original in its own browser beside the copy and compares the two in numbers: sizes within half a pixel, every other value to 0.01, the hover, focus and pressed looks too, and at 390 px when the styles have a width breakpoint. Then it compares them as pictures. `kitvas kit verify <id>` reports each value that differs, and the agent fixes it.
- A copy may not match the original in every detail. Before it starts, `/kitvas:learn` tells you so. To have each copy checked against the real thing, give the address of your running app (a local one counts), a page that shows the components, screenshots or a Figma file. You may give them later: `/kitvas:learn` compares and fixes the kit you have, without a new conversion (`kitvas kit scan`, `kitvas kit images`, `kitvas kit crop`). Learning is never refused for lack of them; the report says what was not compared.

The kit records the files of each component. When they change, `kitvas kit detect` and `kitvas kit show` name the component as out of date ("Out of date, its project files changed"), and `/kitvas:learn` converts only those again.

### What the compiler was measured on

To check each copy of an Angular component, kitvas starts the installed package in an offline browser page and compares what it draws with what the copy draws: at rest, on hover, press and focus, and after a click, with what the click opens.

| Library                 | Framework  | Components that match the package | Agent |
| ----------------------- | ---------- | --------------------------------- | ----- |
| Angular Material 22.3.0 | Angular 22 | 181 of 181                        | none  |
| PrimeNG 22.1.6          | Angular 22 | 301 of 301                        | none  |
| NG-ZORRO 22.2.1         | Angular 22 | 330 of 332                        | none  |
| Angular Material        | Angular 21 | 180 of 180                        | none  |

Each row counts every component kitvas compiled from that version of the package, so Angular Material has 181 on Angular 22 and 180 on Angular 21. The row for Angular 21 is older: it was measured before copies were compared after a click. In NG-ZORRO, a suggestion list opened without its field differs, and an empty notification container draws nothing in the package either, so there is nothing to compare.

An Angular compile takes from about a minute and a half (Angular Material) to four minutes (PrimeNG) on a laptop. It uses no agent, so the compile itself takes nothing from your Claude plan. Building drafts with the kit does run Claude.

A draft runs a Vue package's own code, and `kitvas kit verify` draws each component's example with Vue itself and compares the two. These were measured on 24 and 25 December 2026 with no agent.

| Library                    | Compared with Vue, and equal |
| -------------------------- | ---------------------------- |
| Vuetify 4.3.5              | 219 of 221                   |
| Element Plus 2.14.9        | 121 of 121                   |
| PrimeVue 4.5.5             | 113 of 120                   |
| Naive UI 2.45.3            | 149 of 152                   |
| Quasar 2.37.0              | 118 of 122                   |
| Ant Design Vue 4.2.6       | 130 of 136                   |
| Vant 4.10.2                | 100 of 100                   |
| Arco Design Vue 2.59.0     | 129 of 129                   |
| Varlet 3.20.12             | 89 of 90                     |
| Vuestic UI 1.10.3          | 105 of 107                   |
| Headless UI for Vue 1.7.23 | 43 of 44                     |

Every component that was compared matches. The rest were not compared: they draw nothing by themselves or only inside their holder. A compile took from about 3 to 6 minutes for the four measured by the clock (Vuetify 354 s, Naive UI 236 s, Element Plus 215 s, PrimeVue 202 s).

A React package needs no copies, because a draft uses the package itself. There `kitvas kit compile <id>` writes the component part of the kit with no agent: every component, its props with their values, and an example. It opens each example in a browser and keeps one that draws.

| Library                             | Components with an example that draws |
| ----------------------------------- | ------------------------------------- |
| Material UI 9.6.0                   | 141 of 141                            |
| Carbon 1.121.0                      | 309 of 309                            |
| Radix Themes 3.3.0                  | 130 of 130                            |
| Fluent UI 9.75.3                    | 221 of 221                            |
| Ant Design 6.7.2                    | 147 of 148                            |
| Mantine 9.8.1                       | 294 of 295                            |
| shadcn/ui, from a project's folder  | 356 of 356                            |
| Primer 38.47.0                      | 241 of 241                            |
| Chakra UI 3.38.0                    | 739 of 739                            |

These are nine of the 18 React systems measured. In all 18, 4,105 of 4,110 components have an example that draws, and `kitvas kit verify` finds no problem in any of these components. The other five are one each in five kits: three draw nothing by themselves (a theme setting and two that only describe an option), one works only on a server, and one needs its page drawn twice. A React compile took from 48 seconds (Headless UI, 66 components) to 9 minutes (HeroUI, 466 components). The compiler reads a kit's colours, spacing, corners, shadows and type sizes from the theme its pages show, when the kit has no tokens yet. Other themes such as dark, icons and breakpoints are still written by an agent in `/kitvas:learn`.

### Your own Vue components

```bash
kitvas kit new acme --from code:src/components
kitvas kit compile acme
```

- A folder with `.vue` files is compiled by `kit new` itself, with no agent. Its own code runs on React in your drafts, and `kitvas kit verify` compares the kit with what Vue draws. The folder may lie in another project. Run `kit compile` after the files change.
- It needs Vue 3 installed in that project and a browser. Nothing is installed for you.
- It reads `<script setup>` and options components, TypeScript and JavaScript, and `<style>` blocks in CSS or SCSS (Less and Stylus when the project has their package). Descriptions come from your comments.
- Your Sass variables become the kit's tokens, and slots and events say what they hand over.
- What your application gives its components comes too: the router, the store, the translations and whatever else `createApp` registers, the page-wide styles of the root component, and the names your build gives without an import.
- In a draft the router starts at `/` and keeps its address in memory, so a link marks its page as the current one and never leaves the draft.
- In a Nuxt 3 or 4 project (`--from code:app/components`), Nuxt's own functions and components run too, with your plugins and your public runtime configuration. Run `npx nuxt prepare` in the project once before.
- Your build configuration is read as text, never run, for its aliases and the Sass put before each sheet.
- Not read: `lang="tsx"` and `lang="jsx"` scripts, and a path with a space. A change to a file outside the folder does not start a new compile by itself.
- A folder with no `.vue` file, or one of a Vue 2 project, is written by an agent, as above.

### An installed package of another technology

```bash
kitvas kit new acme --from code:npm:<package>
kitvas kit compile acme
```

- kitvas compiles the components of an Angular or Vue package with no agent. A full compile of an Angular package needs Angular 21 or 22; older versions mostly compile and agents fill the rest.
- A Vue package needs Vue 3, installed in the project, and a browser. Its own code runs on React in your drafts, and `kitvas kit verify` compares the kit with what Vue itself draws.
- Before it writes any file, `kit new` refuses a package in no technology kitvas compiles so far. The message names what works. A `code:` folder inside `node_modules` is refused too.
- `kitvas kit compile <id>` writes the kit again from the installed package and keeps what agents filled in. It reports what is done, what still needs behaviour, what still needs its look, and what was not compiled, with the reasons. `--names A,B` compiles only those components.
- `kitvas kit compile <id>` on an `npm` or `repo` kit of a React source reads the types of the package or folder and writes the kit's components, hooks as helpers and shared style props into kit.json. A package without types or a folder of `.js` and `.jsx` modules is read from its code: each prop's `propTypes` entry, its `defaultProps`, a destructured default or a JSDoc type. A prop nothing declares a type for is listed as open. A file under the project's `src/` that holds `declare module` for the package adds to its types, as in the project's build. A component the package's types declare and its code does not export is left out. It keeps the rest of the file, and removes a component the source no longer holds. It refuses a package without `react`, a folder without a module, and a source with no component (or whose modules did not resolve), and leaves kit.json as it was.
- `kitvas kit brief <id>` writes a brief for each member the compiler left open, so agents fill only those. With none left it says so. `--names A,B` limits it.
- When the installed package changes, tell `/kitvas:learn`, or let it see that the package's version differs from the one recorded. It compiles again, keeps what agents filled, and reports what `changed` and what was `removed`.
- The final report says how many components finished with no agent, how many agents completed, how many the first pass wrote, and how many could not be written.

### A Figma file

Needs your own Figma MCP. A Starter plan, or a View or Collab seat, has 20 read calls a month. Learning uses about 6 calls; `/kitvas:learn` stops and asks when fewer than 6 are left. A Figma Community file must first be opened in Figma and the link of your copy given. It reads the page list, the components page, the variable definitions and one to three screenshots; it makes no call per component. Each answer is saved at once. When Figma limits the calls, it stops and never retries. `kitvas kit crop <id>` cuts reference pictures from what it saved.

### A website

`kitvas kit scan <id> --url <address>` reads up to 5 pages, each at 1280 and 390 px, and keeps their facts and crops. It then walks the first page from 360 to 1920 px and keeps the exact widths at which its layout changes, at most 6, with what changes there and a picture on each side (`source/web/widths.json` and `source/web/widths/`). It reads the site's motion too, its durations and easings, so the kit's drawers and folds move as on the site. Limits per scan: 45 seconds a page, a page height of 8 000 px, 12 candidates of each kind, 300 crops and 20 MB.

- A private address is refused, unless the page is your own local server and you say so (`--allow-private`).
- A page behind a login cannot be scanned. Use your own browser MCP, or give screenshots.
- A scan that finds no candidates means the page draws late or is empty. When a scan fails, `/kitvas:learn` offers screenshots.

### Screenshots

`kitvas kit images <id> --from <folder>` copies PNG, JPEG or WebP files into the kit: at most 200 files of at most 10 MB each, and the name may use only letters, digits, `-`, `_` and `.`. Files that are skipped are listed with the reason: the name, a file that cannot be read, the size or the type. The agent then marks the components in them and `kitvas kit crop <id>` cuts the references.

### Fix rounds

After `kit verify`, the agent fixes only the issues it reported, then checks only the components it touched (`--only`). A round that changed a shared file, such as the tokens, a shared style sheet or the page shell, is verified whole. There are at most two rounds, three for a `code` kit. After the last, one whole `kit verify` runs and `/kitvas:learn` asks whether to run one more round. A render error that names a missing environment variable is not the agent's to fix: `/kitvas:learn` names the variable and asks you to set it in `.env.local`. Public variables starting with `NEXT_PUBLIC_`, `VITE_`, `REACT_APP_`, `GATSBY_`, `EXPO_PUBLIC_` or `PUBLIC_` are put into the bundle.

### The report

At the end `/kitvas:learn` reports the kit id and source, the number of components, and for an npm or folder kit how many are covered of the total (never "complete" while some stay open). It also reports what went to gaps, the themes found and any that could not be learned, and each verify step by name. It lists the look scores, the examples with no reference, and for a `code` kit the level of each component (see [Levels of comparison](#levels-of-comparison)).

## Checking a kit with kit verify

`kitvas kit verify <id>` runs seven steps. Each ends `passed`, `failed` or `skipped`.

| Step | What it checks |
| --- | --- |
| `schema` | `kit.json` against the contract. Only a failed `schema` skips the rest. |
| `imports` | A probe imports the kit's entry and then every component from its own module. |
| `types` | Every example is type-checked. Messages in the design system's own files are not reported. |
| `render` | Every example is rendered in the browser. It also finds that a component takes `className` when an example shows it, and a written kit whose component reaches no example page fails. |
| `tokens` | For an npm or folder kit: the kit's tokens against the browser, for each theme that has a token file, with colours compared as painted. For a written kit: each `var(--kit-…)` of its components held to the kit's tokens, with no browser. |
| `look` | Written kits only. Each example is scored against its reference by size, colour and structure; the lowest counts, and a score under 90 is a finding. |
| `original` | `code` kits only. The copy is compared with the original drawn from your markup and styles, in numbers and then as pictures. |

`kit verify` keeps at most 8 pages open at once, one fewer than the cores. It prints progress as `<step> <done>/<total>` on the error stream, except with `--json`. Verify, `look` and `original` never block a draft; a kit with failed `look` or `original` is reported as not valid though drafts still use it. A valid kit can still carry advice.

### Skipped steps

- The answer lists `Not run: <steps>`.
- `render`, `look`, `original` and the tokens of a kit from a package or a folder need Chrome, Edge or Chromium. Without one, the answer says none was found and to run `kitvas browser install`, and that the copies were not compared with their originals.
- `tokens` is not run when the kit maps no token onto a variable, or when the kit page did not build.
- `look` is not run for a kit with no pictures, or for a kit that is not a written one.

### Only some components

`kitvas kit verify <id> --only <Name>[,<Name>…]` draws and compares only the named components, for a quick look after a change to them. A big kit takes minutes this way where the whole kit takes half an hour. The report says "Only <names> went through render, look and original". The kit keeps the record of its last whole run, not of this one.

`kitvas kit verify <id> --current <Name>` marks a component that was looked at against the project as it is now and needed no change.

### Levels of comparison

Every component is labelled with how it was checked:

| Label | Compared with |
| --- | --- |
| Compared with the app | your running app, screenshots or Figma, as pictures |
| Compared with the package | what the installed package itself drew for each example, value by value |
| Compared with the code | the original that kitvas drew from your markup and style files, in numbers |
| Read only | nothing: the reason is given |

A component carries its strongest label. The answer of `kit verify` counts them in one line: `Compared: <n> with the app, <n> with the package, <n> with the code, <n> read only.` Under a component's examples the kit page shows each comparison that was made, with its numbers. kitvas never calls a component exact that it did not compare.

Read only has three reasons:

| Reason | Meaning |
| --- | --- |
| No original and no picture | There was nothing to hold the copy against. |
| Styles could not be compiled | Its original was not drawn. |
| Styles need the project's own build | The browser cannot read them until that build runs. |

### What the messages mean

Advice needs no fix. A difference says what to change.

| Message | What it means and what to do |
| --- | --- |
| A component "was read, not measured: its original could not be drawn" | Advice. It stays Read only. Nothing to fix unless you want it compared. |
| A component "was read, not measured: the browser cannot read N things in its styles" | Advice. Only the project's own build would make them readable. |
| "N state(s) were not compared with the original, because the copy's script changes the page there" | Advice. A static original has no script. Nothing to fix. |
| An example "is not compared with its original: its element draws nothing where it stands" | Advice. Only its parent or a script would show it. |
| `<element> has <property> <copy>; its original has <original> (at <where>)` | A difference. Change the copy's value to the original's. |
| "N more differences from its original than are listed" | Fix the listed ones and run again. |
| An example "at <width> px looks <score>/100 like its original" | The picture must match exactly. It catches what numbers do not read, such as an underline, a text shadow or a background picture. |
| "could not be compared with its original" or "The original of … was not opened" | The comparison did not run. The message gives the detail. |
| "its original stands in the page … but a file uses the component on a page without it" | A rule of one page among several stays out of the copy. Drop that page from the example. |
| An example reports an error, is rejected or did not render | Fix the example. In a kit that kitvas compiled itself, the component needs data that kitvas could not guess. It stays in the kit with its props, and the rest of the kit works. |
| A token value differs in the browser, has no value, or a font is not available | Fix the kit's token or the font. A kit page that keeps the browser's own margin or font is reported too. |
| A component does not pass `...rest` or `className` to its root | The editor cannot pick it, or a draft cannot style it. Pass them on. |
| A look score is under 90, a reference is missing, or it could not be compared | `look` finds it; a missing reference is advice. |

Other problems come from the contract, such as a duplicate component, an enum without values, an unknown import, a name that is not allowed, a missing file, a package that is not installed, a theme or an addition that does not fit, a fragment, or a kit id that a built-in kit already has (a project kit with that id is hidden). `kitvas kit check <id>` lists them per file.

### The log of fixes

A whole `kit verify` compares its issues with the last whole run. kitvas keeps the problems a round fixed in `.kitvas/fixes.jsonl`: the rule, the place and the lines that changed. A problem counts as fixed only when a file it points to changed. Nothing is recorded after a failed schema, when a step ran in one run and not in the other, for a run with `--only`, or across `kit compile`. The file keeps the last 5,000 fixes, stays on your computer and is never sent. It is how the makers of kitvas find the fixes that repeat and turn them into rules (ADR 0110).

### Kit statuses

`kit detect` and the kit page show a status for each kit:

- verified;
- "not verified for its current state": the kit changed since the last run;
- "Not verified yet";
- "Verification found N problem(s)";
- "Out of date": its files in your project changed after it was written, or are gone;
- "Cannot be read".

## The kit commands

| Command | What it does |
| --- | --- |
| `kitvas kit` or `kit show [id]` | Name, counts, gaps, problems, themes and added tokens. |
| `kit list` | The kits, with a mark on one that is not valid. |
| `kit check [id]` | Problems per file. |
| `kit component <Name> [id]` | Props, defaults, examples and accessibility notes. |
| `kit css [id]` | The token sheet: the base, then each theme. |
| `kit build [id]`, `kit previews [id]` | The kit page's catalog, and the pictures the editor's Insert pane shows. |
| `kit scale <id> [--draft <slug>]` | Measures the spacing, sizes of type, radii and shadows the kit's examples use (and those of a rework's original) and proposes the steps the kit lacks, as tokens to add to the project's additions. A Tailwind kit proposes none. |
| `kit new <id> --from <source>` | Writes a skeleton. It does not validate. |
| `kit compile`, `kit brief` | Compiled kits, above. |
| `kit scan`, `kit images`, `kit crop` | Website and screenshot sources, above. |
| `kit exports [id]`, `kit merge <id>` | What a package offers, and joining fragments. |
| `kit verify [id]` | Checking a kit, above. |
| `kit use <id>` | Makes it the project's kit (written to `.kitvas/decisions.md`). |
| `kit detect` | The project's kits and their status, the kit in use, signs of a design system (component folders, design-system packages, Figma links in notes) and components that are out of date. |

Questions in the chat, such as "which components does the kit have", go to `/kitvas:kit`, which reads the kit and says when it lacks something. Exit code 6 means the kit does not exist; 7 means it is broken, so run `kit check <id>`. All flags are in [commands.md](commands.md).

## What a kit holds besides components

- `helpers`: what the system's components need in use and is not a component, such as a function, a hook, an imperative API or a date library. A draft imports a helper from `@kit` by its name, as it imports a component (ADR 0111). A helper named like a component or an earlier helper is refused.
- A component's `import` may name a static member of an export. A part the package exports only as `List.Item` gets `"import": { "from": "fixture-ui", "name": "List", "member": "Item" }` and the kit name `ListItem`. The entry imports `List` once and writes `export const ListItem = List$.Item;`; `member` takes no `default`, and a helper has no `member`.
- `styleProps`: the props every component takes for styling, written once. A component that takes any of them drops those props and lists `styleProps` in its `styling`.
- A prop may be an `enum` with `open: true` (the values the system names, and any other value of its kind; its default may lie outside its values), an `array`, or `responsive` (a value per breakpoint). `takes` is the prop's type as TypeScript writes it, where its kind does not say it, such as the arguments of a function; after it stands what each type of the package or the project it names holds (`Seat[]; Seat = { row: number }`). `polymorphic` names the prop that sets the element (`prop`), the prop that hands drawing to the only child (`child`), or both.
- Tokens may also be shadows (`shadow`) and easing curves (`cubicBezier`); the editor offers neither, and Figma gets neither as a variable. A kit keeps up to six breakpoints.
- A component that only its parent uses is a gap with the reason `part`.

## Themes

A kit may have themes, such as light and dark (ADR 0083). `tokens.themes` in `kit.json` lists them:

```json
"themes": {
  "default": "light",
  "list": [
    { "id": "light", "label": "Light" },
    { "id": "dark", "label": "Dark", "file": "json/tokens.dark.json", "attributes": { "data-mui-color-scheme": "dark" } }
  ]
}
```

- The default theme is the kit's own token file, so it has no `file` and no `attributes`.
- Another theme's file holds only the tokens whose values differ, at the same paths and with the same types as the base. A path or a type the base lacks is a problem of the kit. A token takes `$type` from its group in the base, and a base token that points at a changed one follows it.
- `attributes` are what the design system's own components need to switch, `class` or a `data-…` name. The page puts them on `<body>` while the theme shows. A system whose components take every colour from the kit's tokens needs none.
- A version offers themes with the option `theme` in its `options.json`; its values are the kit's theme ids.

## What your project adds

Your project can add what the kit lacks without changing the kit, in `.kitvas/additions/<kit-id>/`:

- `tokens.json` holds new tokens, in the same shape as the kit's token file. A path the kit already has is refused.
- `tokens.<theme>.json` holds the values of one theme. A theme id the kit lacks is a new theme, labelled with its id. A value the kit's own theme file sets is refused, and so is a file for the default theme. A kit with no themes gets the theme `default` once your project adds one.
- `colors.<theme>.json` gives the colours of the design system's own styles new values in a theme you design: `{"schemaVersion":1,"swaps":[{"color":"#ffffff","role":"ground","value":"#101820"}]}`. `role` is `ground`, `text`, `line`, `shadow` or a custom property; `at` names one class when a swap is only for it. The theme needs a `tokens.<theme>.json` too (`{}` will do). A file for the default theme or a theme the kit has itself is refused. `kitvas kit colors <id>` lists the colours of a kit and, with `--theme`, judges the theme on every example.
- `additions.json` holds the components that craft adds. A name the kit already has is refused unless you replace it.

Added tokens and themes are marked "Added by this project" in the studio; a theme with colour swaps is marked "Designed in this project", because the design system needs those changes. A file with a problem is left out, and `kitvas kit check <id>` names it; the rest of the kit still works.

## Patterns

A pattern is a module of a page you reworked that you chose to keep, such as a card or a row that repeats. `rework pattern <slug> <module> --name <name>` saves its picture and its measures (size, padding, gap, ground, radius, parts) in `.kitvas/additions/<kit>/patterns/`. When a page is built in that kit, its makers see the patterns as the build of a card, never as the faults of the page it came from. A pattern is not part of the kit, and it is not checked.

## The kit page in the studio

Each kit has a page in the studio, listed under "Available kits", with the one your project uses marked. It has a search ("Search this kit"), the components by category with counts, the tokens by group with contrast shown on white and on black, a props table for each component (Prop, Type, Values, Default, Required), the examples with their references, the look score, the comparison label, a "Deprecated" mark and "Verified on <date>". A kit that failed, is out of date or was never verified carries a note saying so. The studio is described in [studio.md](studio.md).
