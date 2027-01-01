<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/kitvas-logo-white.svg">
    <img src="docs/brand/kitvas-logo.svg" alt="kitvas" width="220">
  </picture>
</p>

<p align="center"><strong>Build with your design system. Validate automatically. Edit visually.</strong></p>

<p align="center">
  <a href="https://kitvas.com"><strong>kitvas.com</strong></a> ·
  <a href="https://kitvas.com/showcase">Showcase</a> ·
  <a href="https://kitvas.com/compare">Compare</a> ·
  <a href="https://kitvas.com/design-systems">Design systems</a> ·
  <a href="https://kitvas.com/docs">Docs</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.10.0-b4571a" alt="Version 1.10.0">
  <a href="LICENSE.md"><img src="https://img.shields.io/badge/license-PolyForm%20Shield%201.0.0-b4571a" alt="License: PolyForm Shield 1.0.0"></a>
  <img src="https://img.shields.io/badge/node-24.24.0%2B%20%7C%2026.15.1%2B-b4571a" alt="Node 24.24.0 or later, or 26.15.1 or later">
  <a href="https://github.com/sponsors/pglejzer"><img src="https://img.shields.io/badge/sponsor-GitHub%20Sponsors-b4571a" alt="Sponsor kitvas on GitHub Sponsors"></a>
</p>

A prototype made by an AI usually looks like nobody's product. It uses generic buttons and invented colours, and you rebuild it in your own components anyway. kitvas is a Claude Code plugin that builds the screen from your project's own design system instead: your components, your tokens, your icons.

You pick a direction from quick sketches, and the finished screen is opened in a real browser and checked before you get it. Then it is yours to change by hand in a local studio, version and hand off to your code.

## Try it

1. Install the plugin.

   ```bash
   claude plugin marketplace add pglejzer/kitvas
   claude plugin install kitvas@kitvas
   ```

2. Open Claude Code in your project and describe a screen.

   ```
   /kitvas:compose a pricing page with three plans and a FAQ
   ```

3. Answer a few questions, then pick one of ten quick sketches made of real components. Name a page you like and kitvas learns from how it is built.

4. Open the link Claude gives you. The finished screen is in the studio, built and checked, and you can click it, compare versions and edit it.

You need Claude Code with a Claude plan, Node 24.24.0 or later (on Node 26, 26.15.1 or later), and Chrome or Edge. Codex CLI, Cursor, Gemini CLI, OpenCode and local models are [experimental](docs/other-tools.md). kitvas is free and needs no account. There is nothing else to set up: the first screen uses the kitvas UI kit that comes with the plugin. [More on installing](docs/install.md).

![A request typed in Claude Code, then the finished revenue overview opened from the drafts in the local studio: it switches from the light theme to the dark one, the Checks tab says 96 passed and 0 to fix, and in the editor the line chart is selected and Claude is asked to draw the months as bars. The bars appear on the page, and Keep accepts them](docs/readme/demo.gif)

The GIF leaves out the sketches you pick from, the wait for the build and most of the time Claude worked on the chart. The draft it shows is version 3.

## Now in your design system

```
/kitvas:learn
```

Point it at an npm package, a folder of components in any technology, a Figma file, a website or screenshots. It writes a kit, and every screen after that is made only of what your kit has. This is one chat screen from four kits:

| Material UI                                                                                                 | Carbon                                                                                                 |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| ![A chat screen in Material UI, with a green theme on a warm grey ground](docs/readme/systems/mui.webp)     | ![The same chat screen in Carbon, with square corners and blue links](docs/readme/systems/carbon.webp) |
| **shadcn/ui**                                                                                               | **Primer**                                                                                             |
| ![The same chat screen in shadcn/ui, in black and white with thin borders](docs/readme/systems/shadcn.webp) | ![The same chat screen in Primer, with a dark top bar and blue links](docs/readme/systems/primer.webp) |

