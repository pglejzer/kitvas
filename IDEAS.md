# Ideas

Things that may come to kitvas later. None of them has a date, and any of them may change or be dropped.

To propose one, or to say that you need one of these, open a **Feature** issue at <https://github.com/pglejzer/kitvas/issues/new/choose>.

## Share a draft and talk it over

Today a draft lives on your machine, in your studio. You would publish a finished version as a page on claude.ai and share the link with the people you work with. They comment on the page, and Claude reads the comments, turns them into notes or a new version, and publishes that version under the same link. The people who comment need neither kitvas nor a design tool.

Nothing leaves your machine until you say yes, as with `/kitvas:handoff figma`. It works only where Claude Code can publish pages to claude.ai, so, like a Figma MCP, it is an optional extra.

## Work on one studio together over a private network

Today the studio opens only on your own machine. You would let it be reached over a private network your team already shares, such as Tailscale or WireGuard: no server, no account, nothing in the cloud. The others open your studio in their browser, see every change as it happens and leave notes for Claude. Later they could edit too, and see who is working where.

You turn it on yourself, and each person you invite gets their own link. Your files and your Claude session do the work, so the studio is there for the others only while it runs on your machine.

## A board around the page

Today the editor shows the page alone on an empty stage. The stage would become a board, like the canvas around the frames in a design tool. You drag an element out of the page and set it down beside it, where it stays, drawn with the kit, until you drag it back in. You could also put a component from the palette on the board to try it before it goes into the page, or keep the page at two widths side by side.

On the board, things stay where you put them. In the page, an element always lands in the layout, before, after or inside another one, because the page is real code that has to work at every width.

## Click-through prototypes

A button in one draft opens another draft, so a few screens play as one flow: sign up, then the empty dashboard, then the first project. Today each draft stands alone, with its own states and options.

## Ready kits for popular design systems

Today every project learns its kit from scratch: for a whole package such as Mantine or Chakra UI that means several helper agents and a lot of tokens. kitvas would ship ready kits for the popular systems (Ant Design, Mantine, Chakra UI, MUI, shadcn/ui), learned and checked once, in their default theme. You pick one and it is yours in seconds, with no agent.

The package still comes from your project: the ready kit works only when the system is installed, and kitvas tells you the install command when it is not. Each ready kit names the version it was learned on; with another version installed, `kit verify` (no tokens) says what no longer fits, and only those components are learned again. Your app's own theme (colours, fonts, radius, a dark scheme) is not in a ready kit, so kitvas suggests a short scan of your theme file, which learns only your values on top of the ready kit. shadcn/ui lives as code in your project, so there the scan matters most.

## Learn a kit from a Storybook

Many design systems publish a Storybook. kitvas could read the components, their props and their stories from it, the way it reads a package, a folder or a website today.

## Use an Angular design system as it is, then Vue and Svelte

Today, when kitvas learns a design system written in another technology, it rewrites the system in React. For Angular Material, that means about a hundred components, several helper agents writing for hours, many tokens, and a copy that can still differ from the real thing in small ways.

kitvas would draw the system's real components inside the React draft instead. Each component of the kit would be a thin React wrapper that mounts the real Angular component:

- a value you change in the editor goes to the component's input;
- the component's outputs become the draft's callbacks;
- content you put inside reaches the component's `ng-content`.

Learning would read the inputs and outputs from the installed package, so it would take minutes, and the look and the behaviour would be the system's own. Handing a draft over to an Angular project would use the same components.

Angular comes first. Vue (`createApp`) and Svelte (`mount`) would work the same way later. Drafts, the studio and the checks would stay in React.

Two things are unknown:

- the build has to link Angular's compiled package, with Angular's linker or its JIT compiler;
- the editor and the checks have to reach the elements inside a mounted component.

## Use kitvas from other coding agents

Today kitvas is a Claude Code plugin: you install it with `claude plugin`, its skills and helper agents are written for Claude Code, and the studio's Claude tab sends your requests to a Claude session. kitvas would also work in the other popular agents, such as OpenAI's Codex, Google's Gemini CLI, Cursor and GitHub Copilot, so you can keep the one you already use.

