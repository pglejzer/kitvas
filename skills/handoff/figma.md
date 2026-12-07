# kitvas handoff: the Figma flow

Read after step 1 of `SKILL.md` in this folder, when the destination is `figma`.

## Figma flow

Rules: `reference/handoff-figma.md` (read it first: tools, answers, errors).

F1. Look at your tools. With no `use_figma`, say in one message that Figma's MCP server is not added (the person adds it from their Figma plugin or server, and signs in), offer to prepare the package alone, and stop. Never ask for a Figma key or token.

F2. Run `KITVAS handoff figma <slug> --json` (`--widths 1280,390`, `--state <state>`, `--sections a,b` when asked). `data` is the package: `dir`, `manifest`, `sendId`, `widths`, `counts`, `unbound`, `fonts`, `checks`, `earlier`, `leftOut`. `HANDOFF_BUILD_FAILED`: the draft does not build; say so and offer `/kitvas:compose` to fix it. `HANDOFF_TOO_LARGE` names the largest sections: offer `--sections` for a part. A send that stopped is continued with `--resume` (same send id, nothing measured).

F3. The file, in order: a link in the request; a `## Handoff` line; `url` of the last send in `KITVAS handoff list <slug> --json`; else ask for a link or a new file (load `figma:figma-create-new-file` first; with `whoami` ask for the plan when there is more than one). A kit's own Figma source file is never the default. The file key is in the link: `figma.com/design/<key>/…`.

F4. Say what goes and where: draft, version, widths, `counts` (sections, layers, texts, images), the file, `checks.state` when it is not `clean` (the findings go too), `unbound` values, `leftOut` images, an earlier send of the same version (the new frames are placed beside it and nothing is overwritten). Wait for a yes in this conversation, or a `## Handoff` line that says to send without asking. No yes: stop.

F5. Send. Call `create_session` once with the file key and a short task; pass its `sessionId` to every call. Read `data.manifest` and run its `steps` in order:

- `script`: Read `<data.dir>/scripts/<file>`. Load `figma:figma-use` with the Skill tool, then call `use_figma` with the file's text unchanged as the script, the step's `description`, `skillNames: "figma-use,figma-generate-design"` and the `sessionId`. Never edit, wrap, shorten or re-type a script. A script a second time is safe: it answers `{ "skipped": true }`.
- `assets`: the `targets` script returned `nodeIds`, in the order of `items`. Call `upload_assets` for those layers, then post each file of `<data.dir>/assets/` with `curl` to the upload address the answer gives for it, and to no other address.
  Keep what the read steps return (`fontsMissing`, `differing`) and every id the close script returns. Nothing of the person's project (names, paths, account) goes into a repo file or to any service other than Figma.

F6. Stop on a rate-limit or permission answer: call `whoami`, tell what is in the file so far and what is left, and record the send as `partial` with its last step (F8). Do not retry an edited script.

F7. One `get_screenshot` per frame. Say plainly what looks broken (clipped or overlapping text, missing images, a wrong font), as seen. Do not claim it matches.

F8. Write `<data.dir>/result.json` (shape in the reference file) and run `KITVAS handoff sent <slug> --result <data.dir>/result.json --json`. End with the link, the counts, the fonts Figma lacked, the unbound values, the images left out, and what stopped.
