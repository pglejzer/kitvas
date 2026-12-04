# src/compile

The compiler of a package's components into React copies. It imports nothing outside its folder and no package at run time (the parser is handed in; `test/guards/architecture.test.ts`).

## Where things are

- The component compiler (`kit new --from code:npm:<package>`, `kit compile`, `kit brief`): kitvas's side is `src/kit/{ports,adapters,app}/` (`kit-compiler`, `compile-kit`, `brief-kit`), the texts `skills/learn/compiled.md`. ADR 0112.
- A component's values file (`components/<Name>.values.json`, the marker `$fill`): `src/compile/domain/back/{at-rest,examples}.ts`, ADR 0116.
- The record of a partial verify (`verify-only.json`): ADR 0117.
- What an original's page loads and an element kept in a table part (`back/in-place.ts`, `beside` of `back/runtime.ts`): ADRs 0115 and 0118.
- The package's own render as a compiled kit's originals (a whole `kit compile` starts the installed package in an offline page of the check's browser; `reference.json`, `originals/package.css`, the level `package`): the starter of a technology in `client/starters/`, the run `src/checks/app/reference-run.ts` with `src/checks/adapters/reference/`, the port `src/kit/ports/package-reference.ts`, the record `src/kit/domain/reference.ts`, what the compiler gives it `src/compile/domain/back/mount.ts` and `front/angular/stand.ts`. ADR 0119.
- What opens a component and where a part stands (a trigger, its own method, a service, a parent fed data): `front/angular/{trigger,by-code,service,starts,parts}.ts`, the marks `PRESS_MARK` and `OPEN_MARK` of `src/checks/domain/kit/original-page.ts`; the open state the copy draws from the measures: `back/{measured,view-script}.ts`. ADR 0120.
- When the run reads a page (it has settled): `client/starters/settle.ts`; a moved element and a part's marks inside its parent (`kvParent`): `back/{measured,within}.ts`, ADR 0123.
- A parent that keeps the parts it is given (three in its example, read from its children) and a template drawn with a context: `front/angular/{stand,queries,outlets}.ts`, `back/view-script.ts`, ADR 0122.
- The package's class code a copy carries: one script per module and the framework's stand-ins in `front/angular/carry/`, the kit's class runtime with parents, content queries and host writes in `back/carried/`, ADRs 0124 and 0125; on a page a class is made once its copy's element is drawn, with that element as its host (ADR 0130). View queries and the names a template gives its elements (`#name`, `ref` of an IR element): `back/carried/view-queries.ts`. A directive an element of a view makes, the package's or a base's whose module is carried, each one whose selector the element's attributes match, with the inputs the template binds (`directives` of an IR element, `directivesOf` of the front's matchers): `back/carried/directives.ts`, a component's carried file `front/angular/carry/carried-file.ts`.
- What a kept part computes: `front/angular/computed.ts`.
- What the run reads on a mounted example: `back/reads.ts`.
- An input the start reads through: `front/angular/starts.ts`.
- A table's rows from its row, column and cell definitions (paired by shared name words): `front/angular/{words,stand,asked,outlets,trigger,starts}.ts`, `back/{rows,elements,mount,examples,in-place}.ts`. ADR 0128.
