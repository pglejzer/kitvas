# What a rework keeps

Read by the rework skill (step 4), once the original is captured. `KITVAS` is the same command as in that skill, and the steps named here are its steps.

Run `KITVAS rework propose <slug> --json`. `data.items`: each has `id`, `kind`, `find` (the text or accessible name to find) and maybe `widths` and `note`. These must survive: the brand, the main call to action, every price, every form field, the header's links.

An item with `widths` is asked for at those only, as on the original: say so ("the search field on a phone"); leave `widths` out when the person wants it at both. `data.unfound` is what the check cannot find on the original itself: name it as things to keep by eye, never in `protected.json`. `data.acts` names the controls that do something on the page itself: kitvas did not press them, so nobody knows yet what they open.

Show the list in plain words, in the person's language, grouped ("your logo", "the main button 'Book now'"). Ask once: is anything missing or not needed? For a URL with `data.before.pictures` above 0, ask in the same message how many pictures the page stands on, and whether kitvas may save them from the person's own page into this draft, or whether they put the files in themselves. A project decision under `Other` that answers it answers it: follow it and ask nothing. When `data.before.modules` is above 0, kitvas found the page's own modules (cards, panels, rows that repeat): open the pictures in `before/modules/` with the Read tool, name each in plain words, and ask in the same message which the person wants to keep as a pattern for later pages. For each one kept run `KITVAS rework pattern <slug> <module> --name <name> --json` (`<module>` is its id, such as `module-1`; the name is lower-case words joined by `-`; a name that exists is an error). A pattern gives a maker the build of a card, never the page's faults. When the person asks for several directions of one page, ask whether they want separate drafts or one draft whose option `direction` switches them (each its own layout, R-COMPOSE-53); no answer means the option. In the same message name the controls of `data.acts` (of a picture: its buttons) whose effect the shots do not show, and ask what each opens (a drawer, a dialog, a list that unfolds), what is in it, and what stays or moves on the screen while the page scrolls. With a browser tool of your own, offer to look yourself; that needs the person's yes: a press on a live page acts (it can fill a cart). With that yes press only what opens or unfolds, never what buys, sends, deletes or signs in. What nobody could tell is named in the report as not known, never drawn as a link that leads out. In the same message put the questions of `scope.md`. Then end your turn and wait for the reply: write no `protected.json` and no layout before it, unless the person said not to ask. Apply the person's answer, then write `before/protected.json` in the draft folder with the Write tool:

```json
{
  "confirmed": true,
  "items": [{ "id": "brand-1", "kind": "brand", "find": "Acme", "note": "logo" }]
}
```

Keep the proposal's ids; give a new item a unique id. Later, edit the file only when the person asks, never to make a check pass.

The answer on pictures decides, before the layout:

- Yes: run `KITVAS rework images <slug> --json` (add `--allow-private` only when step 2 had that yes). Tell the person in one line how many it saved and, from `data.left`, how many it could not and why (`type`, `size`, `missing`).
- Their own files: they put them in `v<N>/src/img/`. The layout names which file goes where.
- No: a picture is one plain box with the real picture's ratio and nothing in it. Say in the report that the page was judged without its pictures. A version with such boxes is never called final.

When the person gives a lasting answer, ask once whether to keep it as a project decision, section `Other`.
