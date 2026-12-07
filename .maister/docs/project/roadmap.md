# Development Roadmap

## Current State

- **Version**: 1.2.0, released 2026-11-29 (tag `kitvas--v1.2.0`). The `[Unreleased]` section of `CHANGELOG.md` holds the next fixes.
- **Key Features**: learn a kit, compose, rework and craft drafts, checks in a real browser, the local studio with its visual editor and the board, hand-off into code or Figma.
- **Recent Updates**: 1.2.0 brought the board around the page (ADRs 0098, 0099, 0104) and the studio at phone width (ADR 0105). Unreleased: a kit's provider props per theme (ADR 0106), a kit's own icon package, the check's press pass closing dialogs and menus and pressing like a mouse, Tailwind 4 classes and Ant Design tokens drawn in full, fonts imported by a Tailwind 4 entry inlined.

## Planned Enhancements

### High Priority

- [ ] **1.2.x fixes**: finish the `[Unreleased]` work and release it.
- [ ] **The bug list**: `docs/design/kitvas-bugs.md` (git-ignored) holds the bugs found while building real pages with kitvas, on 2026-12-06 27 open and 17 fixed in code, waiting to be seen gone in the lab. Main groups:
  - checks that report problems a page does not have (`ux/keeps-input`, `a11y/autocomplete`, `ux/visible-label`, `ux/protected`, `ds/unknown-prop`, and others);
  - checks that miss problems (sections at different left edges, words broken inside themselves, content under a sticky bar, a form the browser refuses to send);
  - gaps of the kitvas UI kit (a link that looks like a button, menu items as links, grid breakpoints, a wide dialog, a static callout);
  - the learner's rules for Mantine, Chakra UI and shadcn/ui, and kits that cannot hold functions, hooks or compound parts;
  - the editor and the studio (union props, part files, the start page's count of findings).

### Medium Priority

From `IDEAS.md`, none of them dated:

- [ ] **Ready kits for popular design systems**: Ant Design, Mantine, Chakra UI, MUI and shadcn/ui, learned and checked once.
- [ ] **Other coding agents**: kitvas in OpenAI's Codex, Google's Gemini CLI, Cursor and GitHub Copilot, not only Claude Code.
- [ ] **Click-through prototypes**: a button in one draft opens another.
- [ ] **A kit from a Storybook**: components, props and stories read from it.
- [ ] **Share a draft and talk it over**: a version published as a claude.ai page that others comment on.
- [ ] **One studio together over a private network**: spec v2 in `docs/specs/2026-11-29-kitvas-review-together-v2-design.md`, not planned yet.

### Technical Debt

From the project analysis on 2026-12-01:

- [ ] CI runs only on pull requests: a merge to the main branch runs nothing, and Node 26, Windows and macOS run only when started by hand.
- [ ] The skill evals (`evals/`) run by hand, outside CI.

## Future Considerations

- **Feature ideas**: the rest of `IDEAS.md`; new ones come in as GitHub Feature issues.
- **Scalability**: not a concern today. kitvas runs for one person on one machine; the shared studio above would change that.
