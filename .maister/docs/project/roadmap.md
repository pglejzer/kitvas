# Development Roadmap

## Current State

- **Version**: 1.9.0, in work on `feat/1.9.0` and not released. The last release is 1.8.0 of 2026-12-24 (tag `kitvas--v1.8.0`).
- **Key Features**: learn a kit, compose, rework and craft drafts, checks in a real browser, the local studio with its visual editor and the board, hand-off into code or Figma.
- **Recent Updates**: 1.9.0, not released yet, brings Vue design systems and a project's own Vue components learned with no agent, learned kits that are more complete (colours and sizes, how functions are called, the fields of the data) and drafts that are lighter for Claude to read and faster with large icon sets. 1.8.0 brought sharing a draft with a link: up to ten people watch it change live, see each other's pointers and leave comments, and cannot edit it. 1.7.0 brought React design systems learned without an agent for each component, quick sketches of a screen before the page is made, themes a design system lacks as proposals, and a kitvas UI kit of 108 components with a festive theme. 1.6.0 brought pages that tell their story as you scroll, with each scene played and checked on a phone and a wide screen, a week and a month calendar in the kitvas UI kit, a newer Node requirement, and experimental installs for other tools and local models. 1.5.0 brought a kitvas UI kit of 69 components for shop pages, landing pages that move and whole applications, logos that start as rough shapes, and checks about twice as fast. 1.4.0 brought the critic, flows with Play from here, several directions in one draft, the Drafts pane and docs of every option.
## Planned Enhancements

### High Priority

- [ ] **The bug list**: `docs/design/kitvas-bugs.md` (git-ignored) takes the bugs found while building real pages with kitvas; it is empty as of 2026-12-25.

### Medium Priority

From `IDEAS.md`, none of them dated:

- [ ] **Ready kits for popular design systems**: Ant Design, Mantine, Chakra UI, MUI and shadcn/ui, learned and checked once.
- [ ] **A kit from a Storybook**: components, props and stories read from it.
- [ ] **A shared draft as a claude.ai page**: a version published there for others to comment on. Sharing with a link and comments shipped in 1.8.0.

### Technical Debt

From the project analysis on 2026-12-01:

- [ ] CI runs only on pull requests: a merge to the main branch runs nothing, and Node 26, Windows and macOS run only when started by hand.
- [ ] The skill evals (`evals/`) run by hand, outside CI.

## Future Considerations

- **Feature ideas**: the rest of `IDEAS.md`; new ones come in as GitHub Feature issues.
- **Scalability**: not a concern today. kitvas runs for one person on one machine, and a shared draft has at most ten guests.
