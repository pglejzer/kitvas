# Ideas

Things that may come to kitvas later. None of them has a date, and any of them may change or be dropped.

To propose one, or to say that you need one of these, open a **Feature** issue at <https://github.com/pglejzer/kitvas/issues/new/choose>.

## Share a draft and talk it over

Today a draft lives on your machine, in your studio. You would publish a finished version as a page on claude.ai and share the link with the people you work with. They comment on the page, and Claude reads the comments, turns them into notes or a new version, and publishes that version under the same link. The people who comment need neither kitvas nor a design tool.

Nothing leaves your machine until you say yes, as with `/kitvas:handoff figma`. It works only where Claude Code can publish pages to claude.ai, so, like a Figma MCP, it is an optional extra.

## Review a draft together with a link

Today the studio opens only on your own machine. You would share one draft with a few people, each with a link of their own. They open it in a browser, on a computer or a phone, with nothing to install and no account, and see every change as it happens, yours and your Claude's. They select an element, comment on it, reply and give a thumbs up, and later everyone sees everyone's pointer.

Guests do not edit and never reach Claude: only you and your Claude session change the files. You see who is in, and you can end one guest's access or the whole sharing at once. The link runs through a free tunnel from your machine, with no kitvas server, so the draft is there for the others only while your studio runs.

## Ready kits for popular design systems

Today every project learns its kit from scratch: for a whole package such as Mantine or Chakra UI that means several helper agents and a lot of tokens. kitvas would ship ready kits for the popular systems (Ant Design, Mantine, Chakra UI, MUI, shadcn/ui), learned and checked once, in their default theme. You pick one and it is yours in seconds, with no agent.

The package still comes from your project: the ready kit works only when the system is installed, and kitvas tells you the install command when it is not. Each ready kit names the version it was learned on; with another version installed, `kit verify` (no tokens) says what no longer fits, and only those components are learned again. Your app's own theme (colours, fonts, radius, a dark scheme) is not in a ready kit, so kitvas suggests a short scan of your theme file, which learns only your values on top of the ready kit. shadcn/ui lives as code in your project, so there the scan matters most.

## Learn a kit from a Storybook

Many design systems publish a Storybook. kitvas could read the components, their props and their stories from it, the way it reads a package, a folder or a website today.
