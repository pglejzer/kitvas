# 0159. The trial reads what React and HTML do, never a name

Date: 2026-12-20. Status: accepted. Changes ADR 0157 in part: its round order, and the provider that is kept for the page's font. Builds on ADR 0157 and ADR 0158. Plan 54. Decided by the owner on 2026-12-19.

## Context

After plan 53, 141 examples of the lab's eight React kits were still open (KB-347 to KB-351). The owner's word: a rule that works only when names follow a convention (`TabsList`, `<X>Group`, a name in backticks) must be fixed too. The name chain of ADR 0157 stays as a cheap first guess, and what it misses must be reached by a rule that reads what React, HTML or the types do.

## Decision

- **The context rule.** The catalog page reads React's contexts (`client/frame/page/react/`): it numbers them and notes the ids a read found no provider for, in read order, and the ids each kit component provides. A part that threw for a missing context is tried inside the components whose drawn tree provides it. The last missing id is the read that threw. Context variants come only from a variant that did not show.
- **Inner tags.** The page also reads the tags drawn inside an element. A part is tried inside the HTML chain its element needs, and a component counts for a needed tag when its own tag is that tag, or its element holds one.
- **Deprecation by the import path.** A console notice marks a component deprecated when a dotted-name token in it equals the component's import path. A deprecation notice does not fail an example, and a variant whose notices mark another component did not draw. The owner token (`[antd: Tabs]`) and the names a notice offers as replacements mark nothing.
- **Makers.** A required prop's value can come from a function of the same package that returns exactly its type (`createListCollection`, `createSystem()`, `createFileTreeCollection([])`): the type facts carry the makers.
- **The font step is removed.** A provider is kept by what draws, not for the page's font.
- **One own variant a round.** The trial tries a component's own variants one a round, in a fixed order: alone, bare, button, HTML chain, name chain, button in the name chain, strings, strings in the name chain. Once those are used up, the context and sibling variants come in one round. This keeps the context variants from multiplying: before, one part reached 1332 pages.
- **The trial's provider is judged again.** `kit compile` kept `runtime.providers` from the last kit.json, so a provider the trial once chose was taken as the kit's own and never judged again. A kit provider equal to one of the compiler's candidates, as offered, is the trial's pick: the next compile drops it, so the root's providers come in or the trial judges again. A provider a person changed stays.

## Turned down

- **More name families, such as a holder named `<X>Group` for its items `<X>`, as the way to find a holder.** They work only where the names follow a convention. The name chain of ADR 0157 stays as a first guess.
- **The owner token as a deprecation mark.** A notice such as `[antd: Tabs] Tabs.TabPane is deprecated` names the package, and marked Tabs, Mentions, Breadcrumb and Timeline wrongly.
- **All own variants at once.** A round opened up to 8 variants of each failing component, which made Chakra take 953 s.
- **A marker field in kit.json for the trial's provider.** It is a schema change and would leave the kits already compiled stuck.

## Consequences

- Measured on the eight lab kits (t16), examples still open went from 141 to 64: MUI 2, Mantine 2, Chakra 51, Ant Design 6, Primer 1, Carbon 1, Fluent 1, shadcn/ui 0.
- Compile times are in KB-353. Judging the provider each compile adds about 28 s to Mantine and 50 s to Chakra.
- A rule that reads React's contexts holds only where React's internals have the fields it reads; the page skips what it does not find.