Material UI is green here because that project has its own theme, and the kit takes it. [kitvas.com/compare](https://kitvas.com/compare) has more screens in nine design systems.

The components of a React, Angular or Vue package, or of your own React or Vue folder, are read with no AI, so they take nothing from your Claude plan, however many there are. React components come with their props and examples tried in a browser. An Angular copy is compared with the running package, and Vue components run their own code in your drafts. Colours, spacing and type sizes are read with no AI too; an agent still writes a React kit's other themes and icons. [How to learn a kit, and every number](docs/kits.md).

No dark, high contrast or brand theme in your design system? Ask for one. kitvas designs it as your project's proposal and shows each old colour beside the new one.

## Checked before you get it

A generated screen that looks right but breaks at phone width, or has a button that does nothing, costs you the time you hoped to save. kitvas opens every finished screen in a real browser at several widths and looks for accessibility, layout and runtime errors. It hovers, focuses and uses the controls, and flags colours and sizes that are not in your kit. Claude fixes what it finds and tells you what is left. [All checks](docs/checks.md).

## Changed by hand, without a prompt

![The editor: layers on the left, a coffee grinder shop on the canvas with one button selected, its properties on the right](docs/readme/studio-editor.png)

Select an element and change it, as in a design tool. The change goes into the draft's own TSX and SCSS, or Tailwind classes, with your kit's tokens first and no model involved. Every step can be undone, and two versions can be compared side by side. [The studio editor](docs/editor.md).

You can also select an element, write what to change, and [Claude changes it on the page while you watch](docs/ask-claude.md). For a bigger change, several agents can share out the page between them.

To show a draft to somebody, [send them a link](docs/share.md). They open it in a browser with no account, watch it change and leave comments on the page itself, and they cannot edit it. For comments while your computer is off, [put the draft on claude.ai](docs/share.md#a-page-on-claudeai) and invite people who have a Claude account.

## Then into your project

`/kitvas:handoff code <draft>` writes the finished screen into your project in the project's own technology: Next.js, Vue, Angular, Svelte, Rails, Laravel, Django, .NET. `/kitvas:handoff figma <draft>` sends it to your Figma file as editable layers.

You can also give kitvas a page you have and get a better version (`/kitvas:rework`), with a critic that says on six points whether it beats the original. Or have it draw a component, icon or logo your kit lacks (`/kitvas:craft`). [All skills](docs/skills.md).

## Compared with v0, Lovable and Figma Make

All three can build with your design system too. This is where they differ:

|                    | kitvas                                                  | v0                                 | Lovable                                       | Figma Make                        |
| ------------------ | ------------------------------------------------------- | ---------------------------------- | --------------------------------------------- | --------------------------------- |
| Your design system | An npm package, any code, Figma, a website, screenshots | An npm package or a source folder  | A React library                               | An npm package or a Figma library |
| Checks             | Every finished screen, by fixed rules, in a browser     | Its agent tests the preview        | A scan of each generation, some browser tests | Not stated                        |
| Changes by hand    | Written to your files, with no model                    | v0 generates a new version         | Text by hand, the rest in words               | A properties panel                |
| Link to share      | Live from your computer, while your studio runs         | Yes                                | Yes                                           | Yes                               |
| Price              | Free, on your Claude plan                               | Free tier, then $30 a user a month | Free tier; design systems need a paid plan    | Free tier, then $16 a month       |

This is from their own pages on 21 December 2026. [The whole comparison](docs/compare.md) has the sources, and plain Claude Code too.

## What it does not do

- It does not host a draft, and it builds no backend. A live link works only while your studio runs; a page on claude.ai stays, for people you invite. If you need a public link that stays or a working app, one of the tools above fits better.
- Prototypes are React, whatever your project is written in. The hand-off writes your technology.
- It copies nothing exactly. A page or a screenshot you show it gives the idea and the style.
- The model is not local. Drafts are built within your Claude plan and its usage limits.

## Runs on your machine

The studio is a process on 127.0.0.1 and needs no account. Your drafts, kits and decisions stay in `.kitvas/` in your project, and the plugin's packages and settings in `~/.kitvas/`. kitvas writes into your application only through `/kitvas:handoff code`, and only where you say.

Claude Code sends what a session reads, such as kit files, draft files, screenshots and your notes, to the model, as in any session. kitvas itself calls the network only to install its own packages, to download Chromium when you ask for it, and to read a page you ask it to read. Research goes through Claude Code's own web tools, with public terms only. kitvas sends your drafts to nobody, with three exceptions that you start yourself. `/kitvas:handoff figma` sends one to your own Figma file, through your own Figma MCP, after you say yes. `/kitvas:handoff claude` puts one on claude.ai as a [private page](docs/share.md#a-page-on-claudeai). A draft you share goes from your computer through Cloudflare's tunnel to the people you gave a link. [Security](docs/security.md) has the rest.

## Documentation

- Start: [Install and requirements](docs/install.md), [How it works](docs/how-it-works.md), [Skills](docs/skills.md), [Your design system](docs/kits.md), [When something does not work](docs/troubleshooting.md).
- The studio: [The studio](docs/studio.md), [The editor](docs/editor.md), [Properties](docs/properties.md), [The board](docs/board.md), [Versions and history](docs/history.md), [Claude in the studio](docs/ask-claude.md), [Share a draft](docs/share.md).
- Reference: [Checks](docs/checks.md), [Commands](docs/commands.md), [Files](docs/files.md), [Security](docs/security.md), [Other tools and local models](docs/other-tools.md) (experimental).

This is version 1.10.0. Ideas for later are in [IDEAS.md](IDEAS.md), and changes in [CHANGELOG.md](CHANGELOG.md).

## Contribute and support

[CONTRIBUTING.md](CONTRIBUTING.md) says how to report a problem and what a pull request has to pass, and everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md). To work on kitvas, run `npm ci --ignore-scripts` and `npm run check`. Report a vulnerability through [SECURITY.md](SECURITY.md).

If kitvas saves you time or money, you can support it on [GitHub Sponsors](https://github.com/sponsors/pglejzer).

## License

kitvas is source-available under the [PolyForm Shield License 1.0.0](LICENSE.md): use it, change it and share it, also commercially, but not to offer a competing product or service. The kitvas UI kit is [MIT](kits/kitvas-ui/LICENSE). These licences do not cover the screens you make with kitvas. The kitvas name and logo are not free to use. [LICENSING.md](LICENSING.md) says which terms cover which part.
