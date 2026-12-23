# Development Roadmap

## Current State

- **Version**: 1.8.0, released 2026-12-23 (tag `kitvas--v1.8.0`). The `[Unreleased]` section of `CHANGELOG.md` holds the next fixes.
- **Key Features**: learn a kit, compose, rework and craft drafts, checks in a real browser, the local studio with its visual editor and the board, hand-off into code or Figma.
- **Recent Updates**: 1.8.0 brought sharing a draft with a link: up to ten people watch it change live, see each other's pointers and leave comments, and cannot edit it. 1.7.0 brought React design systems learned without an agent for each component, quick sketches of a screen before the page is made, themes a design system lacks as proposals, and a kitvas UI kit of 108 components with a festive theme. 1.6.0 brought pages that tell their story as you scroll, with each scene played and checked on a phone and a wide screen, a week and a month calendar in the kitvas UI kit, a newer Node requirement, and experimental installs for other tools and local models. 1.5.0 brought a kitvas UI kit of 69 components for shop pages, landing pages that move and whole applications, logos that start as rough shapes, and checks about twice as fast. 1.4.0 brought the critic, flows with Play from here, several directions in one draft, the Drafts pane and docs of every option. 1.3.1 brought the board: any element carries out onto it with what its parent gave it.

## Planned Enhancements

### High Priority

- [ ] **1.5.x fixes**: the next fixes under `[Unreleased]`.
- [ ] **The bug list**: `docs/design/kitvas-bugs.md` (git-ignored) holds the bugs found while building real pages with kitvas, on 2026-12-17 11 open and 77 fixed in code, waiting to be seen gone in the lab. Main groups:
  - written kits: compound parts that exist only as members, rules that disagree with the schema, a source's own icon package, a source styled with Tailwind;
  - the cost of learning a whole design system and of `kit verify` on a big `code` kit;
  - compiled kits whose copy leaves out a state, a part, children or the tab bodies that the package draws.

### Medium Priority

From `IDEAS.md`, none of them dated:

- [ ] **Ready kits for popular design systems**: Ant Design, Mantine, Chakra UI, MUI and shadcn/ui, learned and checked once.
- [ ] **A kit from a Storybook**: components, props and stories read from it.
- [ ] **Share a draft and talk it over**: a version published as a claude.ai page that others comment on.
### Technical Debt

From the project analysis on 2026-12-01:

- [ ] CI runs only on pull requests: a merge to the main branch runs nothing, and Node 26, Windows and macOS run only when started by hand.
- [ ] The skill evals (`evals/`) run by hand, outside CI.

## Future Considerations

- **Feature ideas**: the rest of `IDEAS.md`; new ones come in as GitHub Feature issues.
- **Scalability**: not a concern today. kitvas runs for one person on one machine, and a shared draft has at most ten guests.
