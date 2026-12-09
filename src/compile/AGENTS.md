# src/compile

The compiler of a package's components into React copies. It imports nothing outside its folder and no package at run time (the parser is handed in; `test/guards/architecture.test.ts`).

## Rules

One compiler for each framework, never one for each library (ADR 0139):

- No name of a component library in the compiler or the run of a package (`test/guards/no-library.test.ts`).
- The back end imports nothing from a front end; what a framework needs reaches it through the IR (`compileBackViolations`).
- A fix follows a rule of the framework: its bugs-list entry has a **Rule:** line, one sentence that names no library and says what the framework does, and a test written red first holds it.
- That test draws invented fixtures of at least two different shapes.
- Before a compiler change is done, the real packages of every measured library are checked again: their opened and overlay components first, then the whole kits.
- A rule added for one shape names what it does not cover.

## A compile round

What earlier rounds taught. A lost round costs about 15 minutes of compile and verify.

- Start the whole compile and verify only once every change to the compiler has landed. An agent started or resumed with a task that may end in a fix is writing until it reports: wait for it, or resume it with "report only, write nothing".
- After a change to the carried runtime (`domain/back/carried/`), a starter or the run, first run `kit verify --only` on every opened or overlay component of every measured kit, and on each part drawn only inside an opened one. Stop before the whole verify when an issue count rises or a page does not answer. When this canary stops a round, still run one whole measure before more fixes pile up.
- A page that hangs costs its whole time-out per example. Report hung pages on their own line, never mixed into "level changed".
- When a fix makes a copy run more of the package's own code, a new failure may be the original's side: a rest read in one window only, or focus left by opening kept as a state. Read `originals/<key>.states.json` and the original's html before you blame the copy.
- When a fix aimed at a measured component leaves its count unchanged, read that component's compiled copy before writing another fix: a value the copy pins, measured in its parent, can win over the live class.
- Find which side moved in minutes, not rounds: put back the kit's files of the earlier round and verify that one component with `--only` (about 2 minutes); for a failing unit test, put each changed file back to HEAD one at a time in one script. One compile with a suspect starter or run change undone rules it out.
- A record whose `values` turn `{}` with `held: true` means the run did not find the example's root: read the compile's `mount.held` first.
- A fixed time budget that stops work silently is a hidden scope cut. Measure where it ends (a temporary probe of the time per window and the first time-out) before trusting results that depend on it.
- Before calling a failure flaky, count each rerun's issues by name from the raw JSON. `components.<n>` in an issue's path counts in the kit's own kit.json list, never in a `--only` run's `compared`. A whole run and an `--only` run that disagree mean the reader of the results is wrong.
- After a change to how the front reads a member, run `kit brief` on every measured kit before a round: a new read-through brings up forms the reader lacks in components that were done.

### Tests written red first

A test copies the real package's shape: who writes the field, which member the view reads. A guessed fixture can pass with no fix. When a test passes without its fix, or fails with it, check the fixture first:

- The copy makes a carried class only when its view reads a member of that class, so a class that must run hooks needs a read in its view (`[attr.data-at]="_at()"`).
- A fixture that adds styles gives the opposite result whichever class runs first.
- In a declaration, the third argument holds the decorator's fields (an input as `'inputs: { x: "x" }'`); class members go in the fourth.
- A carried member stays in the IR's `open`, and only the back's `leftOpen` takes it out: assert `carried.members`.
- A member whose body is one `return x;` is read through and never open: a fixture that needs it open gives it two statements.

## Where things are

