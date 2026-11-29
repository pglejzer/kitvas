// Which frames take a new build after an edit (plan 30, task 3; spec "How a thing is drawn"): only
// the frames whose own files changed. A section's file reaches the page's cards, a thing's two files
// reach that thing, the board file alone reaches none (placing builds nothing), and anything else
// (the kit, the data, the images, a path the rule does not know) reaches all. Pure.

import { kebab } from '../../../../src/shared/values/board.ts';

const THING_TSX = /^src\/tsx\/board\/([A-Z][A-Za-z0-9]*)\.tsx$/;
const THING_SCSS = /^src\/scss\/board\/([a-z][a-z0-9-]*)\.scss$/;
const PAGE_FILE = /^src\/(?:(?:tsx|scss)\/sections|tsx\/sketches)\//;

/** Whether a frame takes the build; `thing` is the thing it draws, `null` for a page card. */
export type Takes = (thing: string | null) => boolean;

/** The frames that take a build after `files` changed. */
export function takesBuild(files: readonly string[], things: readonly string[]): Takes {
  const named = new Set<string>();
  let page = false;
  let everyone = files.length === 0;
  const byKebab = new Map(things.map((name) => [kebab(name), name]));
  for (const file of files) {
    if (file === 'board/things.json') continue;
    const tsx = THING_TSX.exec(file)?.[1];
    const scss = THING_SCSS.exec(file)?.[1];
    if (tsx !== undefined) named.add(tsx);
    else if (scss !== undefined) named.add(byKebab.get(scss) ?? scss);
    else if (PAGE_FILE.test(file)) page = true;
    else everyone = true;
  }
  return (thing) => everyone || (thing === null ? page : named.has(thing));
}