Much of kitvas already runs without an agent: the `kitvas` command builds and checks drafts, and the studio runs on your machine. Each agent would need its own way to install kitvas, the skills and helper agents in the form that agent reads, and a session that listens to the studio's requests.

## A critic that sees only the result

Today the agents that make a draft also judge it, and the check measures rules: contrast, sizes against the kit's tokens, controls that do nothing. Nobody looks at the finished page with fresh eyes.

A new helper agent, `critic`, would get only the built page (the check's shots in every state and width) and the person's original brief. It would never see the makers' notes, the section contexts or the history of the draft. It would judge:

- the visual hierarchy and the composition;
- readability, typography and spacing;
- whether the page looks consistent;
- whether the interactions are easy to guess;
- the quality of the UX;
- whether the page does what the brief asked;
- the generic AI look, by the rules of `reference/anti-slop.md`.

What it finds would come back as `review` findings beside the check's, so the patcher can fix them and the person decides on the rest.

## A compiler that turns components into React

Today, when kitvas learns a design system or a project's components written in another technology, helper agents rewrite every component in React. Each component costs model time and tokens, and two runs can write the same component in two different ways.

kitvas would turn most components into React with a compiler instead. It reads a component's template, inputs, outputs and styles, and writes the React component by fixed rules, the same way every time. Three ways would work together:

- a native adapter, where the real component can be mounted as it is (the Angular idea above);
- the compiler, for the typical components;
- a helper agent, only for what the compiler cannot handle.

The compiler would not need to handle whole apps at first: components are enough.

| Technology  | Use                                          |
| ----------- | -------------------------------------------- |
| TypeScript  | The first version, inside kitvas             |
| Rust        | Later, faster parsing and transforms         |
| WebAssembly | Optional, to run the compiler in the browser |
| AI          | Only what the compiler does not handle       |

The first version would be TypeScript. Only measurements would decide whether Rust is needed: today most of the cost is the model's work, and JavaScript is fast enough.

A compiler that reliably converts most typical UI components would be worth having outside kitvas too. How many components it gets right, and how fast, stays unknown until it is measured on real design systems.

Measured on Angular Material, a compiler that reads the source as text stops at about half the components. The rest depend on values that exist only while the app runs: a parent or a service the framework injects, a size the browser measures, a panel drawn only once it is opened. A faster language would not help with these, because the values are not in the source.

A fourth way would fill that gap: the real package as a reference, only while a kit is learned. kitvas would start the installed package in a browser of its own, apart from everything else, as `kit verify` already does for React kits. It would mount each component there, also opened, and keep what it draws and the values it has at rest. The originals would then be the system's own render, and most values would need no agent. Drafts, the studio and the checks would stay in React: the real component is never part of a draft. Each technology would need its own small starter app (Angular first).

It would have to be quick: build the starter app once, then draw every component a few pages at a time, in about the time `kit verify` takes, minutes for a hundred components. What it keeps would be saved for that version of the package, so learning the same version again reads it from disk, and it runs again only after an upgrade. The unknown is the build: a published Angular library has to go through Angular's linker before it runs, and how long that takes, with only what the person has installed, is not measured yet.

## A kitvas that learns from its own fixes

Today, when a check or `kit verify` finds a problem, a helper agent fixes it in one draft or one kit, and the lesson stays there. The next draft or kit can hit the same problem again. The bugs that keep coming back are written down by hand, in a list, and fixed later in kitvas itself.

kitvas would turn repeated fixes into lessons on its own. When agents fix the same kind of problem again and again, kitvas would propose a lesson at the right level:

- a note for the skills to read;
- a new rule in the agents' rules;
- a new rule of the compiler (the idea above), so that kind of component no longer needs an agent.

A lesson would be kept only when the measurements show it helps: `kit verify` passes more components, the checks find fewer problems, or the skill evals score better. A lesson that does not help is dropped, so the rules do not grow without end.

This is how the compiler would get better over time. The agent that fills the gaps teaches it, and fewer components need an agent with each design system it learns.
