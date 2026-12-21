# Rules for learners

Read by the `learner` agent before it writes a kit. Each rule has an id; reports cite it. These rules are for kits learned from code (an npm package or a folder). Some are in parts beside this file (`learn-base.md`, `learn-tailwind.md`, `learn-project.md`, `learn-fixes.md`), read when your agent file says. A kit written from Figma, a website or screenshots follows `write-kit.md` instead; it reuses the token rules L21 to L24 (`learn-base.md`) and the prop type rules L9 to L11.

## Contents

- Where you write (L1 to L4)
- Gaps (L7)
- Props (L8 to L14)
- Imports (L15 to L17a)
- Notes (L20 to L20a)
- Report (L38)

## Where you write

- L1: Write only inside the kit folder given in your prompt: `kit.json`, `json/tokens.json`, `json/css-var-map.json`, a theme's token file (L31c), `theme.ts` in the case of L31e or L31i. Never write `generated/`: kitvas writes it. Never edit the project's own files or the packages.
- L2: Keep the fields `kit new` wrote (`id`, `source`, `runtime.entry`, `runtime.packages`). Change them only when a rule below says so.
- L3: Never invent. Every component, prop, value, token and class name comes from a file you read (a `.d.ts`, a source file, a docs page, a token file). When you cannot read it, add it to `gaps`.
- L4: Never paste long text from docs. Write one plain sentence per description, in your own words.

## Gaps

- L7: A component that needs a framework (a server setup) goes to `gaps` with `unsupported`. One you could not check goes to `gaps` with `unverified`. A context, a provider, a styled root, a part only its parent uses or a component only stories or tests use goes to `gaps` with `part`. A `gaps` path is the component name or a prop path (`Button.loading`). An entry has these two keys and no other: `{ "path": "Tabs", "reason": "missing" }`. A remark goes in your reply, never in kit.json.

## Props

- L8a: The exact shapes are in `reference/kit.schema.json` (`$defs.component`, `prop`, `example`, `stateEntry`, `gap`). Read it before you write. The rules here explain it and never replace it; when they differ, the schema file wins.
- L8: Read props from the package's `.d.ts` (npm) or the component's source and its types (repo). Name each prop as written. A component entry and a prop take only the keys `ComponentSchema` and `PropSchema` of the schema file list. `props` is a list, `[{ "name": "variant", "type": "enum", "values": ["primary", "ghost"], "default": "primary" }]`.
- L9: Type mapping: a union of string literals is `enum` with `values`, and also `open: true` when it takes any other value of its kind too (a named size or any string, a theme key or any CSS value); `boolean` is `boolean`; `string` is `string`; `number` is `number`; an array is `array`; `ReactNode` and `ReactNode | string` are `node`; a function is `callback`; `ReactElement` is `element`; `ElementType` or a component type is `component`; an object type is `object`; any other union is `union`.
- L10: A prop without `?` is `"required": true`. Of props a component needs one of (a union of shapes), mark `required` the one a draft should give. Set `default` only when the docs or the source say so.
- L11: Skip props inherited from HTML attributes. Keep `id` and `aria-*` only when they matter, and list the styling props (`className`, `style`, the system's own style or class-map prop) in `styling`. Props every component takes for styling go once into the kit's `styleProps`; a component that renders an element then lists `'styleProps'` in `styling`, and one that renders none lists neither. A prop that takes a value per breakpoint is `responsive: true`. Keep `children` when the component takes it. Keep what a control needs in a draft, even from HTML: on a component that renders a button or a menu item, its `onClick` (or the system's own handler, such as `onSelect`), `disabled` and, on a button, `type` (`button`, `submit`, `reset`); on a component that renders a form field (an input, a textarea, a select), its `name`, `autoComplete`, `inputMode` and `required`.
- L11a: A prop is what the component's own code does with it. When the code draws from one prop and only hands another on (a bar drawn from a percentage, its maximum given only to the accessibility tree), the prop it draws from says so in its `description` (`A percentage from 0 to 100.`) and the other one is left out.
- L12: `deprecated` is set only when the types or the docs say so.
- L13a: What the components need in use and is not a component goes to `helpers`, never to `gaps`: a function, a hook, an imperative API, a builder of a component's value, a date library, a part of another library the system is used with. Its entry follows `HelperSchema` of the schema file, `import` as in L15 and L16, and a `name` no component has. Drafts and examples import it from `@kit` by its `name`.
- L14: Controlled inputs get `state`, an array with one entry for each controlled value: `[{ "value": "value", "default": "defaultValue", "onChange": "onChange" }]`, with the names the component really has. `default` may be left out; `value` and `onChange` are required.

## Imports

- L15: npm kit: `import.from` is the package specifier and `import.name` the export (`@acme/ui`, name `Button`). A deep path (`@acme/ui/Button`) with `"default": true` is fine when that is how the package exports it. Do not write relative paths.
- L16: repo kit: `import.from` is the project path of the module without extension (`"src/components/ui/button"`), from the project root, no `..`. Name the export exactly as the file does. Read the file to be sure.
- L17: Every name in `parts` must be a component of the same kit.json. An example's `imports` may also name helpers (L13a) and the icons of the kit's icon package (L17a).
- L17a: Icons. When the system's components and docs import their icons by name from one package (a package with one component per icon), write `"icons": { "source": "package", "package": "<package>", "pattern": "named-import", "importPath": "<the module the components import from>", "searchable": true }`; read the import in the components' own files and check that the package is installed. A system with its own icon component (an `Icon` with a `name` prop) gets `{ "source": "component", "component": "Icon", "names": [ … ] }` with the names it accepts. A system that has icons gets one of the two: never leave `icons` out of such a kit.

## Examples and notes

- L20: `a11y` holds the notes the docs or the source give (label rules, `aria-label` for icon buttons, keyboard use). Short sentences. Leave it empty when you read none.
- L20a: Write a note for three things a maker cannot see from the types, each when the source or the docs show it. A prop that names the control when another prop looks like the one (a menu button whose `aria-label` names the menu while another prop names the button) says so in its `description` and in `a11y`. A component that throws on a child it does not accept (a notification that refuses a button or a link inside it) says so in its `description`, with the component to use instead. A default that clashes with a sibling prop (a date input whose default `pattern` asks for another format than the picker's `dateFormat`) says so in the `description` of both props.

## Report

- L38: Reply in a few lines: the files written, the places filled, the number of tokens by group, what went to `gaps`, the themes you learned and any theme you did not and why (L31f), and any rule here that was missing, wrong or hard to follow. Do not paste the JSON.