- The component compiler (`kit new --from code:npm:<package>`, `kit compile`, `kit brief`): kitvas's side is `src/kit/{ports,adapters,app}/` (`kit-compiler`, `compile-kit`, `brief-kit`), the texts `skills/learn/compiled.md`. ADR 0112.
- A component's values file (`components/<Name>.values.json`, the marker `$fill`): `src/compile/domain/back/{at-rest,examples}.ts`, ADR 0116. A list the view loops over that holds nothing at rest is given three items, unless a loop inside it iterates its item (`itemsOf`, `iteratesItem` of `back/at-rest.ts`, used by `back/{examples,mount}.ts`); a bound value that holds nothing is the empty text (`props` of `back/runtime.ts`).
- The record of a partial verify (`verify-only.json`): ADR 0117.
- What an original's page loads and an element kept in a table part (`back/in-place.ts`, `beside` of `back/runtime.ts`): ADRs 0115 and 0118.
- The package's own render as a compiled kit's originals (a whole `kit compile` starts the installed package in an offline page of the check's browser; `reference.json`, `originals/package.css`, the level `package`): the starter of a technology in `client/starters/`, the run `src/checks/app/reference-run.ts` with `src/checks/adapters/reference/`, the port `src/kit/ports/package-reference.ts`, the record `src/kit/domain/reference.ts`, what the compiler gives it `src/compile/domain/back/mount.ts` and `front/angular/stand.ts`. ADR 0119.
- What opens a component and where a part stands (a trigger, its own method, a service, a parent fed data): `front/angular/{trigger,by-code,service,starts,parts}.ts`, the marks `PRESS_MARK` and `OPEN_MARK` of `src/checks/domain/kit/original-page.ts`; the open state the copy draws from the measures: `back/{measured,view-script}.ts`; the input an effect of a class turns into the state its whole template tests, set in each example (`stand.shows`): `front/angular/by-code.ts`, `back/examples.ts`; the open state of one whose method sets that state given a person's event, which the run calls with an event made on its element (`byEvent`, `EVENT_MARK`, `client/starters/event.ts`). ADR 0120.
- When the run reads a page (it has settled): `client/starters/settle.ts`; a moved element and a part's marks inside its parent (`kvParent`): `back/{measured,within}.ts`, ADR 0123.
- A parent that keeps the parts it is given (three in its example, read from its children) and a template drawn with a context: `front/angular/{stand,queries,outlets}.ts`, `back/view-script.ts` (a member the view calls is called wherever `read()` meets it), an object written in a template read as its entries (`toExpr` of `front/angular/names.ts`), ADR 0122.
- The package's class code a copy carries: one script per module and the framework's stand-ins in `front/angular/carry/`, the kit's class runtime with parents, content queries and host writes in `back/carried/`, ADRs 0124, 0125 and 0141; on a page a class is made once its copy's element is drawn, with that element as its host (ADR 0130). View queries and the names a template gives its elements (`#name`, `ref` of an IR element): `back/carried/view-queries.ts`. A directive an element of a view makes, the package's or a base's whose module is carried, each one whose selector the element's attributes match, with the inputs the template binds or a plain attribute named for one sets (`directives` of an IR element, `directivesOf` of the front's matchers), the classes its host binds on the element (`hostClasses`, `HOST_CLASSES` with `back/view-fields.ts`), and the listeners the template sets on its outputs (`IrListener.output`, `directed`, `placedOn`): `back/carried/directives.ts`, a component's carried file `front/angular/carry/carried-file.ts`. The directives the framework makes on a class's host with it (`hostDirectives`: `Declared.hostDirectives`, `host.directives` of the IR, after a directive on its element, `$hostDirectives` of a carried class) are made on that element before the class, which is given them when it asks (`hostedOn`, `reach`). A class asks its own providers first (`reach`, `declared` of `back/carried/reach.ts`), the framework's effect after drawing runs then (`afterRenderEffect` of `front/angular/carry/framework.ts`), a `var` that holds a class of its own name is that class (`front/angular/carry/module.ts`), and a name from a package installed beside it is taken from its main entry (`carry/carry.ts`).
- A template the component's user gives by a reference name (a slot of the copy with `template`, its prop a node or a function of the outlet's context, drawn where the outlet of the query's member stands; a part that stands named is given there): `front/angular/{asked,names,outlets,template}.ts`, `back/{view,view-script,stood}.ts`, `back/view/nodes.ts`.
- What a kept part computes: `front/angular/computed.ts`.
- What the run reads on a mounted example: `back/reads.ts`.
- An input the start reads through, and the object an input holds that its reads go two members deep through (`objectsOf`): `front/angular/starts.ts`.
- What a class takes from where it stands and the services of the package nothing gives (the application gives them, `stand.provides`): `front/angular/needs.ts`, `back/mount.ts`. A template mark nothing of the package asks for is skipped (`unasked`), and a part that draws the template it would stand on stands within its container (`drawsItsTemplate`, `shownBy` of `back/within.ts`): `front/angular/asked.ts`, `back/within.ts`.
- A table's rows from its row, column and cell definitions (paired by shared name words): `front/angular/{words,stand,asked,outlets,trigger,starts}.ts`, `back/{rows,elements,mount,examples,in-place}.ts`. ADR 0128.
- The copy of an example the run held whole stands in the parts the run stood it in, a part a definition draws in its parent on the definition, a part only another view draws as that view's example, a column's part in the table: `back/stood.ts`, `back/{mount,examples,rows}.ts`; a part on a named template stands in the parts the element around that template's outlet holds (`onNamed` of `back/in-place.ts`). ADR 0132.
- A content slot drawn only once a query holds it (a template given as a prop fills the query that asks for it, `templateGiven`), and a part on a template drawn where an outlet is given it: `back/carried/{queries,templates}.ts`. ADR 0133.
- The item each part made inside a copy takes, and the first inputs before a list query's list: `back/carried/{items,inputs}.ts`. ADR 0134.
- When copies draw again, and a check of its view the class asks for drawn at once: `back/carried/redraws.ts`, `back/carried/view-queries.ts`. ADR 0135.
- The framework's start and one example's mount, mounted anew in each window of the walk, with the router given no routes and a class a module declares imported through that module: `client/starters/angular-mount.ts`; the calls of a function an instance holds as a field are kept (`watch` of `client/starters/data.ts`, called on each instance); an example at rest whose element draws nothing is read where its component drew at the end of the page (`movedFrom`, `markedOf` of `client/starters/angular.ts`). ADR 0136. The walk's time, five seconds for each example in each window: `WALK_SHARE_MS` of `src/checks/app/reference-run.ts`, ADR 0140.
- A base's component a template of the package draws (its selector fits an element there, the package's own first on a tie) is drawn as that component, a part of the kit the package does not offer (`exported: false`), its own template read in turn: `ir()` of `front/angular/front.ts`. Its class is carried from the base's module (`homeOf` of `front/angular/carry/carry.ts`), and a name a module takes from a package a read package's manifest names in `dependencies`, whose modules are not read, is imported from it (`asInstalled`, `needs` of `carry/packs.ts`).
- A value a template passes through a pipe of the package or a base is a call of that pipe's `transform` (`pipes` of `read-package.ts` and of the IR, the `pipe` read of `toExpr`); the pipe's class is carried as a directive's is and made once for a copy, inside it (`piped` of `back/carried/directives.ts`). A stand-in's name a module takes from another module of the framework's scope is that stand-in (`ofFramework` of `carry/packs.ts`); a bound `innerHTML` is the element's markup (`props` of `back/runtime.ts`).
