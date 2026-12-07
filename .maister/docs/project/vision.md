# Project Vision

## Pitch

kitvas is a Claude Code plugin that builds UI prototypes from your project's own design system, checks them in a real browser and shows them in a local studio with a visual editor. It helps developers and design-system maintainers get a screen made of their own components and tokens, without paying for a design tool.

## Problem Statement

A new screen meant either paying for a design tool, or asking an AI and getting a page that looks like every other AI page and uses none of the project's components. kitvas builds each screen only from the project's kit, checks it the way a person would use it, and lets you edit it on your own machine before it goes into your code.

## Target Users

- Developers who want a prototype in their app's own look, made of their own components.
- Design-system maintainers who want to see their components in whole screens.
- People who would rather not pay for a design tool to get a screen done. kitvas is free, has no paid tier and no sign-up, and is supported through GitHub Sponsors.

## Key Features

- **Learn**: a kit from an npm package, a components folder, a Figma file, a website, screenshots, or a project's code in any technology (`/kitvas:learn`, ADRs 0030 to 0039, 0093).
- **Build**: screens made only of the kit's components and `--kit-*` tokens (`/kitvas:compose`); a better version of an existing page (`/kitvas:rework`); a missing component, icon or logo from three sketches (`/kitvas:craft`).
- **Validate**: every draft is opened in a real browser at several widths, every control is put under a pointer and used, and accessibility, layout, runtime and design-system findings are reported (ADR 0085).
- **Edit**: a local visual editor whose every change is written back into the draft's TSX and SCSS (ADRs 0048 to 0053).
- **Explore**: a board around the page, where components are tried beside it and elements are carried out and back (ADRs 0098, 0099, 0104).
- **Collaborate**: with `/kitvas:edit` running, Claude answers requests from the editor: changes, variants, notes (ADR 0056).
- **Hand off**: the finished screen goes into the person's project in that project's own technology, or into Figma as editable layers (ADRs 0078, 0079, 0097).

## Success Criteria

- The editor replaces the UX and UI design work for a screen: a person does not need a separate design tool.
- A draft shows nothing to fix only when a person using it would find nothing wrong: no false findings, no missed problems.
- It works with any design system in any project: drafts are React, and the hand-off writes the project's own stack.
- It stays free and local: the studio runs on 127.0.0.1, editing by hand costs no tokens, and everything else runs within the person's own Claude plan.

## Differentiators

- Screens use only your kit's components and tokens, never a generic look (`reference/anti-slop.md`).
- Every draft is checked in a real browser with every control used, not judged from its code.
- Everything runs on your machine: no account, no server, no upload.
- Any input technology: kitvas learns from Vue, Angular, server templates or anything else, builds in React, and hands off in the project's own stack.
